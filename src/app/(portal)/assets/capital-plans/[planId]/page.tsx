import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { communityGet } from '@/server/portal-data';
import type { CapitalPlansOverview, MemberRow } from '@/types';
import { CapitalPlanForm } from '../capital-plan-form';

export const metadata: Metadata = { title: 'Edit Capital Plan' };

export default async function EditCapitalPlanPage({ params }: { params: Promise<{ planId: string }> }) {
  const { planId } = await params;
  const [overview, members] = await Promise.all([
    communityGet<CapitalPlansOverview>('/portal/capital-plans'),
    communityGet<MemberRow[]>('/members'),
  ]);
  const plan = overview.plans.find((item) => item.id === planId);
  if (!plan) notFound();
  return <CapitalPlanForm plan={plan} members={members} />;
}
