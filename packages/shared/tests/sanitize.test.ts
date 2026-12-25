import assert from "node:assert/strict";
import test from "node:test";

import { parseFragment } from "parse5";

import { sanitizeHtml } from "../src/sanitize";

interface N {
  nodeName: string;
  tagName?: string;
  attrs?: { name: string; value: string }[];
  childNodes?: N[];
}

const OK_TAGS = new Set("a abbr b blockquote br code div em figcaption figure h1 h2 h3 h4 h5 h6 hr i img li mark ol p pre s small span strong sub sup table tbody td tfoot th thead tr u ul".split(" "));
const OK_ATTRS = new Set(["class", "title", "href", "src", "alt", "width", "height", "colspan", "rowspan", "style", "target", "rel"]);
const OK_SCHEMES = new Set(["http", "https", "mailto", "tel"]);

/**
 * Independent oracle: parse the OUTPUT the way a browser would and check what is in it. It shares
 * no code with the sanitiser, so a bug there cannot hide here.
 */
function violations(html: string): string[] {
  const found: string[] = [];
  const visit = (n: N) => {
    if (n.tagName) {
      if (!OK_TAGS.has(n.tagName)) found.push(`tag <${n.tagName}>`);
      for (const a of n.attrs ?? []) {
        if (!OK_ATTRS.has(a.name)) found.push(`attribute ${a.name} on <${n.tagName}>`);
        if (a.name === "href" || a.name === "src") {
          // eslint-disable-next-line no-control-regex
          const url = a.value.replace(/[\s\x00-\x1f]+/g, "").toLowerCase();
          const scheme = /^([a-z][a-z0-9+.-]*):/.exec(url)?.[1];
          const dataImage = a.name === "src" && /^data:image\/(png|jpe?g|gif|webp);base64,/.test(url);
          if (scheme && !OK_SCHEMES.has(scheme) && !dataImage) found.push(`url ${a.value}`);
        }
        if (a.name === "style" && !/^text-align: (left|center|right|justify)$/.test(a.value)) found.push(`style ${a.value}`);
      }
    }
    for (const c of n.childNodes ?? []) visit(c);
  };
  visit(parseFragment(html) as unknown as N);
  return found;
}

