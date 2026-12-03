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
  LinkButton,
  Modal,
  PageHeader,
  ProgressBar,
  Select,
  Stat,
  Textarea,
} from '@/components/ui';
import { useCommunityId } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { useMutation, useQuery } from '@/hooks/use-query';
import { portalApi } from '@/services/portal';
import { date, money } from '@/lib/format';
import type {
  CapitalPlanStatus,
  CapitalPlansOverview,
  CapitalSubscription,
  MemberRow,
} from '@/types';

const statusTone = (status: string) =>
  status === 'ACTIVE' || status === 'POSTED' ? 'green' : status === 'PAUSED' || status === 'PENDING_APPROVAL' ? 'amber' : 'slate';

export function CapitalPlansClient({ initial, members }: { initial: CapitalPlansOverview; members: MemberRow[] }) {
  const communityId = useCommunityId();
  const { toast } = useToast();
  const { data, refresh } = useQuery(() => portalApi.capitalPlans(communityId), [communityId], { initial });
  const overview = data ?? initial;
  const [openingOpen, setOpeningOpen] = useState(false);
  const [openingMember, setOpeningMember] = useState('');
  const [openingPlan, setOpeningPlan] = useState('');
  const [openingAmount, setOpeningAmount] = useState('');
  const [openingShares, setOpeningShares] = useState('');
  const [openingNote, setOpeningNote] = useState('');
  const [allocationTarget, setAllocationTarget] = useState<CapitalSubscription | null>(null);
  const [allocationShares, setAllocationShares] = useState('');
  const [allocationNote, setAllocationNote] = useState('');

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

  const allocate = useMutation(
    () => portalApi.allocateCapitalShares(
      communityId,
      allocationTarget!.id,
      Number(allocationShares),
      allocationNote || undefined,
    ),
    {
      onSuccess: async () => {
        toast('Shares allocated and added to the issued-share register', 'success');
        setAllocationTarget(null);
        setAllocationShares('');
        setAllocationNote('');
        await refresh();
      },
      onError: (message) => toast('Could not allocate shares', 'error', message),
    },
  );

  const resetOpening = () => { setOpeningMember(''); setOpeningPlan(''); setOpeningAmount(''); setOpeningShares(''); setOpeningNote(''); };
  const pendingOpening = overview.contributions.filter((c) => c.kind === 'OPENING_BALANCE' && c.status === 'PENDING_APPROVAL');
  const allocatableShares = (subscription: CapitalSubscription) => {
    if (subscription.plan.type !== 'SHARE' || !subscription.plan.pricePerShare) return 0;
    const unallocated = Number(subscription.totalContributed) - Number(subscription.allocatedAmount);
    return Math.max(0, Math.floor(unallocated / Number(subscription.plan.pricePerShare)));
  };

  return (
    <>
      <PageHeader
        title="Member shares & investments"
        subtitle="Create member plans, collect gradually, allocate shares and migrate existing holdings"
        breadcrumb={<span>Assets</span>}
        actions={<div className="flex gap-2"><Button variant="secondary" onClick={() => setOpeningOpen(true)} icon={<Upload className="h-4 w-4" />}>Opening balance</Button><LinkButton href="/assets/capital-plans/new" icon={<Plus className="h-4 w-4" />}>New plan</LinkButton></div>}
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
            { key: 'action', header: '', cell: (p) => <div className="flex justify-end gap-2"><LinkButton href={`/assets/capital-plans/${p.id}`} size="sm" variant="secondary">Edit</LinkButton>{p.status !== 'CLOSED' ? <Button size="sm" variant="secondary" disabled={changeStatus.pending} onClick={() => changeStatus.run(p.id, p.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE')}>{p.status === 'ACTIVE' ? 'Pause' : 'Activate'}</Button> : null}</div> },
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
            {
              key: 'action',
              header: '',
              cell: (subscription) => {
                const available = allocatableShares(subscription);
                return available > 0 ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setAllocationTarget(subscription);
                      setAllocationShares(String(available));
                      setAllocationNote('');
                    }}
                  >
                    Allocate shares
                  </Button>
                ) : null;
              },
            },
          ]}
          empty={<EmptyState icon={<Users className="h-5 w-5" />} title="No subscriptions yet" body="Member subscriptions will appear here." />}
        />
      </Card>

      <Card className="mb-6 overflow-hidden">
        <CardHeader
          title="Issued share register"
          subtitle="Complete share units issued from paid share subscriptions"
        />
        <DataTable
          rows={overview.allocations}
          rowKey={(allocation) => allocation.id}
          columns={[
            {
              key: 'reference',
              header: 'Reference',
              cell: (allocation) => (
                <span className="font-mono text-xs">{allocation.reference}</span>
              ),
            },
            {
              key: 'member',
              header: 'Member',
              cell: (allocation) => {
                const member = allocation.subscription.member;
                const profile = member?.user.profile;
                return (
                  `${profile?.firstName ?? ''} ${profile?.lastName ?? ''}`.trim() ||
                  member?.user.email ||
                  member?.memberCode ||
                  allocation.subscription.memberId
                );
              },
            },
            {
              key: 'plan',
              header: 'Plan / cycle',
              cell: (allocation) => (
                <div>
                  <p>{allocation.subscription.plan.name}</p>
                  <p className="text-xs text-slate-500">
                    Cycle {allocation.subscription.cycleNumber}
                  </p>
                </div>
              ),
            },
            {
              key: 'shares',
              header: 'Shares issued',
              cell: (allocation) => allocation.shares,
              align: 'right',
            },
            {
              key: 'amount',
              header: 'Issued value',
              cell: (allocation) =>
                money(allocation.amount, allocation.subscription.plan.currencyCode),
              align: 'right',
            },
            {
              key: 'date',
              header: 'Issued',
              cell: (allocation) => date(allocation.approvedAt ?? allocation.createdAt),
              hideOnMobile: true,
            },
          ]}
          empty={
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No shares issued yet"
              body="Once a member has paid for complete share units, allocate them from the subscription above."
            />
          }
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

      <Modal open={openingOpen} onClose={() => !opening.pending && setOpeningOpen(false)} title="Record existing holding" description="This is marked as an opening balance and requires officer approval. It does not create a new cash deposit." footer={<><Button variant="secondary" onClick={() => setOpeningOpen(false)}>Cancel</Button><Button disabled={!openingMember || !openingPlan || Number(openingAmount) <= 0} loading={opening.pending} onClick={() => opening.run()}>Submit for approval</Button></>}>
        <div className="space-y-4"><Field label="Member" required><Select value={openingMember} onChange={(e) => setOpeningMember(e.target.value)}><option value="">Choose member</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name || m.email || m.memberCode}</option>)}</Select></Field><Field label="Plan or share class" required><Select value={openingPlan} onChange={(e) => setOpeningPlan(e.target.value)}><option value="">Choose plan</option>{overview.plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.type.toLowerCase()}</option>)}</Select></Field><div className="grid gap-4 sm:grid-cols-2"><Field label="Opening amount" required><Input type="number" min="0" value={openingAmount} onChange={(e) => setOpeningAmount(e.target.value)} /></Field><Field label="Shares already issued" optional><Input type="number" min="0" step="1" value={openingShares} onChange={(e) => setOpeningShares(e.target.value)} /></Field></div><Field label="Notes / legacy reference" optional><Textarea value={openingNote} onChange={(e) => setOpeningNote(e.target.value)} rows={3} /></Field></div>
      </Modal>

      <Modal
        open={Boolean(allocationTarget)}
        onClose={() => !allocate.pending && setAllocationTarget(null)}
        title="Allocate paid shares"
        description="Only fully paid share units can be issued. The allocation moves their value from shares awaiting allocation into issued share capital."
        footer={<><Button variant="secondary" onClick={() => setAllocationTarget(null)} disabled={allocate.pending}>Cancel</Button><Button disabled={Number(allocationShares) < 1 || Number(allocationShares) > (allocationTarget ? allocatableShares(allocationTarget) : 0)} loading={allocate.pending} onClick={() => allocate.run()}>Issue shares</Button></>}
      >
        {allocationTarget && <div className="space-y-4"><div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600"><p className="font-medium text-slate-900">{allocationTarget.plan.name}</p><p>{allocatableShares(allocationTarget)} fully paid shares available to issue</p></div><Field label="Number of shares" required><Input type="number" min={1} max={allocatableShares(allocationTarget)} step={1} value={allocationShares} onChange={(e) => setAllocationShares(e.target.value)} /></Field><Field label="Allocation note" optional><Textarea value={allocationNote} onChange={(e) => setAllocationNote(e.target.value)} rows={3} placeholder="e.g. Approved at monthly allocation review" /></Field></div>}
      </Modal>
    </>
  );
}
