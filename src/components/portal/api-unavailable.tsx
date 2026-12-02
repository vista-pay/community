import Link from 'next/link';
import { Wrench } from 'lucide-react';
import { Button, EmptyState } from '@/components/ui';

/**
 * A screen whose API route is not on this backend yet.
 *
 * The portal and API deploy separately. A new screen can ship while the old
 * API is still serving traffic and answer `Cannot GET /path`. That is a known
 * state, not a render failure: the officer gets an explanation and a way back
 * instead of an error boundary and a console stack.
 */
export function ApiUnavailable({ feature }: { feature: string }) {
  return (
    <EmptyState
      icon={<Wrench className="h-6 w-6" aria-hidden />}
      title={`${feature} is being switched on`}
      body="This screen is waiting for the current Rendi API to be deployed. Your records are untouched — try again shortly."
      action={
        <Link href="/dashboard">
          <Button variant="secondary">Back to dashboard</Button>
        </Link>
      }
    />
  );
}
