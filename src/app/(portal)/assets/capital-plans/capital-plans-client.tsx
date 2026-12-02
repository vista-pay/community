'use client';

import { useState } from 'react';
import { ArrowUpRight, Landmark, Plus, Upload, Users } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  Segmented,
  Select,
  Stat,
  Textarea,
} from '@/components/ui';
import { useCommunityId } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { useMutation, useQuery } from '@/hooks/use-query';
import { portalApi } from '@/services/portal';
import { date, money } from '@/lib/format';
import type { CapitalPlanStatus, CapitalPlansOverview, MemberRow } from '@/types';

type PlanType = 'SHARE' | 'INVESTMENT';

const statusTone = (status: string) =>
  status === 'ACTIVE' || status === 'POSTED' ? 'green' : status === 'PAUSED' || status === 'PENDING_APPROVAL' ? 'amber' : 'slate';

export function CapitalPlansClient({ initial, members }: { initial: CapitalPlansOverview; members: MemberRow[] }) {
  const communityId = useCommunityId();
  const { toast } = useToast();
  const { data, refresh } = useQuery(() => portalApi.capitalPlans(communityId), [communityId], { initial });
  const overview = data ?? initial;
  const [createOpen, setCreateOpen] = useState(false);
  const [openingOpen, setOpeningOpen] = useState(false);
  const [type, setType] = useState<PlanType>('SHARE');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [minimum, setMinimum] = useState('');
  const [maximum, setMaximum] = useState('');
  const [minimumPayment, setMinimumPayment] = useState('');
  const [maximumPayment, setMaximumPayment] = useState('');
  const [target, setTarget] = useState('');
  const [pricePerShare, setPricePerShare] = useState('');
  const [startsAt, setStartsAt] = useState(new Date().toISOString().slice(0, 10));
  const [allowMultiple, setAllowMultiple] = useState(true);
  const [openingMember, setOpeningMember] = useState('');
  const [openingPlan, setOpeningPlan] = useState('');
  const [openingAmount, setOpeningAmount] = useState('');
  const [openingShares, setOpeningShares] = useState('');
  const [openingNote, setOpeningNote] = useState('');

  const create = useMutation(
    () => portalApi.createCapitalPlan(communityId, {
      name, type, description: description || undefined,
      minimumSubscription: minimum, maximumPerSubscription: maximum,
      minimumContribution: minimumPayment, maximumContribution: maximumPayment || undefined,
      targetAmount: target || undefined, pricePerShare: type === 'SHARE' ? pricePerShare : undefined,
      startsAt, allowMultipleSubscriptions: allowMultiple, allowRecurringContributions: true,
      allowContributionsAfterTarget: false, status: 'DRAFT',
    }),
    {
      onSuccess: async () => { toast('Plan created as a draft', 'success'); setCreateOpen(false); resetPlan(); await refresh(); },
      onError: (message) => toast('Could not create plan', 'error', message),
    },
  );

  const changeStatus = useMutation(
    (planId: string, status: CapitalPlanStatus) => portalApi.setCapitalPlanStatus(communityId, planId, status),
    { onSuccess: async () => { toast('Plan status updated', 'success'); await refresh(); }, onError: (m) => toast('Could not update plan', 'error', m) },
  );

  const opening = useMutation(
    () => portalApi.importCapitalOpeningBalances(communityId, [{
      memberId: openingMember, planId: openingPlan, amount: openingAmount,
      shares: openingShares ? Number(openingShares) : undefined, note: openingNote || undefined,
    }]),
    {
      onSuccess: async (result) => {
        if (result.failed) toast('Opening balance needs attention', 'error', 'The row was rejected by validation.');
        else { toast('Opening balance submitted for approval', 'success'); setOpeningOpen(false); resetOpening(); await refresh(); }
      },
      onError: (m) => toast('Could not record opening balance', 'error', m),
    },
  );

  const decide = useMutation(
    (id: string, approve: boolean) => portalApi.decideCapitalOpeningBalance(communityId, id, approve),
    { onSuccess: async () => { toast('Opening balance reviewed', 'success'); await refresh(); }, onError: (m) => toast('Could not review balance', 'error', m) },
  );

  const resetPlan = () => { setName(''); setDescription(''); setMinimum(''); setMaximum(''); setMinimumPayment(''); setMaximumPayment(''); setTarget(''); setPricePerShare(''); };
  const resetOpening = () => { setOpeningMember(''); setOpeningPlan(''); setOpeningAmount(''); setOpeningShares(''); setOpeningNote(''); };
  const validPlan = name.trim() && Number(minimum) > 0 && Number(maximum) >= Number(minimum) && Number(minimumPayment) > 0 && (type !== 'SHARE' || Number(pricePerShare) > 0);
  const pendingOpening = overview.contributions.filter((c) => c.kind === 'OPENING_BALANCE' && c.status === 'PENDING_APPROVAL');

  return (
    <>
      <PageHeader
        title="Shares & investments"
        subtitle="Create member plans, collect gradually, allocate shares and migrate existing holdings"
        breadcrumb={<span>Assets</span>}
        actions={<div className="flex gap-2"><Button variant="secondary" onClick={() => setOpeningOpen(true)} icon={<Upload className="h-4 w-4" />}>Opening balance</Button><Button onClick={() => setCreateOpen(true)} icon={<Plus className="h-4 w-4" />}>New plan</Button></div>}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat label="Share capital" value={money(overview.totals.shareCapital)} icon={<Users className="h-4 w-4" />} />
        <Stat label="Member investments" value={money(overview.totals.investmentBalance)} icon={<Landmark className="h-4 w-4" />} />
        <Stat label="Members subscribed" value={overview.totals.membersSubscribed} icon={<Users className="h-4 w-4" />} />
        <Stat label="Active plans" value={overview.totals.activePlans} icon={<ArrowUpRight className="h-4 w-4" />} />
        <Stat label="Opening balances" value={money(overview.totals.openingBalances)} hint={`${overview.totals.pendingOpeningBalances} awaiting approval`} icon={<Upload className="h-4 w-4" />} />
      </div>

      <Card className="mb-6 overflow-hidden">
        <CardHeader title="Plans" subtitle="Limits are enforced independently per subscription, cycle and cumulative holding" />
        <DataTable
          rows={overview.plans}
          rowKey={(p) => p.id}
          columns={[
            { key: 'plan', header: 'Plan', cell: (p) => <div><p className="font-medium text-slate-900">{p.name}</p><p className="text-xs text-slate-500">{p.type === 'SHARE' ? `${money(p.pricePerShare ?? '0')} per share` : 'Member investment'}</p></div> },
            { key: 'range', header: 'Subscription range', cell: (p) => `${money(p.minimumSubscription)} – ${money(p.maximumPerSubscription)}` },
            { key: 'payment', header: 'Per payment', cell: (p) => `${money(p.minimumContribution)}${p.maximumContribution ? ` – ${money(p.maximumContribution)}` : '+'}`, hideOnMobile: true },
            { key: 'members', header: 'Subscriptions', cell: (p) => p._count?.subscriptions ?? 0, align: 'right' },
            { key: 'status', header: 'Status', cell: (p) => <Badge tone={statusTone(p.status)}>{p.status.toLowerCase()}</Badge> },
            { key: 'action', header: '', cell: (p) => p.status !== 'CLOSED' ? <Button size="sm" variant="secondary" disabled={changeStatus.pending} onClick={() => changeStatus.run(p.id, p.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE')}>{p.status === 'ACTIVE' ? 'Pause' : 'Activate'}</Button> : null },
          ]}
          empty={<EmptyState icon={<Landmark className="h-5 w-5" />} title="No plans yet" body="Create a share or investment plan with your cooperative's own rules." />}
        />
      </Card>

      <Card className="mb-6 overflow-hidden">
        <CardHeader title="Member subscriptions" subtitle="Live balances and progress for every subscription cycle" />
        <DataTable
          rows={overview.subscriptions}
          rowKey={(s) => s.id}
          columns={[
            { key: 'member', header: 'Member', cell: (s) => s.member ? (`${s.member.user.profile?.firstName ?? ''} ${s.member.user.profile?.lastName ?? ''}`.trim() || s.member.user.email) : s.memberId },
            { key: 'plan', header: 'Plan / cycle', cell: (s) => <div><p>{s.plan.name}</p><p className="text-xs text-slate-500">Cycle {s.cycleNumber}</p></div> },
            { key: 'paid', header: 'Contributed', cell: (s) => money(s.totalContributed), align: 'right' },
            { key: 'progress', header: 'Progress', cell: (s) => <div className="min-w-32"><div className="mb-1 flex justify-between text-xs"><span>{s.progress.percentage}%</span><span>{money(s.progress.remainingToMaximum)} left</span></div><ProgressBar value={s.progress.percentage} /></div> },
            { key: 'shares', header: 'Shares issued', cell: (s) => s.sharesAllocated, align: 'right', hideOnMobile: true },
            { key: 'status', header: 'Status', cell: (s) => <Badge tone={statusTone(s.status)}>{s.status.toLowerCase().replaceAll('_', ' ')}</Badge> },
          ]}
          empty={<EmptyState icon={<Users className="h-5 w-5" />} title="No subscriptions yet" body="Member subscriptions will appear here." />}
        />
      </Card>

      {pendingOpening.length > 0 && <Card className="mb-6 overflow-hidden"><CardHeader title="Opening balances awaiting verification" subtitle="Migrated holdings do not post as new cash until an officer verifies them" /><DataTable rows={pendingOpening} rowKey={(c) => c.id} columns={[
        { key: 'ref', header: 'Reference', cell: (c) => <span className="font-mono text-xs">{c.reference}</span> },
        { key: 'amount', header: 'Amount', cell: (c) => money(c.amount), align: 'right' },
        { key: 'source', header: 'Source', cell: (c) => c.sourceReference || 'Manual entry' },
        { key: 'date', header: 'Recorded', cell: (c) => date(c.createdAt), hideOnMobile: true },
        { key: 'review', header: '', cell: (c) => <div className="flex gap-2"><Button size="sm" onClick={() => decide.run(c.id, true)} disabled={decide.pending}>Approve</Button><Button size="sm" variant="secondary" onClick={() => decide.run(c.id, false)} disabled={decide.pending}>Reject</Button></div> },
      ]} /></Card>}

      <Card className="overflow-hidden"><CardHeader title="Contribution history" subtitle="Each payment and migrated holding keeps its own traceable reference" /><DataTable rows={overview.contributions} rowKey={(c) => c.id} columns={[
        { key: 'ref', header: 'Reference', cell: (c) => <span className="font-mono text-xs">{c.reference}</span> },
        { key: 'kind', header: 'Type', cell: (c) => c.kind.toLowerCase().replaceAll('_', ' ') },
        { key: 'amount', header: 'Amount', cell: (c) => money(c.amount), align: 'right' },
        { key: 'balance', header: 'Balance after', cell: (c) => c.balanceAfter ? money(c.balanceAfter) : 'Awaiting approval', align: 'right' },
        { key: 'status', header: 'Status', cell: (c) => <Badge tone={statusTone(c.status)}>{c.status.toLowerCase().replaceAll('_', ' ')}</Badge> },
        { key: 'date', header: 'Date', cell: (c) => date(c.createdAt), hideOnMobile: true },
      ]} empty={<EmptyState title="No contributions yet" body="Payments and opening balances will appear here." />} /></Card>

      <Modal open={createOpen} onClose={() => !create.pending && setCreateOpen(false)} title="Create capital plan" description="The plan starts as a draft so another officer can review its rules." footer={<><Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button><Button disabled={!validPlan} loading={create.pending} onClick={() => create.run()}>Create draft</Button></>}>
        <div className="space-y-4"><Field label="Plan type"><Segmented value={type} onChange={(v) => setType(v as PlanType)} label="Plan type" options={[{ value: 'SHARE', label: 'Shares' }, { value: 'INVESTMENT', label: 'Investment' }]} /></Field><Field label="Plan name" required><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Cooperative Investment Plan" /></Field><Field label="Description" optional><Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} /></Field><div className="grid gap-4 sm:grid-cols-2"><Field label="Minimum subscription" required><Input type="number" min="0" value={minimum} onChange={(e) => setMinimum(e.target.value)} /></Field><Field label="Maximum per subscription" required><Input type="number" min="0" value={maximum} onChange={(e) => setMaximum(e.target.value)} /></Field><Field label="Minimum contribution" required><Input type="number" min="0" value={minimumPayment} onChange={(e) => setMinimumPayment(e.target.value)} /></Field><Field label="Maximum contribution" optional><Input type="number" min="0" value={maximumPayment} onChange={(e) => setMaximumPayment(e.target.value)} /></Field><Field label="Target per member" optional><Input type="number" min="0" value={target} onChange={(e) => setTarget(e.target.value)} /></Field>{type === 'SHARE' && <Field label="Price per share" required><Input type="number" min="0" value={pricePerShare} onChange={(e) => setPricePerShare(e.target.value)} /></Field>}<Field label="Start date" required><Input type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></Field><Field label="Repeat subscriptions"><Select value={allowMultiple ? 'yes' : 'no'} onChange={(e) => setAllowMultiple(e.target.value === 'yes')}><option value="yes">Allowed after completion</option><option value="no">One per member</option></Select></Field></div></div>
      </Modal>

      <Modal open={openingOpen} onClose={() => !opening.pending && setOpeningOpen(false)} title="Record existing holding" description="This is marked as an opening balance and requires officer approval. It does not create a new cash deposit." footer={<><Button variant="secondary" onClick={() => setOpeningOpen(false)}>Cancel</Button><Button disabled={!openingMember || !openingPlan || Number(openingAmount) <= 0} loading={opening.pending} onClick={() => opening.run()}>Submit for approval</Button></>}>
        <div className="space-y-4"><Field label="Member" required><Select value={openingMember} onChange={(e) => setOpeningMember(e.target.value)}><option value="">Choose member</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name || m.email || m.memberCode}</option>)}</Select></Field><Field label="Plan or share class" required><Select value={openingPlan} onChange={(e) => setOpeningPlan(e.target.value)}><option value="">Choose plan</option>{overview.plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.type.toLowerCase()}</option>)}</Select></Field><div className="grid gap-4 sm:grid-cols-2"><Field label="Opening amount" required><Input type="number" min="0" value={openingAmount} onChange={(e) => setOpeningAmount(e.target.value)} /></Field><Field label="Shares already issued" optional><Input type="number" min="0" step="1" value={openingShares} onChange={(e) => setOpeningShares(e.target.value)} /></Field></div><Field label="Notes / legacy reference" optional><Textarea value={openingNote} onChange={(e) => setOpeningNote(e.target.value)} rows={3} /></Field></div>
      </Modal>
    </>
  );
}
