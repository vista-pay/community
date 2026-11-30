import type { Metadata } from 'next';
import { communityGet } from '@/server/portal-data';
import type { MemberRow, SavingsOverview, SavingsProduct } from '@/types';
import { SavingsClient } from '@/app/(portal)/savings/savings-client';

export const metadata: Metadata = { title: 'Savings' };

export default async function AssetsSavingsPage() {
 const [overview, products, members] = await Promise.all([
 communityGet<SavingsOverview>('/portal/savings/accounts'),
 communityGet<SavingsProduct[]>('/portal/savings/products'),
 communityGet<MemberRow[]>('/members'),
 ]);

 return <SavingsClient initial={{ overview, products, members }} />;
}
