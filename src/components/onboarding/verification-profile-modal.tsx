'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  FileCheck2,
  KeyRound,
  Loader2,
  MapPin,
  Paperclip,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import { Button, Callout, Field, Input, Select, Textarea } from '@/components/ui';
import { useSession } from '@/components/providers/session-provider';
import { portalApi } from '@/services/portal';
import { uploadImage } from '@/lib/upload';
import { ApiError } from '@/lib/api';
import { COMMUNITY_SIZE_BANDS, COMMUNITY_TYPES, type VerificationProfileInput } from '@/types';

const COMPANY_TYPES = [
  { value: 'RC', label: 'Registered company (RC)' },
  { value: 'BN', label: 'Business name (BN)' },
  { value: 'IT', label: 'Incorporated trustees (IT)' },
  { value: 'COOP', label: 'Cooperative society' },
  { value: 'LP', label: 'Limited partnership (LP)' },
  { value: 'LLP', label: 'Limited liability partnership (LLP)' },
];

interface Draft {
  communityType: string;
  companySize: string;
  hasExistingMembers: '' | 'yes' | 'no';
  existingMemberCount: string;
  foundedYear: string;
  website: string;
  address: string;
  city: string;
  state: string;
  registrationNumber: string;
  companyType: string;
  taxId: string;
  cacDocumentUrl: string;
  cacDocumentName: string;
  registrarFirstName: string;
  registrarLastName: string;
  registrarDateOfBirth: string;
  registrarGender: string;
  bvn: string;
  nin: string;
  transactionPin: string;
  transactionPinConfirmation: string;
}

const EMPTY: Draft = {
  communityType: '',
  companySize: '',
  hasExistingMembers: '',
  existingMemberCount: '',
  foundedYear: '',
  website: '',
  address: '',
  city: '',
  state: '',
  registrationNumber: '',
  companyType: '',
  taxId: '',
  cacDocumentUrl: '',
  cacDocumentName: '',
  registrarFirstName: '',
  registrarLastName: '',
  registrarDateOfBirth: '',
  registrarGender: '',
  bvn: '',
  nin: '',
  transactionPin: '',
  transactionPinConfirmation: '',
};

const STEP_TITLES = [
  'The organisation',
  'Where you operate',
  'Corporate registration evidence',
  'Registrar information',
  'Create transaction PIN',
  'Confirm transaction PIN',
];

const draftKey = (id: string) => `rendi:verification-profile:${id}`;
const neverChanges = () => () => {};

type RegistrationFieldErrors = Record<string, string>;

const REGISTRATION_FIELD_LABELS: Record<string, string> = {
  address: 'Organisation address',
  registrationNumber: 'CAC number',
  companyType: 'Company type',
  taxId: 'Tax identification number (TIN)',
  registrarFirstName: 'Registrar first name',
  registrarLastName: 'Registrar last name',
  registrarDateOfBirth: 'Registrar date of birth',
  registrarGender: 'Registrar gender',
  bvn: 'BVN',
  nin: 'NIN',
  transactionPin: 'Transaction PIN',
  phone: 'Community phone number',
  email: 'Community email address',
  companyName: 'Organisation name',
};

const fieldId = (field: string) => `corporate-${field}`;
const EDITABLE_REGISTRATION_FIELDS = new Set([
  'address',
  'registrationNumber',
  'companyType',
  'taxId',
  'registrarFirstName',
  'registrarLastName',
  'registrarDateOfBirth',
  'registrarGender',
  'bvn',
  'nin',
  'transactionPin',
]);

function stepForField(field: string) {
  if (['communityType', 'companySize', 'foundedYear'].includes(field)) return 0;
  if (['address', 'city', 'state'].includes(field)) return 1;
  if (['registrationNumber', 'companyType', 'taxId'].includes(field)) return 2;
  if (
    [
      'registrarFirstName',
      'registrarLastName',
      'registrarDateOfBirth',
      'registrarGender',
      'bvn',
      'nin',
    ].includes(field)
  )
    return 3;
  return field === 'transactionPin' ? 4 : 0;
}

function firstErrorStep(errors: RegistrationFieldErrors) {
  const steps = Object.keys(errors).map(stepForField);
  return steps.length ? Math.min(...steps) : 0;
}

function readDraft(id: string): Partial<Draft> {
  try {
    return JSON.parse(window.localStorage.getItem(draftKey(id)) ?? '{}') as Partial<Draft>;
  } catch {
    return {};
  }
}

