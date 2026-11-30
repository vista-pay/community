import type { Metadata } from 'next';
import { communityGet } from '@/server/portal-data';
import type { MemberRow, SharesOverview } from '@/types';
import { SharesClient } from './shares-client';

export const metadata: Metadata = { title: 'Shares' };

export default async function SharesPage() {
 const [shares, members] = await Promise.all([
 communityGet<SharesOverview>('/portal/assets/shares'),
 communityGet<MemberRow[]>('/members'),
 ]);

 return <SharesClient initial={shares} members={members} />;
}
