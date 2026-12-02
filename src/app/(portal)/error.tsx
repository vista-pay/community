'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, CreditCard, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui';
import { isSubscriptionHalt } from '@/lib/halt-error';

/**
 * What an officer sees when a portal page fails to render.
 *
 * Without this, a server component that throws hands the whole route to the
 * browser, which shows "This page couldn't load" and two buttons that do not
 * help — no navigation, no sign of which community they were in, no way
 * anywhere except Back. That happened in production on the payouts screen,
 * which is precisely where someone is standing when they most need the rest
 * of the portal to still work.
 *
 * Scoped to the (portal) group so the shell and its navigation survive: the
 * failure is confined to the page, not the application.
 */
export default function PortalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const subscriptionHalt = isSubscriptionHalt(error);

  useEffect(() => {
    // The stop is an expected billing state, so it is not a production
    // failure worth an error log. Unexpected failures keep the digest log:
    // it is the only handle on the server-side stack Next withholds.
    if (subscriptionHalt) return;
    console.error('Portal page failed to render', error.digest ?? '', error);
  }, [error, subscriptionHalt]);

  // An unpaid subscription is the one "error" with a destination: Billing.
  // The API already spells out that nothing was lost; this screen repeats the
  // point and gets the officer to the invoice instead of a dead end.
  if (subscriptionHalt) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-16 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <CreditCard className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-lg font-bold text-navy-900">Billing &amp; plan needs attention</h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-slate-500">
          This community&rsquo;s Rendi subscription is unpaid, so activity is paused. Nothing has
          been lost — members, contributions, savings and records are all intact. Open Billing
          &amp; plan to settle the invoice and everything resumes immediately.
        </p>
        <div className="mt-6">
          <Link href="/billing">
            <Button icon={<CreditCard className="h-4 w-4" />}>Open Billing &amp; plan</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
        <AlertTriangle className="h-6 w-6" aria-hidden />
      </span>
      <h1 className="mt-4 text-lg font-bold text-navy-900">This page didn&rsquo;t load</h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-slate-500">
        Something went wrong fetching it. Your community&rsquo;s money and records are not
        affected — this is the page failing to draw, not an action failing to save.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button onClick={reset} icon={<RefreshCw className="h-4 w-4" />}>
          Try again
        </Button>
        <Link href="/dashboard">
          <Button variant="secondary">Back to dashboard</Button>
        </Link>
      </div>

      {/*
        A digest means the failure was on the server and Next has withheld the
        detail; the reference is all there is to go on. Without one it failed
        in the browser, where the message is already in the console and
        withholding it from the officer helps nobody — it is the one line
        support needs, and they are the only person who can send it.
      */}
      {error.digest ? (
        <p className="mt-6 font-mono text-[11.5px] text-slate-400">Reference {error.digest}</p>
      ) : error.message ? (
        <details className="mt-6 w-full text-left">
          <summary className="cursor-pointer text-center text-[11.5px] text-slate-400">
            Technical detail
          </summary>
          <p className="mt-2 break-words rounded-lg bg-slate-50 p-3 font-mono text-[11.5px] text-slate-500">
            {error.message}
          </p>
        </details>
      ) : null}
    </div>
  );
}
