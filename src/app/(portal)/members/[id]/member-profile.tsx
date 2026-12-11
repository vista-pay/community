'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  CalendarCheck,
  Coins,
  Download,
  HandCoins,
  PiggyBank,
  RefreshCw,
  Scale,
  TrendingUp,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Card,
  CardHeader,
  EmptyState,
  KV,
  PageHeader,
  StatusBadge,
  Stat,
  Tabs,
} from '@/components/ui';
import { date, humanise, money } from '@/lib/format';
import { sumMoney } from '@/lib/money';
import { downloadCsv } from '@/lib/csv';
import { useQuery } from '@/hooks/use-query';
import { useCommunityId } from '@/components/providers/session-provider';
import { portalApi } from '@/services/portal';
import { SuspendMember, SuspensionNotice, useSuspensionScopes } from './suspend-member';
import type { MemberDetail } from '@/types';
import { isOfficerRole } from '@/lib/roles';
import { RecordOpeningBalance } from './record-opening-balance';

type Tab = 'overview' | 'savings' | 'investments' | 'shares' | 'ajo' | 'loans' | 'conduct';

function savingsStatusTone(status: string): 'green' | 'amber' | 'slate' {
  if (status === 'ACTIVE') return 'green';
  if (status === 'DORMANT') return 'amber';
  return 'slate';
}

function isSavingsDebit(type: string) {
  return type === 'WITHDRAWAL';
}

type MemberCapitalSubscription = MemberDetail['capital']['subscriptions'][number];

const CAPITAL_STATUS: Record<string, { status: string; label: string }> = {
  ACTIVE: { status: 'active', label: 'Active' },
  TARGET_REACHED: { status: 'approved', label: 'Target reached' },
  MAXIMUM_REACHED: { status: 'completed', label: 'Fully paid' },
  COMPLETED: { status: 'completed', label: 'Completed' },
  CANCELLED: { status: 'cancelled', label: 'Cancelled' },
};

const CONTRIBUTION_STATUS: Record<string, { status: string; label: string }> = {
  POSTED: { status: 'paid', label: 'Posted' },
  PENDING_APPROVAL: { status: 'awaiting_approval', label: 'Pending approval' },
  REVERSED: { status: 'reversed', label: 'Reversed' },
  REJECTED: { status: 'rejected', label: 'Rejected' },
};

/**
 * Investments and shares are the same shape to an officer: a cycle, money
 * paid in, and the payments that made it. One card serves both tabs.
 */
