import type { Metadata } from 'next';
import { communityGet } from '@/server/portal-data';
import type { MemberRow } from '@/types';
import { CapitalPlanForm } from '../capital-plan-form';

export const metadata: Metadata = { title: 'Create Capital Plan' };

export default async function NewCapitalPlanPage() {
  const members = await communityGet<MemberRow[]>('/members');
  return <CapitalPlanForm members={members} />;
}