const PAYLOADS = [
  "<script>alert(1)</script>",
  "<SCRIPT SRC=//evil.example/x.js></SCRIPT>",
  "<scr<script>ipt>alert(1)</scr</script>ipt>",
  "<<script>alert(1)//<</script>",
  "<img src=x onerror=alert(1)>",
  "<img src=\"x\" onerror=\"alert(1)\">",
  "<IMG SRC=`javascript:alert(1)`>",
  "<img src=\"javascript:alert(1)\">",
  "<a href=\"javascript:alert(1)\">x</a>",
  "<a href=\"  JaVaScRiPt:alert(1)\">x</a>",
  "<a href=\"java&#x73;cript:alert(1)\">x</a>",
  "<a href=\"java&#115;cript:alert(1)\">x</a>",
  "<a href=\"java&Tab;script:alert(1)\">x</a>",
  "<a href=\"jav&#x09;ascript:alert(1)\">x</a>",
  "<a href=\"javascript&colon;alert(1)\">x</a>",
  "<a href=\"vbscript:msgbox(1)\">x</a>",
  "<a href=\"data:text/html,<script>alert(1)</script>\">x</a>",
  "<img src=\"data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+\">",
  "<svg onload=alert(1)>",
  "<svg><script>alert(1)</script></svg>",
  "<svg><a xlink:href=\"javascript:alert(1)\"><text>x</text></a></svg>",
  "<math><mi xlink:href=\"javascript:alert(1)\">x</mi></math>",
  "<iframe src=\"javascript:alert(1)\"></iframe>",
  "<iframe srcdoc=\"<script>alert(1)</script>\"></iframe>",
  "<object data=\"javascript:alert(1)\"></object>",
  "<embed src=\"javascript:alert(1)\">",
  "<form action=\"javascript:alert(1)\"><input type=submit></form>",
  "<button formaction=\"javascript:alert(1)\">x</button>",
  "<input onfocus=alert(1) autofocus>",
  "<details open ontoggle=alert(1)>",
  "<body onload=alert(1)>",
  "<div style=\"background:url(javascript:alert(1))\">x</div>",
  "<div style=\"width:expression(alert(1))\">x</div>",
  "<div style=\"position:fixed;top:0;left:0;width:100%;height:100%\">x</div>",
  "<p style=\"text-align:center; background:url(//evil.example/p)\">x</p>",
  "<link rel=stylesheet href=//evil.example/x.css>",
  "<meta http-equiv=refresh content=\"0;url=javascript:alert(1)\">",
  "<base href=\"//evil.example/\">",
  "<style>@import 'x';</style>",
  "<style>*{background:url(javascript:alert(1))}</style>",
  "<template><script>alert(1)</script></template>",
  "<noscript><p title=\"</noscript><img src=x onerror=alert(1)>\">",
  "<textarea></textarea><img src=x onerror=alert(1)>",
  "<title></title><img src=x onerror=alert(1)>",
  "<xmp><img src=x onerror=alert(1)></xmp>",
  "<plaintext><img src=x onerror=alert(1)>",
  "<!--<img src=\"--><img src=x onerror=alert(1)//\">",
  "<![CDATA[<img src=x onerror=alert(1)>]]>",
  "<a href=\"x\" onclick=\"alert(1)\" onmouseover=alert(1)>x</a>",
  "<a href=x onclick=alert(1)//>x</a>",
  "<p onclick='alert(1)'>x</p>",
  "<p/onclick=alert(1)>x</p>",
  "<img/src=x/onerror=alert(1)>",
  "<img src=x onerror=alert(1) src=y>",
  "<table><td background=\"javascript:alert(1)\">x</td></table>",
  "<video><source onerror=alert(1)></video>",
  "<audio src=x onerror=alert(1)>",
  "<marquee onstart=alert(1)>x</marquee>",
  "<isindex action=javascript:alert(1)>",
  "<select><style><img src=x onerror=alert(1)></style></select>",
  "<table><style><img src=x onerror=alert(1)></style></table>",
  "<form><math><mtext></form><form><mglyph><style></math><img src onerror=alert(1)>",
  "<a href=\"//evil.example\">protocol-relative</a>",
];

test("no payload leaves anything dangerous in the output", () => {
  for (const payload of PAYLOADS) {
    const out = sanitizeHtml(payload);
    assert.deepEqual(violations(out), [], `payload: ${payload}\noutput:  ${out}`);
  }
});

test("output is stable: sanitising it again changes nothing (no mutation XSS)", () => {
  for (const payload of PAYLOADS) {
    const once = sanitizeHtml(payload);
    assert.equal(sanitizeHtml(once), once, `payload: ${payload}`);
  }
});

test("fuzz: random splices of hostile fragments stay clean and stable", () => {
  let seed = 12345;
  const rnd = (n: number) => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed % n;
  };
  const bits = ["<", ">", "\"", "'", "=", "/", "&#x6a;avascript:", "&lt;", "<script>", "</script>", "<img ", "src=", "onerror=", "alert(1)", "<a href=", "<svg>", "<style>", "</style>", "<!--", "-->", "<math>", "<textarea>", "<noscript>", "x", " ", "javascript:", "`"];
  for (let i = 0; i < 4000; i++) {
    let s = "";
    for (let j = 0, n = 3 + rnd(14); j < n; j++) s += bits[rnd(bits.length)];
    const out = sanitizeHtml(s);
    assert.deepEqual(violations(out), [], `input: ${JSON.stringify(s)}\noutput: ${out}`);
    assert.equal(sanitizeHtml(out), out, `unstable for ${JSON.stringify(s)}`);
  }
});

