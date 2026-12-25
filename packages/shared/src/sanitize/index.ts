/**
 * One sanitiser for tenant-authored HTML (finding F-17).
 *
 * Every place that renders HTML a tenant or learner wrote (sidebar widgets, book descriptions,
 * test question HTML, lesson text, AI output) must pass it through `sanitizeHtml`. Do not call
 * `dangerouslySetInnerHTML` with anything else; the `no-restricted-syntax` lint rule enforces it.
 *
 * How it works: the input is parsed with parse5 (the HTML5 spec parser, so entities are decoded
 * and malformed markup is repaired the same way a browser would), then the tree is walked and
 * HTML is written out again from an allowlist. Nothing from the input is copied verbatim:
 * unknown elements are unwrapped (their text is kept), script-like elements are removed with
 * their content, attributes are filtered per tag, URLs are checked after decoding, and all text
 * and attribute values are re-escaped. It is deterministic and identical on server and browser,
 * so it cannot cause hydration mismatches.
 */
import { parseFragment } from "parse5";

/** Video hosts a tenant may embed in custom HTML (sidebar widgets). */
export const TRUSTED_EMBED_HOSTS: readonly string[] = [
  "www.youtube.com",
  "www.youtube-nocookie.com",
  "player.vimeo.com",
];

export interface SanitizeOptions {
  /**
   * Host names an `<iframe src>` may point at (exact match, https only), for example
   * `["www.youtube.com", "player.vimeo.com"]`. Without it every iframe is removed.
   */
  iframeHosts?: readonly string[];
}

const ALLOWED_TAGS = new Set([
  "a", "abbr", "b", "blockquote", "br", "code", "div", "em", "figcaption", "figure",
  "h1", "h2", "h3", "h4", "h5", "h6", "hr", "i", "img", "li", "mark", "ol", "p", "pre",
  "s", "small", "span", "strong", "sub", "sup", "table", "tbody", "td", "tfoot", "th",
  "thead", "tr", "u", "ul",
]);

/** Removed together with everything inside them. */
const DROP_WITH_CONTENT = new Set([
  "script", "style", "iframe", "object", "embed", "form", "svg", "math", "link", "meta", "base",
  "title", "textarea", "noscript", "select", "option", "button", "input", "template", "head",
  "frame", "frameset", "applet", "noembed", "xmp", "plaintext", "audio", "video", "canvas", "dialog",
]);

const VOID_TAGS = new Set(["br", "hr", "img"]);
const GLOBAL_ATTRS = new Set(["class", "title"]);
const TAG_ATTRS: Record<string, ReadonlySet<string>> = {
  a: new Set(["href"]),
  img: new Set(["src", "alt", "width", "height"]),
  td: new Set(["colspan", "rowspan"]),
  th: new Set(["colspan", "rowspan"]),
};
const LINK_SCHEMES = new Set(["http", "https", "mailto", "tel"]);
const IMAGE_SCHEMES = new Set(["http", "https"]);
const SAFE_TEXT_ALIGN = new Set(["left", "center", "right", "justify"]);
const SAFE_DATA_IMAGE = /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i;

interface Node {
  nodeName: string;
  tagName?: string;
  value?: string;
  attrs?: { name: string; value: string }[];
  childNodes?: Node[];
}

/** Escape text for use as HTML content (not for attribute values). */
export function escapeHtml(s: string): string {
  return escapeText(s);
}

function escapeText(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(s: string): string {
  return escapeText(s).replace(/"/g, "&quot;");
}

/** Scheme of a URL once whitespace and control characters (used to hide it) are removed. */
function compact(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\s\u0000-\u001f\u007f\u00ad\u200b-\u200f\u2028\u2029\ufeff]+/g, "");
}

function safeUrl(value: string, schemes: ReadonlySet<string>, allowDataImage: boolean): string | null {
  const url = compact(value);
  if (!url) return null;
  if (allowDataImage && SAFE_DATA_IMAGE.test(url)) return url;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url);
  if (!scheme) return url; // relative: /path, #anchor, ?query, path
  return schemes.has(scheme[1].toLowerCase()) ? url : null;
}

