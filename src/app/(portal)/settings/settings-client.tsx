'use client';

import { useState } from 'react';
import { BadgeCheck, Building2, ShieldAlert } from 'lucide-react';
import {
  Badge,
  Button,
  Callout,
  Card,
  CardHeader,
  Field,
  Input,
  KV,
  PageHeader,
  Select,
  Tabs,
  Textarea,
} from '@/components/ui';
import { useMutation } from '@/hooks/use-query';
import { useCan, useCommunityId } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { portalApi } from '@/services/portal';
import { SecurityPanel } from './security-panel';
import { ORG_CATEGORIES } from '@/data/catalog';
import { date } from '@/lib/format';
import { uploadImage } from '@/lib/upload';

interface Community {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string | null;
  country: string;
  city: string | null;
  category: string | null;
  registrationNumber: string | null;
  isRegistered: boolean | null;
  merchantAccountType: 'PERSONAL' | 'CORPORATE';
  status: 'PENDING' | 'VERIFIED' | 'SUSPENDED' | 'REJECTED';
  isDiscoverable: boolean;
  organizerFeesEnabled: boolean;
  verifiedAt: string | null;
  rejectionReason: string | null;
  verificationDocumentRequests?: Array<{
    id: string;
    documentType: string;
    note: string | null;
    status: 'PENDING' | 'SUBMITTED';
  }>;
}

type Tab = 'profile' | 'security' | 'verification';

const CORPORATE_VERIFICATION_DOCUMENTS = [
  { value: 'REGISTRATION_CERTIFICATE', label: 'CAC or cooperative registration certificate', help: 'Certificate showing the organisation’s registered name and number.' },
  { value: 'CONSTITUTION', label: 'Constitution, bylaws or governing rules', help: 'The signed rules that explain how the community is governed.' },
  { value: 'PROOF_OF_ADDRESS', label: 'Community proof of address', help: 'A recent utility bill, tenancy document or official letter showing the community address.' },
  { value: 'OFFICER_MANDATE', label: 'Trustee or authorised-officer mandate', help: 'Minutes, resolution or signed mandate naming the officers authorised to operate the account.' },
  { value: 'OFFICER_ID', label: 'Government ID for an authorised officer', help: 'A clear passport, driver’s licence or national identity document.' },
] as const;

const PERSONAL_VERIFICATION_DOCUMENTS = [
  { value: 'RESPONSIBLE_PERSON_ID', label: 'Government ID for the responsible person', help: 'A clear passport, driver’s licence or national identity document for the person operating the account.' },
  { value: 'RESPONSIBLE_PERSON_ADDRESS', label: 'Proof of address for the responsible person', help: 'A recent utility bill, bank statement or tenancy document showing the person’s residential address.' },
  { value: 'GROUP_MANDATE', label: 'Community mandate or meeting resolution', help: 'Signed minutes or a simple resolution naming the person authorised to operate the community account.' },
] as const;

