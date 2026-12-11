'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, BookOpen, CheckCircle2, Info, Users } from 'lucide-react';
import {
  AmountInput,
  Button,
  Callout,
  Card,
  Checkbox,
  Field,
  Input,
  PageHeader,
  Segmented,
  Select,
  Textarea,
} from '@/components/ui';
import {
  AccountSelector,
  SYSTEM_COA_CHOICE,
  isCoaChoiceComplete,
} from '@/components/accounting/account-selector';
import { useCommunityId } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { useMutation } from '@/hooks/use-query';
import { clearPersistedState, usePersistedState } from '@/hooks/use-persisted-state';
import { money } from '@/lib/format';
import { portalApi } from '@/services/portal';
import type { CapitalPlan, CapitalPlanStatus, CapitalPlanType, CoaChoice, MemberRow } from '@/types';

const DRAFT = 'vista:draft:capital-plan:';

type FormProps = {
  plan?: CapitalPlan;
  members: MemberRow[];
};

const amount = (value: string | number | null | undefined) =>
  value === null || value === undefined ? '' : String(value);

const accountChoice = (code: string | null | undefined): CoaChoice =>
  code ? { mode: 'EXISTING', accountCode: code } : SYSTEM_COA_CHOICE;

export function CapitalPlanForm({ plan, members }: FormProps) {
  const editing = Boolean(plan);
  const termsLocked = Boolean(plan?._count?.subscriptions);
  const communityId = useCommunityId();
  const router = useRouter();
  const { toast } = useToast();
  // Drafts are only kept for a brand-new plan; editing an existing one starts
  // from what is on the server every time.
  const keep = !editing;
  const draft = (field: string, value: string) => `${DRAFT}${field}:${value}`;

const [type, setType] = usePersistedState<CapitalPlanType>(draft('type', ''), plan?.type ?? 'INVESTMENT', keep);
const [status, setStatus] = usePersistedState<CapitalPlanStatus>(draft('status', ''), plan?.status ?? 'DRAFT', keep);
const [name, setName] = usePersistedState(draft('name', ''), plan?.name ?? '', keep);
  const [description, setDescription] = usePersistedState(draft('description', ''), plan?.description ?? '', keep);
  const [purpose, setPurpose] = usePersistedState(draft('purpose', ''), plan?.purpose ?? '', keep);
  const [minimum, setMinimum] = usePersistedState(draft('minimum', ''), amount(plan?.minimumSubscription), keep);
  const [maximum, setMaximum] = usePersistedState(draft('maximum', ''), amount(plan?.maximumPerSubscription), keep);
  const [minimumPayment, setMinimumPayment] = usePersistedState(draft('minimumPayment', ''), amount(plan?.minimumContribution), keep);
  const [maximumPayment, setMaximumPayment] = usePersistedState(draft('maximumPayment', ''), amount(plan?.maximumContribution), keep);
  const [target, setTarget] = usePersistedState(draft('target', ''), amount(plan?.targetAmount), keep);
  const [maximumHolding, setMaximumHolding] = usePersistedState(draft('maximumHolding', ''), amount(plan?.maximumCumulativeHolding), keep);
  const [maximumCycle, setMaximumCycle] = usePersistedState(draft('maximumCycle', ''), amount(plan?.maximumPerCycle), keep);
  const [pricePerShare, setPricePerShare] = usePersistedState(draft('pricePerShare', ''), amount(plan?.pricePerShare), keep);
  const [minimumShares, setMinimumShares] = usePersistedState(draft('minimumShares', ''), amount(plan?.minimumShares), keep);
  const [maximumShares, setMaximumShares] = usePersistedState(draft('maximumShares', ''), amount(plan?.maximumSharesPerMember), keep);
  const [totalShares, setTotalShares] = usePersistedState(draft('totalShares', ''), amount(plan?.totalSharesAvailable), keep);
  const [startsAt, setStartsAt] = usePersistedState(
    draft('startsAt', ''),
    plan?.startsAt?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
    keep,
  );
  const [closesAt, setClosesAt] = usePersistedState(draft('closesAt', ''), plan?.closesAt?.slice(0, 10) ?? '', keep);
  const [frequency, setFrequency] = usePersistedState(draft('frequency', ''), plan?.frequency ?? 'FLEXIBLE', keep);
  const [cycleLabel, setCycleLabel] = usePersistedState(draft('cycleLabel', ''), plan?.cycleLabel ?? '', keep);
  const [allowMultiple, setAllowMultiple] = usePersistedState(draft('allowMultiple', ''), plan?.allowMultipleSubscriptions ?? true, keep);
  const [allowRecurring, setAllowRecurring] = usePersistedState(draft('allowRecurring', ''), plan?.allowRecurringContributions ?? true, keep);
  const [allowAfterTarget, setAllowAfterTarget] = usePersistedState(
    draft('allowAfterTarget', ''),
    plan?.allowContributionsAfterTarget ?? false,
    keep,
  );
  const [allowPartialShares, setAllowPartialShares] = usePersistedState(
    draft('allowPartialShares', ''),
    plan?.allowPartialSharePayments ?? false,
    keep,
  );
  const [eligibilityMode, setEligibilityMode] = usePersistedState(
    draft('eligibilityMode', ''),
    plan?.eligibilityMode ?? 'ALL_MEMBERS',
    keep,
  );
  const [eligibleMemberIds, setEligibleMemberIds] = usePersistedState<string[]>(
    draft('eligibleMemberIds', ''),
    plan?.eligibleMembers?.map((row) => row.memberId) ?? [],
    keep,
  );
  const [returnsDescription, setReturnsDescription] = usePersistedState(
    draft('returnsDescription', ''),
    plan?.returnsDescription ?? '',
    keep,
  );
  const [ledgerAccount, setLedgerAccount] = usePersistedState<CoaChoice>(
    draft('ledgerAccount', ''),
    accountChoice(plan?.balanceAccountCode),
    keep,
  );
  const [issuedShareAccount, setIssuedShareAccount] = usePersistedState<CoaChoice>(
    draft('issuedShareAccount', ''),
    accountChoice(plan?.issuedShareAccountCode),
    keep,
  );

  const blockers: Array<{ field: string; message: string }> = [];
  if (name.trim().length < 3) {
    blockers.push({ field: 'plan-name', message: 'Enter a plan name of at least 3 characters.' });
  }
  if (!termsLocked) {
    if (!(Number(minimum) > 0)) {
      blockers.push({ field: 'minimum', message: 'Enter a smallest total commitment greater than zero.' });
    }
    if (!maximum) {
      blockers.push({ field: 'maximum', message: 'Enter the maximum for one subscription cycle.' });
    } else if (!(Number(maximum) >= Number(minimum))) {
      blockers.push({
        field: 'maximum',
        message: 'The maximum for one subscription cycle cannot be less than the smallest total commitment.',
      });
    }
    if (!(Number(minimumPayment) > 0)) {
      blockers.push({ field: 'minimum-payment', message: 'Enter a smallest amount per payment greater than zero.' });
    }
    if (maximumPayment && !(Number(maximumPayment) >= Number(minimumPayment))) {
      blockers.push({
        field: 'maximum-payment',
        message: 'The largest amount per payment cannot be less than the smallest amount per payment.',
      });
    }
    if (type === 'SHARE' && !(Number(pricePerShare) > 0)) {
      blockers.push({ field: 'share-price', message: 'Enter a price for one share greater than zero.' });
    }
    if (!isCoaChoiceComplete(ledgerAccount)) {
      blockers.push({
        field: 'capital-balance-coa',
        message: 'Name the new account this plan posts to, or keep the recommended account.',
      });
    }
    if (type === 'SHARE' && !isCoaChoiceComplete(issuedShareAccount)) {
      blockers.push({
        field: 'issued-share-coa',
        message: 'Name the new account for issued shares, or keep the recommended account.',
      });
    }
  }
  if (eligibilityMode !== 'ALL_MEMBERS' && eligibleMemberIds.length === 0) {
    blockers.push({
      field: 'eligibility',
      message: 'Select at least one eligible member, or allow all active members to join.',
    });
  }
  const valid = blockers.length === 0;
  const blocker = blockers[0];

  const goToField = (field: string) => {
    const section = document.getElementById(`${field}-new-name`) ?? document.getElementById(field);
    if (!section) return;
    section.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const control = section.matches('input, select, textarea, button')
      ? section
      : section.querySelector<HTMLElement>('input, select, textarea, button');
    control?.focus({ preventScroll: true });
  };

  const example = useMemo(() => {
    if (!minimum || !maximum || !minimumPayment) return null;
    return `A member can start a subscription between ${money(minimum)} and ${money(maximum)}, then build it gradually with payments from ${money(minimumPayment)}${maximumPayment ? ` up to ${money(maximumPayment)}` : ''}.`;
  }, [maximum, maximumPayment, minimum, minimumPayment]);

const payload = () => {
const common = {
name: name.trim(),
description: description.trim() || undefined,
purpose: purpose.trim() || undefined,
startsAt,
closesAt: closesAt || undefined,
frequency,
cycleLabel: cycleLabel.trim() || undefined,
allowMultipleSubscriptions: allowMultiple,
allowRecurringContributions: allowRecurring,
allowContributionsAfterTarget: allowAfterTarget,
eligibilityMode,
eligibleMemberIds: eligibilityMode === 'SELECTED_MEMBERS' ? eligibleMemberIds : [],
returnsDescription: returnsDescription.trim() || undefined,
};
if (termsLocked) return common;
const financialTerms: Record<string, unknown> = {
minimumSubscription: minimum,
      maximumPerSubscription: maximum,
      minimumContribution: minimumPayment,
      maximumContribution: maximumPayment || undefined,
      targetAmount: target || undefined,
      maximumCumulativeHolding: maximumHolding || undefined,
      maximumPerCycle: maximumCycle || undefined,
      pricePerShare: type === 'SHARE' ? pricePerShare : undefined,
      minimumShares: type === 'SHARE' && minimumShares ? Number(minimumShares) : undefined,
      maximumSharesPerMember:
        type === 'SHARE' && maximumShares ? Number(maximumShares) : undefined,
totalSharesAvailable: type === 'SHARE' && totalShares ? Number(totalShares) : undefined,
allowPartialSharePayments: type === 'SHARE' ? allowPartialShares : false,
allocationRequiresApproval: true,
status,
type,
};
if (plan) {
const changed = (key: keyof typeof financialTerms, original: unknown) =>
original !== undefined && JSON.stringify(financialTerms[key]) !== JSON.stringify(original);
if (changed('minimumSubscription', plan.minimumSubscription)) financialTerms.minimumSubscription = minimum;
else delete financialTerms.minimumSubscription;
if (changed('maximumPerSubscription', plan.maximumPerSubscription)) financialTerms.maximumPerSubscription = maximum;
else delete financialTerms.maximumPerSubscription;
if (changed('minimumContribution', plan.minimumContribution)) financialTerms.minimumContribution = minimumPayment;
else delete financialTerms.minimumContribution;
if (changed('maximumContribution', plan.maximumContribution)) financialTerms.maximumContribution = maximumPayment || undefined;
else delete financialTerms.maximumContribution;
if (changed('targetAmount', plan.targetAmount)) financialTerms.targetAmount = target || undefined;
else delete financialTerms.targetAmount;
if (changed('maximumCumulativeHolding', plan.maximumCumulativeHolding)) financialTerms.maximumCumulativeHolding = maximumHolding || undefined;
else delete financialTerms.maximumCumulativeHolding;
if (changed('maximumPerCycle', plan.maximumPerCycle)) financialTerms.maximumPerCycle = maximumCycle || undefined;
else delete financialTerms.maximumPerCycle;
if (changed('pricePerShare', plan.pricePerShare)) financialTerms.pricePerShare = type === 'SHARE' ? pricePerShare : undefined;
else delete financialTerms.pricePerShare;
if (changed('minimumShares', plan.minimumShares)) financialTerms.minimumShares = Number(minimumShares);
else delete financialTerms.minimumShares;
if (changed('maximumSharesPerMember', plan.maximumSharesPerMember)) financialTerms.maximumSharesPerMember = Number(maximumShares);
else delete financialTerms.maximumSharesPerMember;
if (changed('totalSharesAvailable', plan.totalSharesAvailable)) financialTerms.totalSharesAvailable = Number(totalShares);
else delete financialTerms.totalSharesAvailable;
if (plan.allowPartialSharePayments !== allowPartialShares) financialTerms.allowPartialSharePayments = allowPartialShares;
else delete financialTerms.allowPartialSharePayments;
if (plan.type !== type) financialTerms.type = type;
else delete financialTerms.type;
if (plan.status === status) delete financialTerms.status;
}
const accountChanged = (current: string | null | undefined, choice: CoaChoice) =>
current ? current !== choice.accountCode : choice.mode !== 'SYSTEM';
financialTerms.ledgerAccount = accountChanged(plan?.balanceAccountCode, ledgerAccount) ? ledgerAccount : undefined;
financialTerms.issuedShareLedgerAccount =
type === 'SHARE' && accountChanged(plan?.issuedShareAccountCode, issuedShareAccount)
? issuedShareAccount
: undefined;
return { ...common, ...financialTerms };
};

  const save = useMutation(
    () =>
      plan
        ? portalApi.updateCapitalPlan(communityId, plan.id, payload())
        : portalApi.createCapitalPlan(communityId, payload()),
    {
      onSuccess: () => {
        if (!editing) clearPersistedState(DRAFT);
        toast(editing ? 'Capital plan updated' : 'Plan created as a draft', 'success');
        router.push('/assets/capital-plans');
        router.refresh();
      },
      onError: (message) =>
        toast(editing ? 'Could not update plan' : 'Could not create plan', 'error', message),
    },
  );

  return (
    <>
      <PageHeader
        title={editing ? `Edit ${plan!.name}` : 'Create a capital plan'}
        subtitle="Set clear member limits, payment rules and accounting once, then publish when ready."
        breadcrumb={<Link href="/assets/capital-plans">Shares & investments</Link>}
      />

      <div className="mx-auto max-w-5xl space-y-5">
        {termsLocked && (
          <Callout tone="info" title="Member agreements already exist">
            You can update the name, description, availability and participation rules. Financial
            limits, share pricing and accounting are locked because changing them would rewrite
            existing subscriptions. Create a new plan when the financial terms need to change.
          </Callout>
        )}

        <Card className="p-5 sm:p-7">
          <SectionHeading number="1" title="What members are joining" subtitle="Give the plan a clear name and explain what it is for." />
          <div className="mt-5 space-y-4">
            <Field label="Plan type" hint="Shares become cooperative ownership units. Investments remain member investment balances.">
              <Segmented
                value={type}
                onChange={(value) => setType(value as CapitalPlanType)}
                label="Plan type"
                options={[
                  { value: 'INVESTMENT', label: 'Investment', disabled: termsLocked },
                  { value: 'SHARE', label: 'Shares', disabled: termsLocked },
                ]}
              />
            </Field>
            <Field label="Plan name" htmlFor="plan-name" required>
              <Input id="plan-name" value={name} onChange={(event) => setName(event.target.value)} placeholder={type === 'SHARE' ? 'Ordinary shares' : 'Cooperative investment plan'} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Description members will see" htmlFor="description" optional>
                <Textarea id="description" value={description} onChange={(event) => setDescription(event.target.value)} rows={3} placeholder="A short, plain-language summary" />
              </Field>
<Field label="Purpose" htmlFor="purpose" optional>
<Textarea id="purpose" value={purpose} onChange={(event) => setPurpose(event.target.value)} rows={3} placeholder="What the cooperative will use this capital for" />
</Field>
<Field label="Plan status" htmlFor="plan-status" hint="Drafts are not visible to members. Publish when the plan is ready.">
<Select id="plan-status" value={status} onChange={(event) => setStatus(event.target.value as CapitalPlanStatus)}>
<option value="DRAFT">Draft — still preparing</option>
<option value="ACTIVE">Active — open to members</option>
<option value="PAUSED">Paused — temporarily closed</option>
<option value="CLOSED">Closed — no new subscriptions</option>
</Select>
</Field>
</div>
          </div>
        </Card>

        <Card className="p-5 sm:p-7">
          <SectionHeading number="2" title="How much a member can build" subtitle="A subscription is the full plan cycle; a payment is one contribution toward it." />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Smallest total commitment" htmlFor="minimum" required hint="The minimum total amount a member signs up to build toward. They do not pay it all at once.">
              <AmountInput id="minimum" value={minimum} onChange={setMinimum} disabled={termsLocked} />
            </Field>
            <Field label="Maximum for one subscription cycle" htmlFor="maximum" required hint="The most this member can accumulate before this subscription is complete.">
              <AmountInput id="maximum" value={maximum} onChange={setMaximum} disabled={termsLocked} />
            </Field>
            <Field label="Smallest amount per payment" htmlFor="minimum-payment" required hint="The lowest single contribution the app will accept.">
              <AmountInput id="minimum-payment" value={minimumPayment} onChange={setMinimumPayment} disabled={termsLocked} />
            </Field>
            <Field label="Largest amount per payment" htmlFor="maximum-payment" optional hint="Leave blank if a payment can be any amount up to the subscription balance.">
              <AmountInput id="maximum-payment" value={maximumPayment} onChange={setMaximumPayment} disabled={termsLocked} />
            </Field>
            <Field label="Progress target" htmlFor="target" optional hint="The milestone shown in progress. It cannot exceed the cycle maximum.">
              <AmountInput id="target" value={target} onChange={setTarget} disabled={termsLocked} />
            </Field>
            <Field label="Lifetime holding limit per member" htmlFor="holding-limit" optional hint="Across every subscription to this plan. Leave blank for no lifetime cap.">
              <AmountInput id="holding-limit" value={maximumHolding} onChange={setMaximumHolding} disabled={termsLocked} />
            </Field>
            <Field label="Limit for this cooperative round" htmlFor="cycle-limit" optional hint="Across subscriptions within this plan round. Leave blank if only the per-subscription limit applies.">
              <AmountInput id="cycle-limit" value={maximumCycle} onChange={setMaximumCycle} disabled={termsLocked} />
            </Field>
          </div>
          {example && <div className="mt-5 flex gap-3 rounded-xl bg-brand-50 p-4 text-sm text-brand-900"><Info className="mt-0.5 h-4 w-4 shrink-0" /><p>{example}</p></div>}
        </Card>

        {type === 'SHARE' && (
          <Card className="p-5 sm:p-7">
            <SectionHeading number="3" title="Share unit rules" subtitle="Money received and shares officially issued stay distinct." />
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Price of one share" htmlFor="share-price" required><AmountInput id="share-price" value={pricePerShare} onChange={setPricePerShare} disabled={termsLocked} /></Field>
              <Field label="Minimum shares per member" htmlFor="minimum-shares" optional><Input id="minimum-shares" type="number" min="1" value={minimumShares} disabled={termsLocked} onChange={(event) => setMinimumShares(event.target.value)} /></Field>
              <Field label="Maximum shares per member" htmlFor="maximum-shares" optional><Input id="maximum-shares" type="number" min="1" value={maximumShares} disabled={termsLocked} onChange={(event) => setMaximumShares(event.target.value)} /></Field>
              <Field label="Total shares available" htmlFor="total-shares" optional><Input id="total-shares" type="number" min="1" value={totalShares} disabled={termsLocked} onChange={(event) => setTotalShares(event.target.value)} /></Field>
            </div>
            <div className="mt-4">
              {termsLocked ? (
                <p className="text-sm text-slate-600">Partial share payments are {allowPartialShares ? 'allowed' : 'not allowed'} for this plan.</p>
              ) : (
                <Checkbox checked={allowPartialShares} onChange={setAllowPartialShares} label="Allow payments toward a partial share" description="The money is held as awaiting allocation. A complete share is only issued when enough has been paid." />
              )}
            </div>
          </Card>
        )}

        <Card className="p-5 sm:p-7">
          <SectionHeading number={type === 'SHARE' ? '4' : '3'} title="Availability and participation" subtitle="Choose when the plan is open and how members can use it." />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Opens on" htmlFor="starts-at" required><Input id="starts-at" type="date" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} /></Field>
            <Field label="Closes on" htmlFor="closes-at" optional><Input id="closes-at" type="date" value={closesAt} onChange={(event) => setClosesAt(event.target.value)} /></Field>
            <Field label="Suggested payment rhythm" htmlFor="frequency"><Select id="frequency" value={frequency} onChange={(event) => setFrequency(event.target.value as typeof frequency)}><option value="FLEXIBLE">Flexible — member chooses</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option><option value="QUARTERLY">Quarterly</option><option value="ANNUALLY">Annually</option></Select></Field>
            <Field label="Round or cycle name" htmlFor="cycle-label" optional hint="For example: 2027 round"><Input id="cycle-label" value={cycleLabel} onChange={(event) => setCycleLabel(event.target.value)} /></Field>
            <Field label="Who can join" htmlFor="eligibility"><Select id="eligibility" value={eligibilityMode} onChange={(event) => setEligibilityMode(event.target.value as typeof eligibilityMode)}><option value="ALL_MEMBERS">All active members</option><option value="SELECTED_MEMBERS">Only selected members</option></Select></Field>
            <Field label="Approved return or benefit" htmlFor="returns" optional hint="Describe only a return formally approved under the cooperative's rules."><Input id="returns" value={returnsDescription} onChange={(event) => setReturnsDescription(event.target.value)} /></Field>
          </div>
          {eligibilityMode === 'SELECTED_MEMBERS' && (
            <div className="mt-5 rounded-xl border border-slate-200 p-4">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-navy-900"><Users className="h-4 w-4" /> Eligible members</p>
              <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
                {members.map((member) => (
                  <Checkbox key={member.id} checked={eligibleMemberIds.includes(member.id)} onChange={(checked) => setEligibleMemberIds((current) => checked ? [...current, member.id] : current.filter((id) => id !== member.id))} label={member.name || member.email || member.memberCode} />
                ))}
              </div>
            </div>
          )}
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Checkbox checked={allowRecurring} onChange={setAllowRecurring} label="Allow gradual, repeated payments" description="Members can make more than one payment into the same subscription." />
            <Checkbox checked={allowMultiple} onChange={setAllowMultiple} label="Allow another subscription after completion" description="A completed cycle does not permanently block the member from joining again." />
            <Checkbox checked={allowAfterTarget} onChange={setAllowAfterTarget} label="Allow payments after the progress target" description="Payments can continue until the subscription maximum is reached." />
          </div>
        </Card>

        <Card className="p-5 sm:p-7">
          <SectionHeading number={type === 'SHARE' ? '5' : '4'} title="Where this appears in the chart of accounts" subtitle="The recommended accounts are already selected. Change them only when your cooperative reports this plan separately." icon={<BookOpen className="h-4 w-4" />} />
          <div className="mt-5 space-y-4">
            {termsLocked ? (
              <Callout tone="info" title="Accounting is locked for this plan">Existing entries remain tied to the accounts selected when members subscribed.</Callout>
            ) : (
              <>
                <div id="capital-balance-coa">
                  <AccountSelector selection={type === 'SHARE' ? 'SHARE_SUBSCRIPTIONS' : 'CAPITAL_INVESTMENT'} value={ledgerAccount} onChange={setLedgerAccount} idPrefix="capital-balance-coa" />
                </div>
                {type === 'SHARE' && (
                  <div id="issued-share-coa">
                    <AccountSelector selection="SHARE_CAPITAL" value={issuedShareAccount} onChange={setIssuedShareAccount} idPrefix="issued-share-coa" />
                  </div>
                )}
              </>
            )}
          </div>
        </Card>

        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur">
          {blocker ? (
            <div role="status" className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
              <span>
                <span className="font-semibold">Before this can be saved:</span> {blocker.message}
                {blockers.length > 1 ? ` ${blockers.length - 1} more to complete.` : ''}
              </span>
              <button type="button" onClick={() => goToField(blocker.field)} className="focus-ring rounded font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-950">
                Go to field
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm text-slate-600"><CheckCircle2 className="h-4 w-4 text-brand-600" />{editing ? 'Changes are written to the audit trail.' : 'New plans are saved as drafts for review.'}</div>
          )}
          <div className="flex gap-2"><Button variant="secondary" onClick={() => router.push('/assets/capital-plans')}>Cancel</Button><Button disabled={!valid} loading={save.pending} onClick={() => save.run()}>{editing ? 'Save changes' : 'Create draft plan'}</Button></div>
        </div>
      </div>
    </>
  );
}

function SectionHeading({ number, title, subtitle, icon }: { number: string; title: string; subtitle: string; icon?: React.ReactNode }) {
  return <div className="flex items-start gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{number}</span><div><h2 className="flex items-center gap-2 text-base font-semibold text-navy-900">{icon}{title}</h2><p className="mt-1 text-sm text-slate-600">{subtitle}</p></div></div>;
}
