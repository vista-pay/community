import type { Metadata } from 'next';
import { communityGet } from '@/server/portal-data';
import { isMissingRoute } from '@/lib/not-found-error';
import { ApiUnavailable } from '@/components/portal/api-unavailable';
import type { MemberRow, SharesOverview } from '@/types';
import { SharesClient } from './shares-client';

export const metadata: Metadata = { title: 'Shares' };

export default async function SharesPage() {
  let shares: SharesOverview;
  let members: MemberRow[];
  try {
    [shares, members] = await Promise.all([
      communityGet<SharesOverview>('/portal/assets/shares'),
      communityGet<MemberRow[]>('/members'),
    ]);
  } catch (error) {
    if (isMissingRoute(error)) return <ApiUnavailable feature="Shares" />;
    throw error;
  }

  return <SharesClient initial={shares} members={members} />;
}
