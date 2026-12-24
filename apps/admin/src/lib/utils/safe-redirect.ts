/**
 * Where to send an admin after sign-in. `callbackUrl` comes from the query
 * string, so anyone can craft it: only same-site paths are followed (F-34).
 * A value starting with `//` or `/\` would be read by the browser as another
 * host, so those fall back to the default too.
 */
export const DEFAULT_AFTER_LOGIN = "/dashboard";

export function safeCallbackPath(raw: string | null | undefined): string {
  if (!raw) return DEFAULT_AFTER_LOGIN;
  let path = raw;
  // Older links double-encoded the value; decode once more if it still looks encoded.
  if (/^%2F/i.test(path)) {
    try {
      path = decodeURIComponent(path);
    } catch {
      return DEFAULT_AFTER_LOGIN;
    }
  }
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) {
    return DEFAULT_AFTER_LOGIN;
  }
  // Control characters (tabs, newlines) are stripped by URL parsers and can
  // turn "/\t/evil.example" into "//evil.example".
  for (let i = 0; i < path.length; i++) {
    const c = path.charCodeAt(i);
    if (c < 0x20 || c === 0x7f) return DEFAULT_AFTER_LOGIN;
  }
  return path;
}
