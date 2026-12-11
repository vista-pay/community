'use client';

import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button, Field, Input, Modal, Segmented, Textarea } from '@/components/ui';
import { money } from '@/lib/format';
import type { Loan } from '@/types';

export function RejectLoanDialog({
  loan,
  onClose,
  onConfirm,
  loading,
}: {
  loan: Loan | null;
  onClose: () => void;
  onConfirm: (reason: string, reapplyAfter?: string) => void;
  loading?: boolean;
}) {
  if (!loan) return null;
  return (
    <RejectLoanDialogBody
      loan={loan}
      onClose={onClose}
      onConfirm={onConfirm}
      loading={loading}
    />
  );
}

function RejectLoanDialogBody({
  loan,
  onClose,
  onConfirm,
  loading,
}: {
  loan: Loan;
  onClose: () => void;
  onConfirm: (reason: string, reapplyAfter?: string) => void;
  loading?: boolean;
}) {
  const [reason, setReason] = useState('');
  const [timing, setTiming] = useState<'immediate' | 'date'>('immediate');
  const [day, setDay] = useState('');
  const [touched, setTouched] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const reasonInvalid = reason.trim().length < 5;
  const dateInvalid = timing === 'date' && (!day || day < today);

  const submit = () => {
    setTouched(true);
    if (reasonInvalid || dateInvalid) return;
    onConfirm(
      reason.trim(),
      timing === 'date' ? `${day}T00:00:00.000Z` : undefined,
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={
        <span className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          Reject this loan?
        </span>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="danger" loading={loading} onClick={submit}>
            Reject application
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm leading-relaxed text-slate-600">
        <p>
          {loan.borrower ?? 'The member'}&rsquo;s request for{' '}
          {money(loan.principal, loan.currencyCode)} will be declined. They are
          notified by email and in the app with the reason below.
        </p>

        <Field
          label="Reason"
          htmlFor="reject-reason"
          required
          hint="The member sees this. Say what would make a future application succeed."
          error={
            touched && reasonInvalid
              ? 'Enter a reason of at least 5 characters.'
              : null
          }
        >
          <Textarea
            id="reject-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            invalid={touched && reasonInvalid}
            placeholder="e.g. Savings history is too short for this amount — reapply after three more months of contributions."
          />
        </Field>

        <Field label="Can they apply again?" htmlFor="reject-timing" required>
          <Segmented
            label="Reapply timing"
            value={timing}
            onChange={setTiming}
            options={[
              { value: 'immediate', label: 'Immediately' },
              { value: 'date', label: 'After a date' },
            ]}
          />
        </Field>

        {timing === 'date' && (
          <Field
            label="Apply again from"
            htmlFor="reject-day"
            required
            error={touched && dateInvalid ? 'Choose today or a later date.' : null}
          >
            <Input
              id="reject-day"
              type="date"
              min={today}
              value={day}
              onChange={(e) => setDay(e.target.value)}
              invalid={touched && dateInvalid}
            />
          </Field>
        )}
      </div>
    </Modal>
  );
}