test("keeps the formatting authors use", () => {
  const html =
    "<h2>Title</h2><p style=\"text-align:center\">Hello <strong>bold</strong>, <em>it</em>, <u>u</u> and <a href=\"https://example.com/a?b=1&amp;c=2\">a link</a>.</p>" +
    "<ul><li>one</li><li>two</li></ul><table><thead><tr><th colspan=\"2\">H</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>" +
    "<img src=\"https://cdn.example.com/p.png\" alt=\"pic\" width=\"300\"><blockquote>q</blockquote><pre><code>x &lt; y</code></pre>";
  const out = sanitizeHtml(html);
  for (const keep of ["<h2>Title</h2>", "text-align: center", "<strong>bold</strong>", "<em>it</em>", "<li>two</li>", "colspan=\"2\"", "src=\"https://cdn.example.com/p.png\"", "alt=\"pic\"", "width=\"300\"", "<blockquote>q</blockquote>", "x &lt; y"]) {
    assert.ok(out.includes(keep), `lost ${keep} in ${out}`);
  }
  assert.ok(out.includes('href="https://example.com/a?b=1&amp;c=2"'));
  assert.ok(out.includes('target="_blank"') && out.includes('rel="noopener noreferrer"'));
});

test("allows mailto, tel, relative links and raster data images", () => {
  const out = sanitizeHtml("<a href=\"mailto:a@example.com\">m</a><a href=\"tel:+911234567890\">t</a><a href=\"/courses\">r</a><a href=\"#x\">h</a><img src=\"data:image/png;base64,iVBORw0KGgo=\">");
  assert.deepEqual(violations(out), []);
  for (const keep of ["mailto:a@example.com", "tel:+911234567890", 'href="/courses"', 'href="#x"', "data:image/png;base64,iVBORw0KGgo="]) assert.ok(out.includes(keep), keep);
});

test("keeps the text of removed and unknown elements, drops script and style content", () => {
  assert.equal(sanitizeHtml("<custom-thing>kept</custom-thing><script>gone()</script><style>gone{}</style>"), "kept");
  assert.equal(sanitizeHtml("a &amp; b &lt;i&gt;"), "a &amp; b &lt;i&gt;");
});

test("null, undefined, empty and non-strings give an empty string", () => {
  for (const v of [null, undefined, "", 5 as unknown as string, {} as unknown as string]) assert.equal(sanitizeHtml(v), "");
});

test("iframes are removed unless the host is allowlisted, and are then sandboxed", () => {
  const yt = "<iframe src=\"https://www.youtube.com/embed/abc\" width=\"560\" height=\"315\" allowfullscreen onload=\"alert(1)\"></iframe>";
  assert.equal(sanitizeHtml(yt), "");
  const out = sanitizeHtml(yt, { iframeHosts: ["www.youtube.com"] });
  assert.match(out, /^<iframe src="https:\/\/www\.youtube\.com\/embed\/abc"/);
  assert.match(out, /sandbox="/);
  assert.ok(!/onload/.test(out));
  for (const bad of [
    "<iframe src=\"https://evil.example/embed\"></iframe>",
    "<iframe src=\"http://www.youtube.com/embed/x\"></iframe>",
    "<iframe src=\"javascript:alert(1)\"></iframe>",
    "<iframe srcdoc=\"<script>alert(1)</script>\"></iframe>",
    "<iframe src=\"https://www.youtube.com.evil.example/x\"></iframe>",
    "<iframe src=\"https://www.youtube.com@evil.example/x\"></iframe>",
  ]) {
    assert.equal(sanitizeHtml(bad, { iframeHosts: ["www.youtube.com"] }), "", bad);
  }
});

test("escapeHtml makes any text inert as HTML content", async () => {
  const { escapeHtml } = await import("../src/sanitize");
  const out = escapeHtml("<img src=x onerror=alert(1)> & \"q\"");
  assert.equal(out, "&lt;img src=x onerror=alert(1)&gt; &amp; \"q\"");
  assert.deepEqual(violations(out), []);
});
