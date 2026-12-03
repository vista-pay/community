import type { Metadata } from 'next';
import Link from 'next/link';
import { PiggyBank, TrendingUp } from 'lucide-react';
import { communityGetSafe } from '@/server/portal-data';
import type {
 CapitalPlansOverview,
 SavingsOverview,
} from '@/types';
import { Card, PageHeader } from '@/components/ui';
import { money } from '@/lib/format';

export const metadata: Metadata = { title: 'Assets' };

/**
 * One place to see everything the community owns or holds for its members.
 * Savings is a liability to members; shares are their equity; investments are
 * the community's own assets. Keeping them under one hub makes that
 * distinction visible without forcing an officer through the books.
 */
export default async function AssetsPage() {
 const [capital, savings] = await Promise.all([
 communityGetSafe<CapitalPlansOverview>('/portal/capital-plans'),
 communityGetSafe<SavingsOverview>('/portal/savings/accounts'),
 ]);

 const sections = [
 {
 href: '/assets/capital-plans',
 label: 'Shares & Investments',
 description: 'Plans, subscriptions, gradual contributions and opening balances',
 icon: TrendingUp,
 figure: capital
 ? money(Number(capital.totals.shareCapital) + Number(capital.totals.investmentBalance))
 : '—',
 detail: capital ? `${capital.totals.activePlans} active plans` : 'No member plans yet',
 },
 {
 href: '/assets/savings',
 label: 'Savings',
 description: "Money the community owes back to members",
 icon: PiggyBank,
 figure: savings ? money(savings.totals.savingsLedger) : '—',
 detail: savings ? `${savings.totals.members} active accounts` : 'No savings accounts yet',
 },
 ];

 return (
 <>
 <PageHeader
 title="Assets"
 subtitle="Member shares, investment contributions and savings"
 breadcrumb={<span>Community</span>}
 />
 <div className="grid gap-4 md:grid-cols-2">
 {sections.map((section) => (
 <Link key={section.href} href={section.href as never} className="group">
 <Card className="h-full transition-colors group-hover:border-brand-200">
 <div className="flex h-full flex-col gap-4 p-5">
 <div className="flex items-center justify-between">
 <section.icon className="h-5 w-5 text-slate-500" />
 <span className="text-xs text-slate-500 group-hover:text-brand-600">Open →</span>
 </div>
 <div>
 <p className="font-semibold">{section.label}</p>
 <p className="mt-1 text-sm text-slate-500">{section.description}</p>
 </div>
 <div className="mt-auto">
 <p className="text-xl font-semibold tabular-nums">{section.figure}</p>
 <p className="text-xs text-slate-500">{section.detail}</p>
 </div>
 </div>
 </Card>
 </Link>
 ))}
 </div>
 </>
 );
}
