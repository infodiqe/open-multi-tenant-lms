/**
 * Which request header names the tenant host (finding F-11).
 *
 * `x-tenant-host` is set by src/middleware.ts from the request's own `Host`, after it removed
 * any client-sent value, so it is trusted wherever the middleware runs. The fallback is `Host`.
 * `x-forwarded-host` and `x-original-host` are deliberately ignored: a client can send them.
 */
export function pickTenantHost(get: (name: string) => string | null | undefined): string {
  return get("x-tenant-host") || get("host") || "";
}
