/**
 * Strip characters that can break or forge log lines (CR, LF, NUL, Unicode line
 * separators). Use on every user-controlled value before it is interpolated into
 * a log message so log injection (CodeQL js/log-injection) cannot succeed.
 */
export function sanitizeForLog(value: string | null | undefined): string {
  if (value == null) return "";
  return String(value).replace(/[\0\r\n\u2028\u2029]/g, "");
}
