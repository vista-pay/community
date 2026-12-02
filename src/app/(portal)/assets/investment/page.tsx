import type { Metadata } from 'next';
import { communityGet } from '@/server/portal-data';
import { isMissingRoute } from '@/lib/not-found-error';
import { ApiUnavailable } from '@/components/portal/api-unavailable';
import type { InvestmentsOverview } from '@/types';
import { InvestmentClient } from './investment-client';

export const metadata: Metadata = { title: 'Investment' };

export default async function InvestmentPage() {
  let investments: InvestmentsOverview;
  try {
    investments = await communityGet<InvestmentsOverview>('/portal/assets/investments');
  } catch (error) {
    if (isMissingRoute(error)) return <ApiUnavailable feature="Investments" />;
    throw error;
  }
  return <InvestmentClient initial={investments} />;
}