export function SettingsClient({ community }: { community: Community }) {
  const communityId = useCommunityId();
  // Read-only for an officer without write access. The form used to look
  // editable and only refuse on save, which wasted the typing and read as a
  // bug rather than a permission.
  const canEdit = useCan()('community', 'write');
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>('profile');

  const [name, setName] = useState(community.name);
  const [phone, setPhone] = useState(community.phone);
  const [address, setAddress] = useState(community.address ?? '');
  const [city, setCity] = useState(community.city ?? '');
  const [category, setCategory] = useState(community.category ?? '');
  const [registrationNumber, setRegistrationNumber] = useState(community.registrationNumber ?? '');
  const [isRegistered, setIsRegistered] = useState<boolean | null>(community.isRegistered);
  const [verificationFile, setVerificationFile] = useState<File | null>(null);
  const [verificationDocumentType, setVerificationDocumentType] = useState('');

  const save = useMutation(
    () =>
      portalApi.updateCommunity(communityId, {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim() || undefined,
        city: city.trim() || undefined,
        category: category.trim() || undefined,
        ...(isRegistered !== null ? { isRegistered } : {}),
        ...(isRegistered === true
          ? { registrationNumber: registrationNumber.trim() || undefined }
          : {}),
      }),
    {
      onSuccess: () => toast('Saved', 'success'),
      onError: (message) => toast('Could not save', 'error', message),
    },
  );

  const submitEvidence = useMutation(
    async () => {
      if (!verificationDocumentType) throw new Error('Choose the document you are submitting');
      if (!verificationFile) throw new Error('Choose an image or PDF to upload');
      if (verificationFile.size > 10 * 1024 * 1024) throw new Error('The file must be 10 MB or smaller');
      const fileUrl = await uploadImage(verificationFile, 'community-documents');
      const requested = verificationDocumentType.startsWith('request:')
        ? community.verificationDocumentRequests?.find((request) => `request:${request.id}` === verificationDocumentType)
        : undefined;
      return portalApi.addDocument(communityId, {
        name: requested?.documentType || verificationDocuments.find((document) => document.value === verificationDocumentType)?.label || verificationFile.name,
        category: 'FORMS',
        visibility: 'OFFICERS',
        fileUrl,
        sizeBytes: verificationFile.size,
        ...(requested ? { requestId: requested.id } : {}),
      });
    },
    {
      onSuccess: () => {
        setVerificationFile(null);
        setVerificationDocumentType('');
        toast('Verification document submitted', 'success', 'Rendi administrators can now review it.');
      },
      onError: (message) => toast('Could not upload the document', 'error', message),
    },
  );

  const verificationDocuments =
    isRegistered === true ? CORPORATE_VERIFICATION_DOCUMENTS : PERSONAL_VERIFICATION_DOCUMENTS;


  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Your community's profile and its standing with Rendi"
        actions={
          tab === 'profile' && canEdit ? (
            <Button loading={save.pending} onClick={() => void save.run()}>
              Save changes
            </Button>
          ) : null
        }
      />

      {!canEdit && tab === 'profile' ? (
        <Callout
          tone="info"
          className="mb-4"
          title="You can view these details but not change them"
        >
          Editing the community profile needs the &apos;write&apos; permission on
          &apos;community&apos;. An admin of this community can grant it under Staff &amp; roles.
        </Callout>
      ) : null}

      <Tabs
        value={tab}
        onChange={setTab}
        className="mb-4"
        tabs={[
          { value: 'profile', label: 'Profile' },
          // Service policies moved to Configuration, where their numeric
          // rules already lived. One policy edited on two screens, with
          // neither mentioning the other, is how half a policy gets saved.
          { value: 'security', label: 'Security' },
          { value: 'verification', label: 'Verification' },
        ]}
      />

      {tab === 'profile' ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Community details" />
            <div className="space-y-4 px-5 py-4">
              {save.error && <Callout tone="danger">{save.error}</Callout>}

              <Field label="Name" htmlFor="se-name" required>
                <Input id="se-name" value={name} onChange={(e) => setName(e.target.value)} disabled={!canEdit} />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Email"
                  htmlFor="se-email"
                  hint="Changing this needs Rendi support — it identifies the community"
                >
                  <Input id="se-email" value={community.email} disabled />
                </Field>
                <Field label="Phone" htmlFor="se-phone" required>
                  <Input id="se-phone" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={!canEdit} />
                </Field>
              </div>

              <Field label="Address" htmlFor="se-address" optional>
                <Textarea
                  id="se-address"
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="City" htmlFor="se-city" optional>
                  <Input id="se-city" value={city} onChange={(e) => setCity(e.target.value)} disabled={!canEdit} />
                </Field>
                <Field label="Category" htmlFor="se-cat" optional>
                  <Select id="se-cat" value={category} onChange={(e) => setCategory(e.target.value)} disabled={!canEdit}>
                    <option value="">Not set</option>
                    {ORG_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Is the community registered?" htmlFor="se-registered" required>
                  <Select
                    id="se-registered"
                    value={isRegistered === null ? '' : isRegistered ? 'yes' : 'no'}
                    onChange={(event) => setIsRegistered(event.target.value === '' ? null : event.target.value === 'yes')}
                    disabled={!canEdit || community.isRegistered === true}
                  >
                    <option value="">Select an answer…</option>
                    <option value="yes">Yes — corporate account</option>
                    <option value="no">No — responsible person account</option>
                  </Select>
                </Field>
                {isRegistered === true && (
                  <Field
                    label="Registration number"
                    htmlFor="se-reg"
                    required
                    hint="CAC or state cooperative registration"
                  >
                    <Input
                      id="se-reg"
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value.toUpperCase())}
                      disabled={!canEdit}
                    />
                  </Field>
                )}
              </div>
              {isRegistered === false && (
                <Callout tone="info" title="Personal account classification">
                  Your responsible person’s credentials will be used for verification. You can use
                  the first two plans. Add corporate credentials here when you are ready to unlock
                  higher subscription tiers.
                </Callout>
              )}
            </div>
          </Card>

          <Card className="h-fit">
            <CardHeader title="At a glance" />
            <dl className="space-y-3 px-5 py-4">
              <KV label="Status">
                <Badge tone={community.status === 'VERIFIED' ? 'green' : 'amber'}>
                  {community.status.toLowerCase()}
                </Badge>
              </KV>
              <KV label="Listed in Discover">{community.isDiscoverable ? 'Yes' : 'No'}</KV>
              <KV label="Organizer fees">
                {community.organizerFeesEnabled ? 'Permitted by Rendi' : 'Not permitted'}
              </KV>
              <KV label="Country">{community.country}</KV>
              <KV label="Account type">
                {isRegistered === false ? 'Responsible person' : 'Corporate'}
              </KV>
            </dl>
          </Card>
        </div>
      ) : tab === 'security' ? (
        <SecurityPanel />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Verification" subtitle="Carried out by Rendi, not by the portal" />
            <div className="px-5 py-5">
              {community.status === 'VERIFIED' ? (
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <BadgeCheck className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-navy-900">This community is verified</p>
                    <p className="mt-1 text-[13px] text-slate-600">
                      Verified{community.verifiedAt ? ` on ${date(community.verifiedAt, 'long')}` : ''}.
                      Collections, payouts, lending and your public listing are all available.
                    </p>
                  </div>
                </div>
              ) : community.status === 'REJECTED' ? (
                <Callout tone="danger" title="Verification was not approved">
                  {community.rejectionReason ??
                    'Rendi did not approve this community. Contact support to find out what is needed.'}
                </Callout>
              ) : (
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <ShieldAlert className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-navy-900">Verification pending</p>
                    <p className="mt-1 text-[13px] text-slate-600">
                      A Rendi administrator reviews the registration details and the officers named
                      on the account. Until that finishes, the community cannot move money or
                      appear in Discover — everything else in the portal works.
                    </p>
                  </div>
                </div>
              )}
              {community.status !== 'VERIFIED' && (
                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-navy-900">Submit a verification document</p>
                  {community.rejectionReason && (
                    <Callout tone="warning" title="Rendi requested another document">
                      {community.rejectionReason}
                    </Callout>
                  )}
                  {!!community.verificationDocumentRequests?.length && (
                    <div className="mt-3 space-y-2">
                      {community.verificationDocumentRequests.map((request) => (
                        <div key={request.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                          <span><strong className="text-navy-900">{request.documentType}</strong>{request.note ? <span className="block text-slate-500">{request.note}</span> : null}</span>
                          <Badge tone={request.status === 'SUBMITTED' ? 'green' : 'amber'}>{request.status === 'SUBMITTED' ? 'Submitted' : 'Required'}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                  <label className="mt-3 block text-xs font-semibold text-slate-600">
                    Which document are you uploading?
                    <select value={verificationDocumentType} onChange={(event) => setVerificationDocumentType(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-navy-900">
                      <option value="">Select a document…</option>
                      {community.verificationDocumentRequests?.filter((request) => request.status === 'PENDING').map((request) => (
                        <option key={request.id} value={`request:${request.id}`}>Requested: {request.documentType}</option>
                      ))}
                      {verificationDocuments.map((document) => <option key={document.value} value={document.value}>{document.label}</option>)}
                    </select>
                  </label>
                  {verificationDocumentType && <p className="mt-2 rounded-lg bg-blue-50 px-3 py-2 text-xs leading-5 text-blue-900">{verificationDocumentType.startsWith('request:') ? community.verificationDocumentRequests?.find((request) => `request:${request.id}` === verificationDocumentType)?.note || 'Upload a clear image or PDF for this requested item.' : verificationDocuments.find((document) => document.value === verificationDocumentType)?.help}</p>}
                  <input
                    className="mt-3 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:font-semibold"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(event) => setVerificationFile(event.target.files?.[0] ?? null)}
                  />
                  <Button
                    className="mt-3"
                    disabled={!verificationFile || !verificationDocumentType}
                    loading={submitEvidence.pending}
                    onClick={() => void submitEvidence.run()}
                  >
                    Upload for review
                  </Button>
                  {submitEvidence.error && <p className="mt-2 text-xs text-red-600">{submitEvidence.error}</p>}
                </div>
              )}
            </div>
          </Card>

          <Card className="h-fit">
            <CardHeader title="What verification unlocks" />
            <ul className="space-y-2 px-5 py-4 text-[13px] text-slate-600">
              <li className="flex gap-2">
                <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                Online collections into the community wallet
              </li>
              <li className="flex gap-2">
                <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                Ajo payouts and loan disbursement
              </li>
              <li className="flex gap-2">
                <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                A public listing in the Rendi app
              </li>
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