function CapitalSubscriptionsCard({
  title,
  subtitle,
  totalLabel,
  total,
  emptyTitle,
  emptyBody,
  icon,
  subscriptions,
  shares = false,
}: {
  title: string;
  subtitle: string;
  totalLabel: string;
  total: string;
  emptyTitle: string;
  emptyBody: string;
  icon: ReactNode;
  subscriptions: MemberCapitalSubscription[];
  shares?: boolean;
}) {
  return (
    <Card>
      <CardHeader
        title={title}
        subtitle={subtitle}
        action={
          subscriptions.length > 0 ? (
            <div className="rounded-lg bg-brand-50 px-3 py-1.5 text-right">
              <p className="text-[11px] font-medium uppercase tracking-wide text-brand-700">{totalLabel}</p>
              <p className="tnum text-sm font-semibold text-navy-900">{money(total)}</p>
            </div>
          ) : null
        }
      />
      {subscriptions.length === 0 ? (
        <EmptyState compact icon={icon} title={emptyTitle} body={emptyBody} />
      ) : (
        <div className="space-y-4 p-4 sm:p-5">
          {subscriptions.map((s) => (
            <section
              key={s.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white"
              aria-label={`${s.plan.name} subscription`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4 px-4 py-4 sm:px-5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-navy-900">{s.plan.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Cycle {s.cycleNumber} · since {date(s.subscribedAt, 'long')}
                  </p>
                  <div className="mt-2">
                    <StatusBadge
                      {...(CAPITAL_STATUS[s.status] ?? {
                        status: s.status.toLowerCase(),
                        label: humanise(s.status),
                      })}
                    />
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    {shares ? 'Paid towards shares' : 'Invested'}
                  </p>
                  <p className="tnum mt-0.5 text-xl font-semibold tracking-tight text-navy-900">
                    {money(s.totalContributed)}
                  </p>
                  {shares ? (
                    <p className="mt-1 text-xs text-slate-500">
                      {s.sharesAllocated.toLocaleString()} shares allocated · {money(s.allocatedAmount)} share value
                    </p>
                  ) : null}
                </div>
              </div>
              <dl className="grid gap-4 border-t border-slate-100 px-4 py-4 sm:grid-cols-3 sm:px-5">
                <KV label="Target">{s.targetAmount ? money(s.targetAmount) : 'No target'}</KV>
                <KV label="Cycle limit">{money(s.maximumAmount)}</KV>
                {shares ? (
                  <KV label="Price per share">
                    {s.plan.pricePerShare ? money(s.plan.pricePerShare) : 'Set by the plan'}
                  </KV>
                ) : (
                  <KV label="Minimum payment">{money(s.plan.minimumContribution)}</KV>
                )}
              </dl>
              <div className="border-t border-slate-100 px-4 py-3 sm:px-5">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Recent payments</p>
                {s.contributions.length === 0 ? (
                  <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-[13px] text-slate-500">
                    Nothing has been paid into this plan yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {s.contributions.slice(0, 5).map((c) => (
                      <li key={c.id} className="flex items-center gap-3 py-2.5 first:pt-1">
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-medium text-navy-900">{humanise(c.kind)}</span>
                          <span className="block text-xs text-slate-500">
                            {date(c.createdAt, 'datetime')} · {c.reference}
                          </span>
                        </span>
                        <StatusBadge
                          {...(CONTRIBUTION_STATUS[c.status] ?? {
                            status: c.status.toLowerCase(),
                            label: humanise(c.status),
                          })}
                        />
                        <span className="tnum text-[13px] font-semibold text-emerald-700">+{money(c.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </Card>
  );
}

export function MemberProfile({ member: initial }: { member: MemberDetail }) {
  const [tab, setTab] = useState<Tab>('overview');
  const communityId = useCommunityId();

  // Refetched on the client so suspending or lifting updates the header, the
  // notice and the status badge together, without a full page reload.
  const { data, refresh } = useQuery<MemberDetail>(
    () => portalApi.member(communityId, initial.id),
    [communityId, initial.id],
    { initial },
  );
  const member = data ?? initial;
  const scopeOptions = useSuspensionScopes();
  // Both names, via the shared predicate: the role catalogue renamed
  // MEMBER, and communities seeded before that still carry the old one.
  const isStaff = isOfficerRole(member.role);

  const savingsTotal = sumMoney(member.savingsAccounts.map((a) => a.balance));
  const loanOutstanding = sumMoney(
    [
      ...member.loans,
      ...member.ajo.flatMap((g) => g.loans),
    ]
      .filter((l) => l.status === 'DISBURSED' || l.status === 'REPAYING')
      .map((l) => l.outstanding),
  );
  const contributed = sumMoney(
    member.ajo.flatMap((g) => g.obligations.filter((o) => o.status === 'PAID').map((o) => o.amountPaid)),
  );
  const arrears = member.ajo.flatMap((g) =>
    g.obligations.filter((o) => o.status === 'OVERDUE' || o.status === 'DUE'),
  );
  const investmentSubscriptions = member.capital.subscriptions.filter(
    (s) => s.plan.type === 'INVESTMENT',
  );
  const shareSubscriptions = member.capital.subscriptions.filter(
    (s) => s.plan.type === 'SHARE',
  );

  return (
    <>
      <PageHeader
        breadcrumb={
          <Link href="/members" className="inline-flex items-center gap-1 hover:text-navy-900">
            <ArrowLeft className="h-3.5 w-3.5" /> Members
          </Link>
        }
        title={
          <span className="flex items-center gap-3">
            <Avatar name={member.name} size="lg" />
            <span>
              {member.name}
              <span className="ml-3 align-middle">
                <StatusBadge status={member.status.toLowerCase()} />
              </span>
              {member.suspension && (
                <span className="ml-2 align-middle">
                  <Badge tone="red" dot>
                    {member.suspension.isFull ? 'Fully suspended' : 'Partly suspended'}
                  </Badge>
                </span>
              )}
            </span>
          </span>
        }
        subtitle={`${member.title ?? humanise(member.role.replace('COMMUNITY_', ''))} · joined ${date(member.joinedAt, 'long')}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <RecordOpeningBalance member={member} onRecorded={refresh} />
            <SuspendMember
              memberId={member.id}
              memberName={member.name}
              suspension={member.suspension}
              isStaff={isStaff}
              options={scopeOptions}
              onChanged={refresh}
            />
          </div>
        }
      />

      {member.suspension && (
        <div className="mb-4">
          <SuspensionNotice suspension={member.suspension} options={scopeOptions} />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Savings" value={money(savingsTotal)} icon={<PiggyBank className="h-4 w-4" />} />
        <Stat
          label="Investments"
          value={money(member.capital.totals.investmentBalance)}
          hint={`${investmentSubscriptions.length} plan${investmentSubscriptions.length === 1 ? '' : 's'}`}
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <Stat
          label="Shares"
          value={money(member.capital.totals.shareCapital)}
          hint={
            member.capital.totals.sharesAllocated > 0
              ? `${member.capital.totals.sharesAllocated.toLocaleString()} shares`
              : `${shareSubscriptions.length} plan${shareSubscriptions.length === 1 ? '' : 's'}`
          }
          icon={<Coins className="h-4 w-4" />}
        />
        <Stat
          label="Contributed"
          value={money(contributed)}
          hint={`${member.ajo.length} Ajo group${member.ajo.length === 1 ? '' : 's'}`}
          icon={<RefreshCw className="h-4 w-4" />}
        />
        <Stat
          label="Loan balance"
          value={money(loanOutstanding)}
          icon={<HandCoins className="h-4 w-4" />}
          tone={loanOutstanding === '0.0000' ? 'default' : 'warning'}
        />
        <Stat
          label="Unpaid fines"
          value={member.fines.filter((f) => f.status === 'UNPAID').length}
          hint={money(sumMoney(member.fines.filter((f) => f.status === 'UNPAID').map((f) => f.amount)))}
          icon={<Scale className="h-4 w-4" />}
          tone={member.fines.some((f) => f.status === 'UNPAID') ? 'warning' : 'default'}
        />
      </div>

      <Tabs
        className="mt-6"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'overview', label: 'Overview' },
          { value: 'savings', label: 'Savings', count: member.savingsAccounts.length },
          { value: 'investments', label: 'Investments', count: investmentSubscriptions.length },
          { value: 'shares', label: 'Shares', count: shareSubscriptions.length },
          { value: 'ajo', label: 'Ajo', count: member.ajo.length },
          {
            value: 'loans',
            label: 'Loans',
            count: member.loans.length + member.ajo.reduce((n, g) => n + g.loans.length, 0),
          },
          { value: 'conduct', label: 'Conduct' },
        ]}
      />

      <div className="mt-4 space-y-6">
        {tab === 'overview' && (
          <>
            <Card>
              <CardHeader title="Contact & identity" />
              <dl className="grid gap-4 px-5 py-4 sm:grid-cols-3">
                <KV label="Phone">{member.phone}</KV>
                <KV label="Email">{member.email}</KV>
                <KV label="KYC">
                  <StatusBadge status={member.kyc.toLowerCase()} />
                </KV>
                <KV label="Address">{member.address ?? '—'}</KV>
                <KV label="City">{member.city ?? '—'}</KV>
                <KV label="State">{member.state ?? '—'}</KV>
              </dl>
            </Card>

            {arrears.length > 0 && (
              <Card>
                <CardHeader
                  title="Outstanding contributions"
                  subtitle="Rounds this member still owes"
                />
                <ul className="divide-y divide-slate-100">
                  {arrears.map((o) => (
                    <li key={o.id} className="flex items-center gap-3 px-5 py-3">
                      <span className="min-w-0 flex-1 text-sm text-navy-800">
                        Round {o.periodNumber} · due {date(o.dueDate)}
                      </span>
                      <StatusBadge status={o.status.toLowerCase()} />
                      <span className="tnum text-sm font-medium text-navy-900">
                        {money(o.amountDue)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </>
        )}

        {tab === 'savings' && (
          <Card>
            <CardHeader
              title="Savings accounts"
              subtitle={
                member.savingsAccounts.length === 0
                  ? 'This member has no savings account yet'
                  : `${member.savingsAccounts.length} account${member.savingsAccounts.length === 1 ? '' : 's'} held with the community`
              }
              action={
                member.savingsAccounts.length > 0 ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv(
                          `${member.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-savings.csv`,
                          member.savingsAccounts.flatMap((account) =>
                            account.recent.map((entry) => ({
                              Account: account.accountNumber,
                              Product: account.product,
                              Date: date(entry.at, 'datetime'),
                              Type: humanise(entry.type),
                              Amount: money(entry.amount),
                              'Balance after': money(entry.balanceAfter),
                            })),
                          ),
                        )
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-navy-800 transition hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" /> Export CSV
                    </button>
                    <div className="rounded-lg bg-brand-50 px-3 py-1.5 text-right">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-brand-700">
                        Total saved
                      </p>
                      <p className="tnum text-sm font-semibold text-navy-900">{money(savingsTotal)}</p>
                    </div>
                  </div>
                ) : null
              }
            />
            {member.savingsAccounts.length === 0 ? (
              <EmptyState
                compact
                icon={<PiggyBank className="h-5 w-5" />}
                title="No savings account"
                body="Open one from the Savings screen."
              />
            ) : (
              <div className="space-y-4 p-4 sm:p-5">
                {member.savingsAccounts.map((a) => (
                  <section
                    key={a.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                    aria-label={`${a.product} savings account`}
                  >
                    <div className="bg-gradient-to-br from-navy-900 to-navy-800 px-4 py-4 sm:px-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-gold-400 ring-1 ring-inset ring-white/10">
                            <PiggyBank className="h-5 w-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white">{a.product}</p>
                            <p className="mt-0.5 text-xs text-slate-300">{a.accountNumber}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3 sm:gap-5">
                          <Badge tone={savingsStatusTone(a.status)} dot>
                            {humanise(a.status)}
                          </Badge>
                          <div className="text-right">
                            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-300">
                              Available balance
                            </p>
                            <p className="tnum mt-0.5 text-xl font-semibold tracking-tight text-white">
                              {money(a.balance)}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="px-4 py-3 sm:px-5">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Recent activity
                        </p>
                        {a.recent.length > 0 && (
                          <p className="text-xs text-slate-400">Latest {Math.min(a.recent.length, 5)} entries</p>
                        )}
                      </div>
                      {a.recent.length === 0 ? (
                        <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-[13px] text-slate-500">
                          No entries have been recorded for this account yet.
                        </p>
                      ) : (
                        <ul className="divide-y divide-slate-100">
                          {a.recent.slice(0, 5).map((t) => {
                            const debit = isSavingsDebit(t.type);
                            return (
                              <li key={t.id} className="flex items-center gap-3 py-3 first:pt-1">
                                <span
                                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                                    debit
                                      ? 'bg-red-50 text-red-600'
                                      : 'bg-emerald-50 text-emerald-600'
                                  }`}
                                >
                                  {debit ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[13px] font-medium text-navy-900">
                                    {humanise(t.type)}
                                  </span>
                                  <span className="block text-xs text-slate-500">{date(t.at, 'datetime')}</span>
                                </span>
                                <span className="text-right">
                                  <span
                                    className={`tnum block text-[13px] font-semibold ${
                                      debit ? 'text-red-700' : 'text-emerald-700'
                                    }`}
                                  >
                                    {debit ? '−' : '+'}{money(t.amount)}
                                  </span>
                                  <span className="tnum block text-xs text-slate-500">
                                    Balance {money(t.balanceAfter)}
                                  </span>
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </Card>
        )}

        {tab === 'investments' && (
          <CapitalSubscriptionsCard
            title="Investments"
            subtitle={
              investmentSubscriptions.length === 0
                ? 'This member has no investment plan yet'
                : `${investmentSubscriptions.length} plan${investmentSubscriptions.length === 1 ? '' : 's'} held with the community`
            }
            totalLabel="Total invested"
            total={member.capital.totals.investmentBalance}
            emptyTitle="No investments"
            emptyBody="This member has not joined an investment plan. Plans they start will appear here."
            icon={<TrendingUp className="h-5 w-5" />}
            subscriptions={investmentSubscriptions}
          />
        )}

        {tab === 'shares' && (
          <CapitalSubscriptionsCard
            title="Shares"
            subtitle={
              shareSubscriptions.length === 0
                ? 'This member has no shares yet'
                : `${shareSubscriptions.length} plan${shareSubscriptions.length === 1 ? '' : 's'} · ${member.capital.totals.sharesAllocated.toLocaleString()} shares`
            }
            totalLabel="Share capital"
            total={member.capital.totals.shareCapital}
            emptyTitle="No shares"
            emptyBody="This member has not bought shares in the community yet."
            icon={<Coins className="h-5 w-5" />}
            subscriptions={shareSubscriptions}
            shares
          />
        )}

        {tab === 'ajo' &&
          (member.ajo.length === 0 ? (
            <Card>
              <EmptyState
                compact
                icon={<RefreshCw className="h-5 w-5" />}
                title="Not in any Ajo group"
                body="This member has not joined a rotating savings group."
              />
            </Card>
          ) : (
            member.ajo.map((g) => (
              <Card key={g.membershipId}>
                <CardHeader
                  title={g.group.name}
                  subtitle={`${money(g.group.contributionAmount, g.group.currencyCode)} per round`}
                  action={
                    g.positions[0] ? (
                      <Badge tone="navy">Position #{g.positions[0].position}</Badge>
                    ) : null
                  }
                />
                <ul className="divide-y divide-slate-100">
                  {g.obligations.slice(0, 12).map((o) => (
                    <li key={o.id} className="flex items-center gap-3 px-5 py-2.5">
                      <span className="w-20 text-[13px] text-slate-500">Round {o.periodNumber}</span>
                      <span className="flex-1 text-[13px] text-slate-500">{date(o.dueDate)}</span>
                      <StatusBadge status={o.status.toLowerCase()} />
                      <span className="tnum w-28 text-right text-[13px] text-navy-900">
                        {money(o.amountPaid)} / {money(o.amountDue)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))
          ))}

        {tab === 'loans' && (
          <Card>
            <CardHeader title="Loans" />
            {member.loans.length === 0 && member.ajo.every((g) => g.loans.length === 0) ? (
              <EmptyState
                compact
                icon={<HandCoins className="h-5 w-5" />}
                title="No loans"
                body="This member has never borrowed from the community."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {[
                  ...member.loans.map((loan) => ({ loan, groupName: 'Community loan' })),
                  ...member.ajo.flatMap((g) => g.loans.map((loan) => ({ loan, groupName: g.group.name }))),
                ].map(({ loan: l, groupName }) => (
                    <li key={l.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-navy-900">{l.reference}</span>
                        <span className="block text-xs text-slate-500">
                          {groupName}
                          {l.dueDate ? ` · due ${date(l.dueDate)}` : ''}
                        </span>
                      </span>
                      <StatusBadge status={l.status.toLowerCase()} />
                      <span className="tnum text-sm text-navy-900">
                        {money(l.outstanding)} of {money(l.principal)}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </Card>
        )}

        {tab === 'conduct' && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Fines" />
              {member.fines.length === 0 ? (
                <EmptyState compact title="No fines" body="Nothing has been issued against this member." />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {member.fines.map((f) => (
                    <li key={f.id} className="flex items-center gap-3 px-5 py-3">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] text-navy-800">{f.reason}</span>
                        <span className="block text-xs text-slate-400">{date(f.issuedAt)}</span>
                      </span>
                      <StatusBadge status={f.status.toLowerCase()} />
                      <span className="tnum text-sm">{money(f.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader title="Meeting attendance" />
              {member.attendance.length === 0 ? (
                <EmptyState
                  compact
                  icon={<CalendarCheck className="h-5 w-5" />}
                  title="No attendance recorded"
                  body="Attendance appears once a meeting is marked held."
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {member.attendance.map((a) => (
                    <li key={a.meetingId} className="flex items-center gap-3 px-5 py-2.5">
                      <span className="min-w-0 flex-1 text-[13px] text-navy-800">{a.title}</span>
                      <span className="text-xs text-slate-400">{date(a.date)}</span>
                      <Badge
                        tone={
                          a.state === 'PRESENT' ? 'green' : a.state === 'APOLOGY' ? 'amber' : 'slate'
                        }
                      >
                        {humanise(a.state)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        )}
      </div>
    </>
  );
}