function persistedDraft(draft: Draft): Partial<Draft> {
  // Personal identity and credentials deliberately never enter browser storage.
  return {
    communityType: draft.communityType,
    companySize: draft.companySize,
    hasExistingMembers: draft.hasExistingMembers,
    existingMemberCount: draft.existingMemberCount,
    foundedYear: draft.foundedYear,
    website: draft.website,
    address: draft.address,
    city: draft.city,
    state: draft.state,
    registrationNumber: draft.registrationNumber,
    companyType: draft.companyType,
    taxId: draft.taxId,
    cacDocumentUrl: draft.cacDocumentUrl,
    cacDocumentName: draft.cacDocumentName,
    registrarFirstName: draft.registrarFirstName,
    registrarLastName: draft.registrarLastName,
    registrarGender: draft.registrarGender,
  };
}

function latestAdultDate() {
  const today = new Date();
  today.setFullYear(today.getFullYear() - 18);
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
}

function isAdultDate(value: string) {
  return Boolean(value && value <= latestAdultDate());
}

export function VerificationProfileModal(props: {
  communityId: string;
  communityName: string;
  profileRequired: boolean;
  corporateWalletStatus: {
    status: string;
    otpRequired: boolean;
    failureReason?: string | null;
    fieldErrors?: RegistrationFieldErrors;
  } | null;
}) {
  const ready = useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
  if (!ready) return <div className="fixed inset-0 z-[110] bg-navy-950/70 backdrop-blur-sm" />;
  return <VerificationProfileForm {...props} />;
}

