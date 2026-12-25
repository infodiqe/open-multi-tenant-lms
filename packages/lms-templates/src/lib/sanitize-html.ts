/**
 * Kept so existing imports keep working. The implementation is the shared, parser-based
 * sanitiser (F-17); the regex version that lived here let entity-encoded `javascript:` URLs through.
 */
export { sanitizeHtml, default } from "@open-mtlms/shared/sanitize";
