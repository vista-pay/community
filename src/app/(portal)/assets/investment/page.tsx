import type { Metadata } from 'next';
import { communityGet } from '@/server/portal-data';
import type { InvestmentsOverview } from '@/types';
import { InvestmentClient } from './investment-client';

export const metadata: Metadata = { title: 'Investment' };

export default async function InvestmentPage() {
 const investments = await communityGet<InvestmentsOverview>('/portal/assets/investments');
 return <InvestmentClient initial={investments} />;
}
