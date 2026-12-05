export const dynamic = "force-dynamic";

/**
 * GET /api/csrf — does nothing itself. Like every /api request it passes
 * through src/proxy.ts, which hands a first-time visitor their CSRF cookie.
 * apiFetch calls it before a visitor's first form submission on pages that
 * made no earlier API request.
 */
export function GET() {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
