'use client';

/**
 * Paystack inline checkout, kept on the community Billing page.
 *
 * The API has already created the deposit and returned only a public key and
 * a short-lived access code — nothing here can set the amount or the status.
 * Paystack calls us back with the reference, which we hand to our own API to
 * verify against Paystack before anything is settled.
 */

import { useEffect, useState } from 'react';
import { CreditCard } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import { useToast } from '@/components/providers/toast-provider';

const PAYSTACK_INLINE_SCRIPT = 'https://js.paystack.co/v1/inline.js';

/**
 * The v1 inline.js script exposes a singleton `window.PaystackPop`, not a
 * constructor. Its API is `setup(config)` followed by `openIframe()`, and the
 * config names the already-initialized transaction as `ref`.
 */
type PaystackCheckout = {
  openIframe: () => void;
};

type PaystackPop = {
  /** `setup` returns the Inline instance that owns `openIframe`. */
  setup: (config: {
    key: string;
    ref: string;
    email?: string;
    amount: number;
    currency: string;
    callback: (response: { reference?: string }) => void;
    onClose: () => void;
  }) => PaystackCheckout;
};

declare global {
  interface Window {
    PaystackPop?: PaystackPop;
  }
}

function loadPaystack(): Promise<PaystackPop | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.PaystackPop) return Promise.resolve(window.PaystackPop);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${PAYSTACK_INLINE_SCRIPT}"]`,
    );
    const script = existing ?? document.createElement('script');
    script.src = PAYSTACK_INLINE_SCRIPT;
    script.async = true;
    script.onload = () => resolve(window.PaystackPop ?? null);
    script.onerror = () => resolve(null);
    if (!existing) document.body.appendChild(script);
  });
}

export function PaystackInlineCheckout({
  publicKey,
  reference,
  amount,
  currencyCode,
  email,
  onClose,
  onSuccess,
  verifying,
}: {
  publicKey: string;
  reference: string;
  amount: string;
  currencyCode: string;
  email?: string;
  onClose: () => void;
  onSuccess: (reference: string) => void;
  verifying: boolean;
}) {
  const { toast } = useToast();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadPaystack().then((Paystack) => {
      if (!cancelled) setReady(Boolean(Paystack));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const pay = () => {
    const Paystack = window.PaystackPop;
    if (!Paystack) {
      toast('Could not load Paystack', 'error', 'Check your connection and try again.');
      return;
    }
    // `key` is the public key Paystack itself publishes for browser use.
    // `ref` is the transaction the API created at checkout, so the amount
    // and the currency are fixed by that initialization — nothing here can
    // change what the officer is charged.
    const checkout = Paystack.setup({
      key: publicKey,
      ref: reference,
      ...(email ? { email } : {}),
      // inline.js validates amount as an integer in minor units (kobo).
      amount: Math.round(Number(amount) * 100),
      currency: currencyCode,
      onClose: () => undefined,
      callback: (response: { reference?: string }) => {
        if (response?.reference) onSuccess(response.reference);
      },
    });
    checkout.openIframe();
  };

  return (
    <Modal
      open
      onClose={verifying ? () => undefined : onClose}
      title="Approve payment"
      description={`${Number(amount).toLocaleString()} ${currencyCode} — pay by card or transfer`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={verifying}>
            Cancel
          </Button>
          <Button onClick={pay} disabled={!ready || verifying} loading={verifying}>
            {verifying ? 'Approving…' : 'Pay now'}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm leading-relaxed text-slate-600">
        <p className="flex items-start gap-2">
          <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          Paystack opens securely inside this page. Your payment funds the community wallet, and
          the invoice settles here once the payment is confirmed.
        </p>
        {email && <p className="text-[12px] text-slate-500">Receipt sent to {email}.</p>}
        {!ready && <p className="text-[12px] text-slate-500">Loading the secure checkout…</p>}
      </div>
    </Modal>
  );
}