function safeTextAlign(style: string): string | null {
  for (const decl of style.split(";")) {
    const i = decl.indexOf(":");
    if (i === -1) continue;
    if (decl.slice(0, i).trim().toLowerCase() !== "text-align") continue;
    const v = decl.slice(i + 1).trim().toLowerCase();
    if (SAFE_TEXT_ALIGN.has(v)) return `text-align: ${v}`;
  }
  return null;
}

const DIMENSION = /^\d{1,4}%?$/;
const SPAN = /^\d{1,3}$/;

function attributes(tag: string, attrs: { name: string; value: string }[]): string {
  const out: string[] = [];
  const allowed = TAG_ATTRS[tag];
  let safeHref = false;
  const seen = new Set<string>();
  for (const { name: rawName, value } of attrs) {
    const name = rawName.toLowerCase();
    if (seen.has(name)) continue; // first wins, as in a browser
    seen.add(name);
    if (name.startsWith("on")) continue;
    if (name === "style") {
      const align = safeTextAlign(value);
      if (align) out.push(`style="${align}"`);
      continue;
    }
    if (!GLOBAL_ATTRS.has(name) && !allowed?.has(name)) continue;
    if (name === "href") {
      const url = safeUrl(value, LINK_SCHEMES, false);
      if (!url) continue;
      safeHref = true;
      out.push(`href="${escapeAttr(url)}"`);
    } else if (name === "src") {
      const url = safeUrl(value, IMAGE_SCHEMES, true);
      if (!url) continue;
      out.push(`src="${escapeAttr(url)}"`);
    } else if (name === "width" || name === "height") {
      if (DIMENSION.test(value.trim())) out.push(`${name}="${value.trim()}"`);
    } else if (name === "colspan" || name === "rowspan") {
      if (SPAN.test(value.trim())) out.push(`${name}="${value.trim()}"`);
    } else {
      out.push(`${name}="${escapeAttr(value)}"`);
    }
  }
  if (tag === "a" && safeHref) out.push('target="_blank"', 'rel="noopener noreferrer"');
  return out.length ? ` ${out.join(" ")}` : "";
}

function iframe(attrs: { name: string; value: string }[], hosts: readonly string[]): string | null {
  const src = attrs.find((a) => a.name.toLowerCase() === "src")?.value;
  if (!src) return null;
  let url: URL;
  try {
    url = new URL(compact(src));
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !hosts.includes(url.hostname.toLowerCase())) return null;
  const out = [`src="${escapeAttr(url.toString())}"`];
  for (const a of attrs) {
    const name = a.name.toLowerCase();
    if ((name === "width" || name === "height") && DIMENSION.test(a.value.trim())) out.push(`${name}="${a.value.trim()}"`);
    if (name === "title") out.push(`title="${escapeAttr(a.value)}"`);
    if (name === "allowfullscreen") out.push("allowfullscreen");
  }
  out.push(
    'loading="lazy"',
    'referrerpolicy="strict-origin-when-cross-origin"',
    'sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"',
  );
  return `<iframe ${out.join(" ")}></iframe>`;
}

function walk(nodes: Node[] | undefined, opts: SanitizeOptions): string {
  let html = "";
  for (const node of nodes ?? []) {
    if (node.nodeName === "#text") {
      html += escapeText(node.value ?? "");
      continue;
    }
    const tag = node.tagName?.toLowerCase();
    if (!tag) continue; // comments, doctype, anything that is not text or an element
    if (tag === "iframe" && opts.iframeHosts?.length) {
      html += iframe(node.attrs ?? [], opts.iframeHosts) ?? "";
      continue;
    }
    if (DROP_WITH_CONTENT.has(tag)) continue;
    if (!ALLOWED_TAGS.has(tag)) {
      html += walk(node.childNodes, opts); // unwrap: keep the text, lose the element
      continue;
    }
    html += `<${tag}${attributes(tag, node.attrs ?? [])}>`;
    if (!VOID_TAGS.has(tag)) html += `${walk(node.childNodes, opts)}</${tag}>`;
  }
  return html;
}

export function sanitizeHtml(html: string | null | undefined, opts: SanitizeOptions = {}): string {
  if (typeof html !== "string" || html === "") return "";
  const fragment = parseFragment(html) as unknown as Node;
  return walk(fragment.childNodes, opts);
}

export default sanitizeHtml;
