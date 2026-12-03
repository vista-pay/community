import type { Metadata } from 'next';
import { communityGet } from '@/server/portal-data';
import { isMissingRoute } from '@/lib/not-found-error';
import { ApiUnavailable } from '@/components/portal/api-unavailable';
import type { CapitalPlansOverview, MemberRow } from '@/types';
import { CapitalPlansClient } from './capital-plans-client';

export const metadata: Metadata = { title: 'Member Shares & Investments' };

export default async function CapitalPlansPage() {
  let overview: CapitalPlansOverview;
  let members: MemberRow[];
  try {
    [overview, members] = await Promise.all([
      communityGet<CapitalPlansOverview>('/portal/capital-plans'),
      communityGet<MemberRow[]>('/members'),
    ]);
  } catch (error) {
    if (isMissingRoute(error)) return <ApiUnavailable feature="Shares and investments plans" />;
    throw error;
  }
  return <CapitalPlansClient initial={overview} members={members} />;
}