function VerificationProfileForm({
  communityId,
  communityName,
  profileRequired,
  corporateWalletStatus,
}: Parameters<typeof VerificationProfileModal>[0]) {
  const router = useRouter();
  const { user } = useSession();
  const saved = readDraft(communityId);
  const [draft, setDraft] = useState<Draft>(() => ({
    ...EMPTY,
    ...saved,
    registrarFirstName: saved.registrarFirstName || user.firstName || '',
    registrarLastName: saved.registrarLastName || user.lastName || '',
  }));
  const initialFieldErrors = corporateWalletStatus?.fieldErrors ?? {};
  const [step, setStep] = useState(() => firstErrorStep(initialFieldErrors));
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(corporateWalletStatus?.failureReason ?? null);
  const [fieldErrors, setFieldErrors] = useState<RegistrationFieldErrors>(initialFieldErrors);
  const [submissionFailed, setSubmissionFailed] = useState(
    corporateWalletStatus?.status === 'FAILED',
  );
  const [otpMode, setOtpMode] = useState(
    !profileRequired && Boolean(corporateWalletStatus?.otpRequired),
  );
  const [otp, setOtp] = useState('');
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(draftKey(communityId), JSON.stringify(persistedDraft(draft)));
    } catch {
      // Storage is optional; the form continues to work without it.
    }
  }, [communityId, draft]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const hasMembers = draft.hasExistingMembers === 'yes';
  const currentYear = new Date().getFullYear();
  const stepValid = [
    Boolean(
      draft.communityType &&
      draft.companySize &&
      draft.hasExistingMembers &&
      (!hasMembers ||
        (/^\d+$/.test(draft.existingMemberCount) && Number(draft.existingMemberCount) > 0)) &&
      (!draft.foundedYear ||
        (/^\d{4}$/.test(draft.foundedYear) && Number(draft.foundedYear) <= currentYear)),
    ),
    draft.address.trim().length >= 5 &&
      draft.city.trim().length >= 2 &&
      draft.state.trim().length >= 2,
    Boolean(draft.registrationNumber.trim() && draft.companyType && draft.taxId.trim()),
    Boolean(
      draft.registrarFirstName.trim() &&
      draft.registrarLastName.trim() &&
      isAdultDate(draft.registrarDateOfBirth) &&
      draft.registrarGender &&
      /^\d{11}$/.test(draft.bvn) &&
      /^\d{11}$/.test(draft.nin),
    ),
    /^\d{4}$/.test(draft.transactionPin),
    /^\d{4}$/.test(draft.transactionPinConfirmation) &&
      draft.transactionPin === draft.transactionPinConfirmation,
  ];

  function next() {
    setTouched(true);
    setError(null);
    if (!stepValid[step]) return;
    setTouched(false);
    setStep((value) => Math.min(5, value + 1));
  }

  function reviewField(field: string) {
    setTouched(true);
    setStep(stepForField(field));
    window.setTimeout(() => document.getElementById(fieldId(field))?.focus(), 0);
  }

  async function attach(file: File) {
    setError(null);
    setUploading(true);
    try {
      const url = await uploadImage(file, 'community-documents');
      setDraft((current) => ({
        ...current,
        cacDocumentUrl: url,
        cacDocumentName: file.name,
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not upload that document.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (step < 5) return next();
    setTouched(true);
    setError(null);
    if (!stepValid[5] || loading || uploading) return;

    const body: VerificationProfileInput = {
      communityType: draft.communityType,
      companySize: draft.companySize,
      hasExistingMembers: hasMembers,
      ...(hasMembers ? { existingMemberCount: Number(draft.existingMemberCount) } : {}),
      address: draft.address.trim(),
      city: draft.city.trim(),
      state: draft.state.trim(),
      ...(draft.foundedYear ? { foundedYear: Number(draft.foundedYear) } : {}),
      ...(draft.website.trim() ? { website: draft.website.trim() } : {}),
      registrationNumber: draft.registrationNumber.trim().toUpperCase(),
      companyType: draft.companyType,
      taxId: draft.taxId.trim(),
      ...(draft.cacDocumentUrl ? { cacDocumentUrl: draft.cacDocumentUrl } : {}),
      registrarFirstName: draft.registrarFirstName.trim(),
      registrarLastName: draft.registrarLastName.trim(),
      registrarDateOfBirth: draft.registrarDateOfBirth,
      registrarGender: draft.registrarGender,
      bvn: draft.bvn,
      nin: draft.nin,
      transactionPin: draft.transactionPin,
      transactionPinConfirmation: draft.transactionPinConfirmation,
    };

    setLoading(true);
    try {
      const result = await portalApi.submitVerificationProfile(communityId, body);
      if (result.corporateAccount?.status === 'ACTIVE' && !result.corporateAccount.otpRequired) {
        finish();
        return;
      }
      if (result.corporateAccount?.otpRequired) {
        setOtpMode(true);
      } else {
        setSubmissionFailed(true);
        setError(
          result.corporateAccount?.message ||
            'The profile was saved, but the corporate account could not be started. Please try again.',
        );
      }
      setLoading(false);
    } catch (cause) {
      const body =
        cause instanceof ApiError ? (cause.body as { fieldErrors?: unknown } | null) : null;
      const rejected =
        body?.fieldErrors &&
        typeof body.fieldErrors === 'object' &&
        !Array.isArray(body.fieldErrors)
          ? (body.fieldErrors as RegistrationFieldErrors)
          : {};
      setFieldErrors(rejected);
      setSubmissionFailed(true);
      if (Object.keys(rejected).length) setStep(firstErrorStep(rejected));
      setError(cause instanceof Error ? cause.message : 'Could not create the corporate account.');
      setLoading(false);
    }
  }

  const fundingRequired = Boolean(error?.includes('account-creation balance needs funding'));

  function finish() {
    try {
      window.localStorage.removeItem(draftKey(communityId));
    } catch {
      /* optional */
    }
    // The subscription selected at registration is the next onboarding step.
    // Refresh first so the server sees the completed Finova state, then take
    // the owner directly to the invoice/plan screen. The shell will allow the
    // route now that the profile and corporate wallet are complete.
    router.refresh();
    router.push('/billing');
  }

  async function verifyOtp(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!/^\d{4,8}$/.test(otp) || loading) {
      setTouched(true);
      return;
    }
    setLoading(true);
    try {
      await portalApi.verifyCorporateWalletOtp(communityId, otp);
      finish();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That OTP could not be verified.');
      setLoading(false);
    }
  }

  async function resendOtp() {
    setError(null);
    setResent(false);
    setResending(true);
    try {
      await portalApi.resendCorporateWalletOtp(communityId);
      setResent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not resend the OTP.');
    } finally {
      setResending(false);
    }
  }

  if (otpMode) {
    return (
      <ModalFrame>
        <form onSubmit={verifyOtp} className="w-full max-w-md rounded-2xl bg-white p-7 shadow-2xl">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <h2 className="mt-5 text-xl font-bold text-navy-900">Verify your corporate account</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            We sent an OTP to the community phone number. Enter it to activate the corporate account
            for {communityName}.
          </p>
          {error && (
            <div className="mt-5">
              <Callout tone="danger">{error}</Callout>
            </div>
          )}
          {resent && (
            <div className="mt-5">
              <Callout tone="success">A new OTP has been sent.</Callout>
            </div>
          )}
          <Field
            className="mt-6"
            label="One-time password"
            htmlFor="corporate-otp"
            required
            error={touched && !/^\d{4,8}$/.test(otp) && 'Enter the 4–8 digit OTP.'}
          >
            <Input
              id="corporate-otp"
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              invalid={touched && !/^\d{4,8}$/.test(otp)}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder="Enter OTP"
            />
          </Field>
          <Button type="submit" className="mt-5 w-full" size="lg" variant="blue" loading={loading}>
            Verify and continue
          </Button>
          <button
            type="button"
            onClick={resendOtp}
            disabled={resending || loading}
            className="mt-4 w-full text-center text-sm font-medium text-blue-700 disabled:opacity-50"
          >
            {resending ? 'Sending…' : 'Resend OTP'}
          </button>
        </form>
      </ModalFrame>
    );
  }

  return (
    <ModalFrame>
      <form
        onSubmit={submit}
        noValidate
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="shrink-0 border-b border-slate-200 px-6 py-5 sm:px-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                Step {step + 1} of 6
              </p>
              <h2 className="mt-1 text-xl font-bold text-navy-900">{STEP_TITLES[step]}</h2>
              <p className="mt-1 text-sm text-slate-600">
                Complete the corporate account for {communityName}.
              </p>
            </div>
            <StepIcon step={step} />
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{ width: `${((step + 1) / 6) * 100}%` }}
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-8">
          {error && (
            <div className="mb-5">
              <Callout tone="danger">
                <p>{error}</p>
                {Object.keys(fieldErrors).length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {Object.entries(fieldErrors).map(([field, message]) => (
                      <li
                        key={field}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-white/60 px-3 py-2"
                      >
                        <span className="text-sm">
                          <strong>{REGISTRATION_FIELD_LABELS[field] ?? 'Account detail'}:</strong>{' '}
                          {message}
                        </span>
                        {EDITABLE_REGISTRATION_FIELDS.has(field) ? (
                          <button
                            type="button"
                            onClick={() => reviewField(field)}
                            className="shrink-0 text-sm font-semibold text-red-700 underline underline-offset-2"
                          >
                            Review field
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-red-700">
                            Contact Rendi support to update this signup detail.
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {fundingRequired && (
                  <Link
                    href="/support"
                    className="mt-3 inline-flex rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-semibold text-red-700 shadow-sm"
                  >
                    Contact Rendi support
                  </Link>
                )}
              </Callout>
            </div>
          )}
          {step === 0 && <OrganisationStep draft={draft} set={set} touched={touched} />}
          {step === 1 && (
            <LocationStep draft={draft} set={set} touched={touched} fieldErrors={fieldErrors} />
          )}
          {step === 2 && (
            <EvidenceStep
              draft={draft}
              set={set}
              touched={touched}
              uploading={uploading}
              fileRef={fileRef}
              attach={attach}
              fieldErrors={fieldErrors}
            />
          )}
          {step === 3 && (
            <RegistrarStep draft={draft} set={set} touched={touched} fieldErrors={fieldErrors} />
          )}
          {step === 4 && (
            <PinStep
              value={draft.transactionPin}
              set={(value) => set('transactionPin', value)}
              touched={touched}
              confirm={false}
              serverError={fieldErrors.transactionPin}
            />
          )}
          {step === 5 && (
            <PinStep
              value={draft.transactionPinConfirmation}
              set={(value) => set('transactionPinConfirmation', value)}
              touched={touched}
              confirm
              expected={draft.transactionPin}
            />
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-4 sm:px-8">
          {step > 0 && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setTouched(false);
                setError(null);
                setStep(step - 1);
              }}
            >
              Back
            </Button>
          )}
          <p className="hidden flex-1 text-xs text-slate-500 sm:block">
            Non-sensitive answers are saved on this device.
          </p>
          <div className="flex-1 sm:hidden" />
          <Button type="submit" size="lg" variant="blue" loading={loading} disabled={uploading}>
            {step === 5
              ? submissionFailed
                ? fundingRequired
                  ? 'Try creating account again'
                  : 'Correct details and try again'
                : 'Create corporate account'
              : 'Next'}
          </Button>
        </div>
      </form>
    </ModalFrame>
  );
}

type Setter = <K extends keyof Draft>(key: K, value: Draft[K]) => void;

function OrganisationStep({
  draft,
  set,
  touched,
}: {
  draft: Draft;
  set: Setter;
  touched: boolean;
}) {
  const hasMembers = draft.hasExistingMembers === 'yes';
  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Community type"
          required
          error={touched && !draft.communityType && 'Select a type.'}
        >
          <Select
            value={draft.communityType}
            onChange={(e) => set('communityType', e.target.value)}
          >
            <option value="">Select…</option>
            {COMMUNITY_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Expected members"
          required
          error={touched && !draft.companySize && 'Select a size.'}
        >
          <Select value={draft.companySize} onChange={(e) => set('companySize', e.target.value)}>
            <option value="">Select…</option>
            {COMMUNITY_SIZE_BANDS.map((band) => (
              <option key={band} value={band}>
                {band} members
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field
        label="Does the community already have members?"
        required
        error={touched && !draft.hasExistingMembers && 'Select yes or no.'}
      >
        <Select
          value={draft.hasExistingMembers}
          onChange={(e) => set('hasExistingMembers', e.target.value as Draft['hasExistingMembers'])}
        >
          <option value="">Select…</option>
          <option value="yes">Yes</option>
          <option value="no">No, we are starting fresh</option>
        </Select>
      </Field>
      {hasMembers && (
        <Field
          label="Current number of members"
          required
          error={touched && !/^\d+$/.test(draft.existingMemberCount) && 'Enter a whole number.'}
        >
          <Input
            inputMode="numeric"
            value={draft.existingMemberCount}
            onChange={(e) => set('existingMemberCount', e.target.value.replace(/\D/g, ''))}
          />
        </Field>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Year founded" optional>
          <Input
            inputMode="numeric"
            value={draft.foundedYear}
            onChange={(e) => set('foundedYear', e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="2018"
          />
        </Field>
        <Field label="Website" optional>
          <Input
            value={draft.website}
            onChange={(e) => set('website', e.target.value)}
            placeholder="https://example.org"
          />
        </Field>
      </div>
    </div>
  );
}

function LocationStep({
  draft,
  set,
  touched,
  fieldErrors,
}: {
  draft: Draft;
  set: Setter;
  touched: boolean;
  fieldErrors: RegistrationFieldErrors;
}) {
  const addressError = fieldErrors.address;
  return (
    <div className="space-y-5">
      <Field
        label="Organisation address"
        required
        htmlFor={fieldId('address')}
        error={
          addressError ||
          (touched && draft.address.trim().length < 5 && 'Enter the operating address.')
        }
      >
        <Textarea
          id={fieldId('address')}
          rows={3}
          invalid={Boolean(addressError) || (touched && draft.address.trim().length < 5)}
          value={draft.address}
          onChange={(e) => set('address', e.target.value)}
          placeholder="12 Allen Avenue, Ikeja"
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="City"
          required
          error={touched && draft.city.trim().length < 2 && 'Enter a city.'}
        >
          <Input value={draft.city} onChange={(e) => set('city', e.target.value)} />
        </Field>
        <Field
          label="State"
          required
          error={touched && draft.state.trim().length < 2 && 'Enter a state.'}
        >
          <Input value={draft.state} onChange={(e) => set('state', e.target.value)} />
        </Field>
      </div>
    </div>
  );
}

function EvidenceStep({
  draft,
  set,
  touched,
  uploading,
  fileRef,
  attach,
  fieldErrors,
}: {
  draft: Draft;
  set: Setter;
  touched: boolean;
  uploading: boolean;
  fileRef: React.RefObject<HTMLInputElement | null>;
  attach: (file: File) => void;
  fieldErrors: RegistrationFieldErrors;
}) {
  const registrationNumberError = fieldErrors.registrationNumber;
  const companyTypeError = fieldErrors.companyType;
  const taxIdError = fieldErrors.taxId;
  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="CAC number"
          htmlFor={fieldId('registrationNumber')}
          required
          error={
            registrationNumberError ||
            (touched && !draft.registrationNumber.trim() && 'Enter the CAC number.')
          }
        >
          <Input
            id={fieldId('registrationNumber')}
            invalid={
              Boolean(registrationNumberError) || (touched && !draft.registrationNumber.trim())
            }
            value={draft.registrationNumber}
            onChange={(e) => set('registrationNumber', e.target.value.toUpperCase())}
            placeholder="RC1234567"
          />
        </Field>
        <Field
          label="Company type"
          required
          error={companyTypeError || (touched && !draft.companyType && 'Select the company type.')}
        >
          <Select
            id={fieldId('companyType')}
            value={draft.companyType}
            invalid={Boolean(companyTypeError) || (touched && !draft.companyType)}
            onChange={(e) => set('companyType', e.target.value)}
          >
            <option value="">Select…</option>
            {COMPANY_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field
        label="Tax identification number (TIN)"
        htmlFor={fieldId('taxId')}
        required
        error={
          taxIdError ||
          (touched && draft.taxId.trim().length < 3 && 'Enter the organisation’s TIN.')
        }
      >
        <Input
          id={fieldId('taxId')}
          invalid={Boolean(taxIdError) || (touched && draft.taxId.trim().length < 3)}
          value={draft.taxId}
          onChange={(e) => set('taxId', e.target.value)}
          placeholder="12345678-0001"
        />
      </Field>
      <Field label="CAC certificate or registration document" optional>
        {draft.cacDocumentUrl ? (
          <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3">
            <Paperclip className="h-4 w-4 text-emerald-700" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-emerald-900">
              {draft.cacDocumentName || 'Document attached'}
            </span>
            <button
              type="button"
              aria-label="Remove document"
              onClick={() => {
                set('cacDocumentUrl', '');
                set('cacDocumentName', '');
              }}
            >
              <Trash2 className="h-4 w-4 text-emerald-800" />
            </button>
          </div>
        ) : (
          <>
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,image/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void attach(file);
              }}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm font-medium text-slate-600"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Paperclip className="h-4 w-4" />
              )}
              {uploading ? 'Uploading…' : 'Attach PDF or image'}
            </button>
          </>
        )}
      </Field>
    </div>
  );
}

function RegistrarStep({
  draft,
  set,
  touched,
  fieldErrors,
}: {
  draft: Draft;
  set: Setter;
  touched: boolean;
  fieldErrors: RegistrationFieldErrors;
}) {
  return (
    <div className="space-y-5">
      <Callout tone="info">
        Use the details of the registrar or authorised representative responsible for the corporate
        account.
      </Callout>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="First name"
          htmlFor={fieldId('registrarFirstName')}
          required
          error={
            fieldErrors.registrarFirstName ||
            (touched && !draft.registrarFirstName.trim() && 'Enter a first name.')
          }
        >
          <Input
            id={fieldId('registrarFirstName')}
            invalid={
              Boolean(fieldErrors.registrarFirstName) ||
              (touched && !draft.registrarFirstName.trim())
            }
            value={draft.registrarFirstName}
            onChange={(e) => set('registrarFirstName', e.target.value)}
          />
        </Field>
        <Field
          label="Last name"
          htmlFor={fieldId('registrarLastName')}
          required
          error={
            fieldErrors.registrarLastName ||
            (touched && !draft.registrarLastName.trim() && 'Enter a last name.')
          }
        >
          <Input
            id={fieldId('registrarLastName')}
            invalid={
              Boolean(fieldErrors.registrarLastName) || (touched && !draft.registrarLastName.trim())
            }
            value={draft.registrarLastName}
            onChange={(e) => set('registrarLastName', e.target.value)}
          />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Date of birth"
          htmlFor={fieldId('registrarDateOfBirth')}
          required
          error={
            fieldErrors.registrarDateOfBirth ||
            (touched &&
              !isAdultDate(draft.registrarDateOfBirth) &&
              'The registrar must be at least 18 years old.')
          }
        >
          <Input
            id={fieldId('registrarDateOfBirth')}
            type="date"
            invalid={
              Boolean(fieldErrors.registrarDateOfBirth) ||
              (touched && !isAdultDate(draft.registrarDateOfBirth))
            }
            max={latestAdultDate()}
            value={draft.registrarDateOfBirth}
            onChange={(e) => set('registrarDateOfBirth', e.target.value)}
          />
        </Field>
        <Field
          label="Gender"
          required
          error={
            fieldErrors.registrarGender || (touched && !draft.registrarGender && 'Select gender.')
          }
        >
          <Select
            id={fieldId('registrarGender')}
            invalid={Boolean(fieldErrors.registrarGender) || (touched && !draft.registrarGender)}
            value={draft.registrarGender}
            onChange={(e) => set('registrarGender', e.target.value)}
          >
            <option value="">Select…</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </Select>
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="BVN"
          htmlFor={fieldId('bvn')}
          required
          error={
            fieldErrors.bvn || (touched && !/^\d{11}$/.test(draft.bvn) && 'BVN must be 11 digits.')
          }
        >
          <Input
            id={fieldId('bvn')}
            invalid={Boolean(fieldErrors.bvn) || (touched && !/^\d{11}$/.test(draft.bvn))}
            inputMode="numeric"
            autoComplete="off"
            value={draft.bvn}
            onChange={(e) => set('bvn', e.target.value.replace(/\D/g, '').slice(0, 11))}
          />
        </Field>
        <Field
          label="NIN"
          htmlFor={fieldId('nin')}
          required
          error={
            fieldErrors.nin || (touched && !/^\d{11}$/.test(draft.nin) && 'NIN must be 11 digits.')
          }
        >
          <Input
            id={fieldId('nin')}
            invalid={Boolean(fieldErrors.nin) || (touched && !/^\d{11}$/.test(draft.nin))}
            inputMode="numeric"
            autoComplete="off"
            value={draft.nin}
            onChange={(e) => set('nin', e.target.value.replace(/\D/g, '').slice(0, 11))}
          />
        </Field>
      </div>
    </div>
  );
}

function PinStep({
  value,
  set,
  touched,
  confirm,
  expected,
  serverError,
}: {
  value: string;
  set: (value: string) => void;
  touched: boolean;
  confirm: boolean;
  expected?: string;
  serverError?: string;
}) {
  const bad = !/^\d{4}$/.test(value) || (confirm && value !== expected);
  const error =
    serverError ||
    (touched && bad
      ? confirm && /^\d{4}$/.test(value)
        ? 'The PINs do not match.'
        : 'Enter exactly four digits.'
      : null);

  return (
    <div className="mx-auto max-w-md py-4 text-center">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-700 shadow-sm ring-1 ring-blue-100">
        {confirm ? <CheckCircle2 className="h-8 w-8" /> : <KeyRound className="h-8 w-8" />}
      </span>
      <h3 className="mt-5 text-xl font-bold text-navy-900">
        {confirm ? 'Confirm your transaction PIN' : 'Create your transaction PIN'}
      </h3>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-600">
        {confirm
          ? 'Enter the same four digits again to make sure you remember them.'
          : 'Choose four digits you can remember. You will use this PIN to approve transactions.'}
      </p>

      <div className="mt-8">
        <label
          className="relative mx-auto block w-fit cursor-text rounded-2xl transition focus-within:ring-2 focus-within:ring-blue-500 focus-within:ring-offset-2"
          aria-label={confirm ? 'Confirm transaction PIN' : 'Transaction PIN'}
        >
          <input
            id={!confirm ? fieldId('transactionPin') : undefined}
            autoFocus
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={4}
            value={value}
            onChange={(event) => set(event.target.value.replace(/\D/g, '').slice(0, 4))}
            className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
          />
          <span className="flex gap-3 rounded-2xl p-2">
            {[0, 1, 2, 3].map((index) => (
              <span
                key={index}
                aria-hidden
                className={`flex h-16 w-14 items-center justify-center rounded-xl border-2 bg-white text-2xl font-bold shadow-sm transition sm:w-16 ${
                  value[index]
                    ? 'border-blue-500 text-blue-700'
                    : error
                      ? 'border-red-300'
                      : 'border-slate-200'
                }`}
              >
                {value[index] ? '•' : ''}
              </span>
            ))}
          </span>
        </label>
        {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}
      </div>

      <div className="mx-auto mt-7 flex max-w-sm items-start gap-3 rounded-xl bg-slate-50 px-4 py-3 text-left">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <p className="text-xs leading-relaxed text-slate-600">
          Never share this PIN with anyone. Rendi staff will never ask you for it.
        </p>
      </div>
    </div>
  );
}

function ModalFrame({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
    >
      {children}
    </div>
  );
}

function StepIcon({ step }: { step: number }) {
  const Icon = [Building2, MapPin, FileCheck2, UserRound, KeyRound, ShieldCheck][step];
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
      <Icon className="h-5 w-5" />
    </span>
  );
}
