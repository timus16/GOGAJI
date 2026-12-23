import { useState } from "react";
import { Check, Copy, ExternalLink, QrCode, X } from "lucide-react";
import { buildClientUpiUri, MERCHANT_UPI_ID, UpiQrCanvas } from "~/components/UpiCheckout";

export type SubscriptionCheckoutPlanId = "sadhaka_monthly" | "pro_monthly" | "sadhaka_yearly";

export interface SubscriptionCheckoutProps {
  planId: SubscriptionCheckoutPlanId;
  planName: string;
  priceLabel: string;
  label?: string;
  email?: string;
  name?: string;
  disabled?: boolean;
  highlight?: boolean;
  onActivated?: () => void;
}

const PLAN_AMOUNT_INR: Record<SubscriptionCheckoutPlanId, number> = {
  sadhaka_monthly: 199,
  pro_monthly: 499,
  sadhaka_yearly: 1799,
};

export function SubscriptionCheckout({
  planId,
  planName,
  priceLabel,
  label,
  disabled,
  highlight,
}: SubscriptionCheckoutProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const amount = PLAN_AMOUNT_INR[planId];
  const ref = `SUB_${planId.slice(0, 6).toUpperCase()}`;
  const upiUri = buildClientUpiUri(amount, ref, `${planName} plan`);
  const buttonLabel = label ?? `Pay via UPI — ${priceLabel}`;

  const copyVpa = async () => {
    try {
      await navigator.clipboard.writeText(MERCHANT_UPI_ID);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className={
          highlight
            ? "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2.5 text-sm font-semibold text-void transition hover:from-gold-light hover:to-gold disabled:cursor-not-allowed disabled:opacity-60"
            : "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-sm font-medium text-gold transition hover:bg-gold/20 disabled:cursor-not-allowed disabled:opacity-60"
        }
      >
        <QrCode size={15} aria-hidden="true" />
        <span>{buttonLabel}</span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${planName} UPI payment`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-gold/30 bg-[#090c14] p-5 text-left shadow-2xl sm:p-6">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close UPI plan dialog"
              className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-mute hover:border-gold/40 hover:text-bone"
            >
              <X size={16} />
            </button>
            <p className="text-xs font-medium text-gold">Direct UPI Plan Activation</p>
            <h3 className="display mt-1 text-xl text-bone">
              {planName} — {priceLabel}
            </h3>
            <p className="mt-1 text-xs text-mute">
              Scan to pay ₹{amount} directly via UPI with 0% gateway fee. No UTR typing needed —
              plan activation completes automatically once your connected UPI webhook confirms the
              payment.
            </p>
            <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center">
              <UpiQrCanvas uri={upiUri} size={200} />
              <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-gold/20 bg-void/80 px-3 py-2 text-left">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-mute">Merchant UPI ID</p>
                  <p className="truncate font-mono text-xs text-bone">{MERCHANT_UPI_ID}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyVpa()}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-md border border-gold/30 bg-gold/10 px-2.5 text-xs text-gold hover:bg-gold/20"
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <a
                href={upiUri}
                className="mt-3 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-gold/40 bg-gold/10 px-4 text-sm font-medium text-gold hover:bg-gold/20"
              >
                <ExternalLink size={15} aria-hidden="true" />
                <span>Open in UPI app (₹{amount})</span>
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
