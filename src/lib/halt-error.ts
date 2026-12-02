/**
 * The API's community-halt messages, recognised in the browser.
 *
 * A stopped community is an expected state, not a crash: the officer is told
 * to open Billing & plan, and the portal error boundary must take them there
 * rather than showing "This page didn't load". Detection lives here rather
 * than in `server-api` because error boundaries are Client Components and
 * cannot import a `server-only` module.
 *
 * The backend is moving to a machine-readable `code`; until every build
 * sends it, the prose is the discriminator. Keeping the matcher tight avoids
 * misclassifying an unrelated 403.
 */
const HALT_CODE = 'COMMUNITY_HALTED';

export function isSubscriptionHalt(error: unknown): boolean {
  if (!(error instanceof Error)) return false;

  // A server Error crosses to the client boundary as a serialised value, so
  // `instanceof ApiError` is unreliable here. Both the code and the message
  // travel in plain fields.
  const candidate = error as Error & { status?: number; body?: unknown };
  const body = candidate.body as { code?: unknown; message?: unknown } | null | undefined;
  const code = body?.code;
  if (code === HALT_CODE) return true;
  // Historical 403s carry only the prose, which is enough to recognise them.
  return /subscription is unpaid/i.test(candidate.message);
}
