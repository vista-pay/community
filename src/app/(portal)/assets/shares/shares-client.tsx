'use client';

import { useState } from 'react';
import { Plus, Users } from 'lucide-react';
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
import type { MemberRow, SharesOverview } from '@/types';
import { ExportMenu } from '@/components/export-menu';

type MovementType = 'PURCHASE' | 'REDEMPTION';

/**
 * Member share capital. Shares are equity, not savings: they cannot be
 * withdrawn on demand, and a buy-back is recorded as its own movement. Every
 * movement posts to the books, so what is shown here ties to account 3000.
 */
export function SharesClient({
 initial,
 members,
}: {
 initial: SharesOverview;
 members: MemberRow[];
}) {
 const communityId = useCommunityId();
 const { toast } = useToast();
 const { data, refresh } = useQuery<SharesOverview>(
 () => portalApi.shares(communityId),
 [communityId],
 { initial },
 );
 const overview = data ?? initial;

 const [open, setOpen] = useState(false);
 const [type, setType] = useState<MovementType>('PURCHASE');
 const [memberId, setMemberId] = useState('');
 const [shares, setShares] = useState('');
 const [price, setPrice] = useState('');
 const [note, setNote] = useState('');

 const reset = () => {
 setType('PURCHASE');
 setMemberId('');
 setShares('');
 setPrice('');
 setNote('');
 };

 const record = useMutation(
 () =>
 portalApi.recordShareMovement(communityId, {
 type,
 memberId,
 shares: Number(shares),
 pricePerShare: price,
 note: note.trim() || undefined,
 }),
 {
 onSuccess: async () => {
 toast(type === 'PURCHASE' ? 'Shares recorded' : 'Redemption recorded', 'success');
 setOpen(false);
 reset();
 await refresh();
 },
 onError: (message) => toast('Could not record the movement', 'error', message),
 },
 );

 const valid = Boolean(memberId) && Number(shares) > 0 && Number(price) > 0;
 const exportRows = overview.movements.map((movement) => ({
 Reference: movement.reference,
 Member: movement.member
 ? `${movement.member.user.profile?.firstName ?? ''} ${movement.member.user.profile?.lastName ?? ''}`.trim() || movement.member.user.email
 : movement.memberId,
 Type: movement.type,
 Shares: movement.shares,
 'Price per share': movement.pricePerShare,
 Amount: movement.amount,
 Currency: movement.currencyCode,
 Note: movement.note,
 Recorded: date(movement.createdAt),
 }));

 return (
 <>
 <PageHeader
 title="Shares"
 subtitle="Members' equity in the cooperative — recorded separately from savings"
 breadcrumb={<span>Assets</span>}
 actions={<>
 <ExportMenu title="Share movement history" filename="share-movement-history" rows={exportRows} />
 <Button onClick={() => setOpen(true)} icon={<Plus className="h-4 w-4" />}>
 Record movement
 </Button>
 </>}
 />

 <Callout tone="info" title="Shares are not savings" className="mb-6">
 A member cannot withdraw share capital on demand. A buy-back must be recorded as a
 redemption, which retires the shares and posts the cash payment to the books.
 </Callout>

 <div className="mb-6 grid gap-4 sm:grid-cols-3">
 <Stat
 label="Share capital"
 value={money(overview.totals.shareCapital)}
 hint="Purchases less redemptions"
 icon={<Users className="h-4 w-4" />}
 />
 <Stat label="Outstanding shares" value={overview.totals.outstandingShares} icon={<Users className="h-4 w-4" />} />
 <Stat
 label="Members holding shares"
 value={overview.holdings.length}
 icon={<Users className="h-4 w-4" />}
 />
 </div>

 <Card className="mb-6 overflow-hidden">
 <CardHeader title="Holdings" subtitle="What each member holds now, calculated from recorded movements" />
 <DataTable
 rows={overview.holdings}
 rowKey={(h) => h.memberId}
 columns={[
 { key: 'member', header: 'Member', cell: (h) => h.memberName },
 { key: 'shares', header: 'Shares', cell: (h) => h.shares, align: 'right' },
 { key: 'value', header: 'Value', cell: (h) => money(h.value), align: 'right' },
 ]}
 empty={
 <EmptyState
 icon={<Users className="h-5 w-5" />}
 title="No share holdings yet"
 body="Record a purchase to give a member their first shares."
 />
 }
 />
 </Card>

 <Card className="overflow-hidden">
 <CardHeader title="Movements" subtitle="Every purchase and redemption, newest first" />
 <DataTable
 rows={overview.movements}
 rowKey={(m) => m.id}
 columns={[
 { key: 'reference', header: 'Reference', cell: (m) => <span className="font-mono text-xs">{m.reference}</span> },
 {
 key: 'member',
 header: 'Member',
 cell: (m) =>
 m.member
 ? `${m.member.user.profile?.firstName ?? ''} ${m.member.user.profile?.lastName ?? ''}`.trim() ||
 m.member.user.email
 : m.memberId,
 },
 {
 key: 'type',
 header: 'Type',
 cell: (m) => (
 <Badge tone={m.type === 'PURCHASE' ? 'green' : 'amber'}>{m.type.toLowerCase()}</Badge>
 ),
 },
 { key: 'shares', header: 'Shares', cell: (m) => m.shares, align: 'right' },
 { key: 'amount', header: 'Amount', cell: (m) => money(m.amount, m.currencyCode), align: 'right' },
 { key: 'date', header: 'Recorded', cell: (m) => date(m.createdAt), hideOnMobile: true },
 ]}
 empty={
 <EmptyState
 icon={<Users className="h-5 w-5" />}
 title="No movements yet"
 body="Share purchases and redemptions will appear here."
 />
 }
 />
 </Card>

 <Modal
 open={open}
 onClose={() => !record.pending && setOpen(false)}
 title="Record share movement"
 description="Posts the matching entry to the community books."
 footer={
 <>
 <Button variant="secondary" onClick={() => setOpen(false)} disabled={record.pending}>
 Cancel
 </Button>
 <Button onClick={() => record.run()} loading={record.pending} disabled={!valid}>
 {type === 'PURCHASE' ? 'Record purchase' : 'Record redemption'}
 </Button>
 </>
 }
 >
 <div className="space-y-4">
 <Field label="Movement">
 <Segmented
 value={type}
 onChange={(v) => setType(v as MovementType)}
 label="Movement type"
 options={[
 { value: 'PURCHASE', label: 'Purchase' },
 { value: 'REDEMPTION', label: 'Redemption' },
 ]}
 />
 </Field>
 <Field label="Member" required>
 <Select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
 <option value="">Choose a member</option>
 {members.map((m) => (
 <option key={m.id} value={m.id}>
 {m.name || m.email || m.memberCode || m.id}
 </option>
 ))}
 </Select>
 </Field>
 <div className="grid gap-4 sm:grid-cols-2">
 <Field label="Shares" required>
 <Input
 type="number"
 min={1}
 step={1}
 value={shares}
 onChange={(e) => setShares(e.target.value)}
 placeholder="100"
 />
 </Field>
 <Field label="Price per share" required>
 <Input
 type="number"
 min="0"
 step="0.01"
 value={price}
 onChange={(e) => setPrice(e.target.value)}
 placeholder="1000.00"
 />
 </Field>
 </div>
 <Field label="Note" optional>
 <Textarea
 value={note}
 onChange={(e) => setNote(e.target.value)}
 placeholder="e.g. Annual general meeting subscription"
 rows={3}
 />
 </Field>
 {shares && price && (
 <p className="text-sm text-slate-500">
 Total: <span className="font-semibold">{money((Number(shares) * Number(price)).toFixed(4))}</span>
 </p>
 )}
 </div>
 </Modal>
 </>
 );
}
