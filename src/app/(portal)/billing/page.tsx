import type { Metadata } from 'next';
import { apiServerSafe } from '@/lib/server-api';
import { communityGetSafe, requireCommunityId } from '@/server/portal-data';
import type { DashboardData, Subscription, SubscriptionPlan } from '@/types';
import { BillingClient } from './billing-client';

export const metadata: Metadata = { title: 'Billing' };

export default async function BillingPage() {
  const communityId = await requireCommunityId();
  const [dashboard, current, plans] = await Promise.all([
    // The dashboard is a convenience for usage counts. It is not required:
    // a held community is precisely the one that may refuse this read.
    communityGetSafe<DashboardData>('/dashboard'),
    // The invoice that holds a community lives on its current subscription,
    // including an expired one. Fetch it directly so Billing never falls back
    // to "no active subscription" + buy-a-plan cards while money is owed.
    apiServerSafe<Subscription>('/community-subscriptions/current', {
      params: { communityId },
    }),
    apiServerSafe<SubscriptionPlan[]>('/community-subscriptions/plans'),
  ]);

  // Fallback for an older API without the `current` route, where the
  // dashboard was still readable.
  const subscriptionId = current?.id ?? dashboard?.subscription?.id;
  const subscription =
    current ??
    (subscriptionId
      ? await apiServerSafe<Subscription>(`/community-subscriptions/${subscriptionId}`)
      : null);

  /**
   * Usage against the plan limits. Normally taken from the dashboard already
   * loaded; if the dashboard is gated (a billing hold is the common case) the
   * page still has to render so the invoice can be paid. The subscription
   * response carries the plan and invoice; only the counts fall back to zero.
   */
  const usage = {
    members: dashboard?.members.active ?? 0,
    ajoGroups: dashboard?.ajo.groups ?? 0,
    walletBalance:
      dashboard?.wallet?.accounts.find((account) => account.currencyCode === 'NGN')?.available ??
      null,
  };

  return <BillingClient plans={plans ?? []} subscription={subscription} usage={usage} />;
}
