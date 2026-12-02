/**
 * Recognise "route does not exist" responses from the API.
 *
 * Nest's 404 for an unknown route is literally `Cannot GET /path`; the
 * envelope filter uses the same shape for a genuine not-found resource.
 * Both are expected when an older backend is still serving traffic while a
 * new portal screen ships: the page should show an empty state rather than
 * taking the whole route down through the error boundary.
 */
export function isMissingRoute(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const candidate = error as Error & { status?: number; message?: string };
  if (candidate.status !== 404) return false;
  return /cannot (get|post|put|patch|delete)\b/i.test(candidate.message ?? '');
}
