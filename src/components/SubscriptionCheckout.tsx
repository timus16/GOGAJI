import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { api } from "~/lib/api-client";
import { loadRazorpayCheckout } from "~/components/RazorpayCheckout";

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

export function SubscriptionCheckout({
  planId,
  planName,
  priceLabel,
  label,
  email,
  name,
  disabled,
  highlight,
  onActivated,
}: SubscriptionCheckoutProps) {
  const [busy, setBusy] = useState<"idle" | "creating" | "verifying">("idle");
  const [authNeeded, setAuthNeeded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const buttonLabel = label ?? `Subscribe — ${priceLabel}`;

  const start = async () => {
    setError(null);
    setNotice(null);
    setAuthNeeded(false);
    setBusy("creating");
    try {
      const response = await api.post("/api/subscription/create", { planId });
      if (response.status === 401) {
        setAuthNeeded(true);
        setBusy("idle");
        return;
      }
      const data = (await response.json()) as {
        subscriptionId?: string;
        keyId?: string;
        planName?: string;
        price?: string;
        error?: string;
      };
      if (!response.ok || data.error || !data.subscriptionId || !data.keyId) {
        throw new Error(data.error ?? "Subscription could not be started");
      }

      await loadRazorpayCheckout();
      if (!window.Razorpay) throw new Error("The payment window could not be loaded");

      const razorpay = new window.Razorpay({
        key: data.keyId,
        subscription_id: data.subscriptionId,
        name: "Nakshatra Canvas",
        description: `${data.planName ?? planName} subscription (${data.price ?? priceLabel})`,
        prefill: { email, name },
        theme: { color: "#e8b566" },
        handler: async (payment) => {
          setBusy("verifying");
          try {
            const verify = await api.post("/api/subscription/verify", {
              razorpay_payment_id: payment.razorpay_payment_id,
              razorpay_subscription_id: payment.razorpay_subscription_id ?? data.subscriptionId,
              razorpay_signature: payment.razorpay_signature,
            });
            const result = (await verify.json()) as { success?: boolean; error?: string };
            if (!verify.ok || !result.success) {
              throw new Error(result.error ?? "Subscription could not be verified");
            }
            setNotice(`${planName} is now active.`);
            onActivated?.();
          } catch (verifyError) {
            setError(
              verifyError instanceof Error
                ? verifyError.message
                : "Subscription could not be verified",
            );
          } finally {
            setBusy("idle");
          }
        },
        modal: {
          ondismiss: () => {
            setBusy("idle");
            setNotice("Checkout cancelled.");
          },
        },
      });
      razorpay.open();
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : "Subscription could not be started");
      setBusy("idle");
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={start}
        disabled={disabled || busy !== "idle"}
        className={
          highlight
            ? "w-full rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2.5 text-sm font-medium text-void transition hover:from-gold-light hover:to-gold disabled:cursor-not-allowed disabled:opacity-60"
            : "w-full rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-sm font-medium text-gold transition hover:bg-gold/20 disabled:cursor-not-allowed disabled:opacity-60"
        }
      >
        {busy === "creating"
          ? "Preparing checkout..."
          : busy === "verifying"
            ? "Activating plan..."
            : buttonLabel}
      </button>
      {authNeeded ? (
        <p role="status" className="rounded-lg border border-gold/25 bg-gold/5 px-3 py-2 text-xs text-bone">
          Please{" "}
          <Link to="/account" className="text-gold underline underline-offset-2">
            sign in or create an account
          </Link>{" "}
          to start a subscription.
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="text-xs text-emerald-300">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
