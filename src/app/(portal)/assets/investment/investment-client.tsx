'use client';

import { useState } from 'react';
import { Plus, TrendingUp } from 'lucide-react';
import {
 Badge,
 Button,
 Callout,
 Card,
 CardHeader,
 DataTable,
 EmptyState,
 Field,
 Input,
 Modal,
 PageHeader,
 Stat,
} from '@/components/ui';
import { useCommunityId } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { useMutation, useQuery } from '@/hooks/use-query';
import { portalApi } from '@/services/portal';
import { date, money } from '@/lib/format';
import type { Investment, InvestmentsOverview } from '@/types';
import { ExportMenu } from '@/components/export-menu';

/**
 * Community investments — the cooperative's own money placed in a deposit or
 * scheme. The principal is an asset (1200), not a member liability, and only
 * the return is income. Both events post a journal from this screen.
 */
export function InvestmentClient({ initial }: { initial: InvestmentsOverview }) {
 const communityId = useCommunityId();
 const { toast } = useToast();
 const { data, refresh } = useQuery<InvestmentsOverview>(
 () => portalApi.investments(communityId),
 [communityId],
 { initial },
 );
 const overview = data ?? initial;

 const [placeOpen, setPlaceOpen] = useState(false);
 const [returnTarget, setReturnTarget] = useState<Investment | null>(null);

 const [name, setName] = useState('');
 const [institution, setInstitution] = useState('');
 const [instrument, setInstrument] = useState('Fixed deposit');
 const [principal, setPrincipal] = useState('');
 const [placedAt, setPlacedAt] = useState(new Date().toISOString().slice(0, 10));
 const [maturityAt, setMaturityAt] = useState('');

 const [returnedPrincipal, setReturnedPrincipal] = useState('0');
 const [returns, setReturns] = useState('');
 const [returnedAt, setReturnedAt] = useState(new Date().toISOString().slice(0, 10));

 const resetPlace = () => {
 setName('');
 setInstitution('');
 setInstrument('Fixed deposit');
 setPrincipal('');
 setPlacedAt(new Date().toISOString().slice(0, 10));
 setMaturityAt('');
 };

 const resetReturn = () => {
 setReturnedPrincipal('0');
 setReturns('');
 setReturnedAt(new Date().toISOString().slice(0, 10));
 setReturnTarget(null);
 };

 const place = useMutation(
 () =>
 portalApi.createInvestment(communityId, {
 name: name.trim(),
 institution: institution.trim(),
 instrumentType: instrument.trim(),
 principal,
 placedAt,
 maturityAt: maturityAt || undefined,
 }),
 {
 onSuccess: async () => {
 toast('Investment recorded', 'success');
 setPlaceOpen(false);
 resetPlace();
 await refresh();
 },
 onError: (message) => toast('Could not record the investment', 'error', message),
 },
 );

 const recordReturn = useMutation(
 () =>
 portalApi.recordInvestmentReturn(communityId, returnTarget!.id, {
 principal: returnedPrincipal || '0',
 returns: returns || '0',
 returnedAt,
 }),
 {
 onSuccess: async () => {
 toast('Return recorded', 'success');
 resetReturn();
 await refresh();
 },
 onError: (message) => toast('Could not record the return', 'error', message),
 },
 );

 const placeValid = Boolean(name.trim() && institution.trim() && Number(principal) > 0 && placedAt);
 const returnValid =
 Boolean(returnTarget) && Number(returnedPrincipal) >= 0 && Number(returns) >= 0 &&
 (Number(returnedPrincipal) > 0 || Number(returns) > 0);
 const exportRows = overview.investments.map((investment) => ({
 Name: investment.name,
 Institution: investment.institution,
 Instrument: investment.instrumentType,
 Principal: investment.principal,
 Returns: investment.returns,
 'Returned principal': investment.returnedPrincipal,
 Currency: investment.currencyCode,
 Status: investment.status,
 'Placed on': date(investment.placedAt),
 'Matures on': investment.maturityAt ? date(investment.maturityAt) : null,
 }));

 return (
 <>
 <PageHeader
 title="Investment"
 subtitle="Where the community's own money is placed, and what it has earned"
 breadcrumb={<span>Assets</span>}
 actions={<>
 <ExportMenu title="Investment history" filename="investment-history" rows={exportRows} />
 <Button onClick={() => setPlaceOpen(true)} icon={<Plus className="h-4 w-4" />}>
 New investment
 </Button>
 </>}
 />

 <Callout tone="info" title="Not member savings" className="mb-6">
 Investments are the community&apos;s own assets. The principal is not owed back to members,
 and only the return — not the amount placed — is recorded as income.
 </Callout>

 <div className="mb-6 grid gap-4 sm:grid-cols-3">
 <Stat
 label="Outstanding placements"
 value={money(overview.totals.placed)}
 hint="Principal still held in investments"
 icon={<TrendingUp className="h-4 w-4" />}
 />
 <Stat label="Returns earned" value={money(overview.totals.returns)} icon={<TrendingUp className="h-4 w-4" />} />
 <Stat label="Active investments" value={overview.totals.activeCount} icon={<TrendingUp className="h-4 w-4" />} />
 </div>

 <Card className="overflow-hidden">
 <CardHeader title="Placements" subtitle="Each placement and its returns post to the community books" />
 <DataTable
 rows={overview.investments}
 rowKey={(i) => i.id}
 columns={[
 { key: 'name', header: 'Investment', cell: (i) => <div><p className="font-medium">{i.name}</p><p className="text-xs text-slate-500">{i.institution}</p></div> },
 { key: 'type', header: 'Type', cell: (i) => i.instrumentType, hideOnMobile: true },
 { key: 'principal', header: 'Principal', cell: (i) => money(i.principal, i.currencyCode), align: 'right' },
 { key: 'returns', header: 'Returns', cell: (i) => money(i.returns, i.currencyCode), align: 'right' },
 {
 key: 'status',
 header: 'Status',
 cell: (i) => (
 <Badge tone={i.status === 'ACTIVE' ? 'green' : i.status === 'MATURED' ? 'blue' : 'slate'}>
 {i.status.toLowerCase()}
 </Badge>
 ),
 },
 { key: 'placedAt', header: 'Placed', cell: (i) => date(i.placedAt), hideOnMobile: true },
 {
 key: 'action',
 header: '',
 cell: (i) =>
 i.status === 'ACTIVE' ? (
 <Button
 variant="link"
 size="sm"
 onClick={() => {
 setReturnTarget(i);
 resetReturn();
 }}
 >
 Record return
 </Button>
 ) : null,
 align: 'right',
 },
 ]}
 empty={
 <EmptyState
 icon={<TrendingUp className="h-5 w-5" />}
 title="No investments yet"
 body="Record a placement to see the community's deposits and returns here."
 action={
 <Button onClick={() => setPlaceOpen(true)} icon={<Plus className="h-4 w-4" />}>
 New investment
 </Button>
 }
 />
 }
 />
 </Card>

 <Modal
 open={placeOpen}
 onClose={() => !place.pending && setPlaceOpen(false)}
 title="New investment"
 description="Placing money debits the investment asset and credits the bank."
 footer={
 <>
 <Button variant="secondary" onClick={() => setPlaceOpen(false)} disabled={place.pending}>
 Cancel
 </Button>
 <Button onClick={() => place.run()} loading={place.pending} disabled={!placeValid}>
 Record placement
 </Button>
 </>
 }
 >
 <div className="space-y-4">
 <Field label="Name" required>
 <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="12-month fixed deposit" />
 </Field>
 <Field label="Institution" required>
 <Input value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="First Bank" />
 </Field>
 <Field label="Instrument" required>
 <Input value={instrument} onChange={(e) => setInstrument(e.target.value)} placeholder="Fixed deposit" />
 </Field>
 <Field label="Principal" required>
 <Input type="number" min="0" step="0.01" value={principal} onChange={(e) => setPrincipal(e.target.value)} placeholder="500000.00" />
 </Field>
 <div className="grid gap-4 sm:grid-cols-2">
 <Field label="Placed on" required>
 <Input type="date" value={placedAt} onChange={(e) => setPlacedAt(e.target.value)} />
 </Field>
 <Field label="Matures on" optional>
 <Input type="date" value={maturityAt} onChange={(e) => setMaturityAt(e.target.value)} />
 </Field>
 </div>
 </div>
 </Modal>

 <Modal
 open={Boolean(returnTarget)}
 onClose={() => !recordReturn.pending && resetReturn()}
 title={`Record return — ${returnTarget?.name ?? ''}`}
 description="Returned principal clears the asset; returns are credited as income."
 footer={
 <>
 <Button variant="secondary" onClick={resetReturn} disabled={recordReturn.pending}>
 Cancel
 </Button>
 <Button onClick={() => recordReturn.run()} loading={recordReturn.pending} disabled={!returnValid}>
 Record return
 </Button>
 </>
 }
 >
 <div className="space-y-4">
 <Field label="Principal returned" hint="0 if only interest was paid">
 <Input type="number" min="0" step="0.01" value={returnedPrincipal} onChange={(e) => setReturnedPrincipal(e.target.value)} />
 </Field>
 <Field label="Returns earned">
 <Input type="number" min="0" step="0.01" value={returns} onChange={(e) => setReturns(e.target.value)} placeholder="45000.00" />
 </Field>
 <Field label="Received on" required>
 <Input type="date" value={returnedAt} onChange={(e) => setReturnedAt(e.target.value)} />
 </Field>
 </div>
 </Modal>
 </>
 );
}
