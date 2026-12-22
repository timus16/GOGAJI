import { useState } from "react";
import { api } from "~/lib/api-client";
import { DISPLAY_PRICES } from "~/lib/pricing";

export interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_subscription_id?: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
}

export interface RazorpayOptions {
  key: string;
  order_id?: string;
  subscription_id?: string;
  amount?: number;
  currency?: string;
  name: string;
  description: string;
  prefill?: { name?: string; email?: string };
  theme?: { color?: string };
  handler: (response: RazorpayResponse) => void;
  modal?: { ondismiss?: () => void };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

export interface CheckoutPurchase {
  chartSummary: string;
  conditions: string;
  reading: string;
  wallpaperPrompt: string;
  image?: { dataUrl: string; mime: string; width: number; height: number };
  presetId?: string;
  focusAreas?: string[];
  sku?: "standard" | "yantra";
}

export interface RazorpayCheckoutProps {
  purchase: CheckoutPurchase;
  deviceId?: string;
  email?: string;
  name?: string;
  label?: string;
}

let scriptPromise: Promise<void> | null = null;

export function loadRazorpayCheckout(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Payment is unavailable"));
  if (window.Razorpay) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.dataset.razorpay = "checkout";
      script.onload = () => resolve();
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error("The payment window could not be loaded"));
      };
      document.body.appendChild(script);
    });
  }
  return scriptPromise;
}

export function RazorpayCheckout({
  purchase,
  deviceId,
  email,
  name,
  label,
}: RazorpayCheckoutProps) {
  const [busy, setBusy] = useState<"idle" | "creating" | "verifying">("idle");
  const [orderPrice, setOrderPrice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [unlockedUrl, setUnlockedUrl] = useState<string | null>(null);
  const displayPrice = orderPrice ?? DISPLAY_PRICES[purchase.sku ?? "standard"];
  const buttonLabel = label ?? `Unlock this wallpaper - ${displayPrice}`;

  const start = async () => {
    setError(null);
    setNotice(null);
    setOrderPrice(null);
    setBusy("creating");
    try {
      const response = await api.post("/api/payment/create-order", { wallpaperData: purchase, deviceId, sku: purchase.sku ?? "standard" });
      if (response.error) throw new Error(response.error);
      const order = (await response.json()) as {
        orderId?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
        wallpaperToken?: string;
        price?: string;
      };
      const orderId = order.orderId ?? order.order_id;
      if (!orderId || !order.keyId || !order.amount || !order.currency || !order.wallpaperToken) {
        throw new Error("The payment order could not be created");
      }
      if (typeof order.price === "string" && order.price.trim()) {
        setOrderPrice(order.price);
      }
      await loadRazorpayCheckout();
      if (!window.Razorpay) throw new Error("The payment window could not be loaded");
      const razorpay = new window.Razorpay({
        key: order.keyId,
        order_id: orderId,
        amount: order.amount,
        currency: order.currency,
        name: "Nakshatra Canvas",
        description: "Vedic wallpaper unlock",
        prefill: { email, name },
        theme: { color: "#e8b566" },
        handler: async (payment) => {
          setBusy("verifying");
          try {
            const verify = await api.post("/api/payment/verify", {
              razorpay_payment_id: payment.razorpay_payment_id,
              razorpay_order_id: payment.razorpay_order_id ?? orderId,
              razorpay_signature: payment.razorpay_signature,
              wallpaperToken: order.wallpaperToken,
            });
            if (verify.error) throw new Error(verify.error);
            const result = (await verify.json()) as { success?: boolean; error?: string; wallpaperUrl?: string };
            if (!result.success || !result.wallpaperUrl) {
              throw new Error(result.error ?? "Payment could not be verified");
            }
            setUnlockedUrl(result.wallpaperUrl);
            setNotice("Payment verified - your wallpaper is unlocked.");
          } catch (verifyError) {
            setError(verifyError instanceof Error ? verifyError.message : "Payment could not be verified");
          } finally {
            setBusy("idle");
          }
        },
        modal: {
          ondismiss: () => {
            setBusy("idle");
            setNotice("Payment cancelled.");
          },
        },
      });
      razorpay.open();
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : "Payment could not be started");
      setBusy("idle");
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={start}
        disabled={busy !== "idle"}
        className="rounded border border-gold/40 bg-gold/10 px-4 py-2 text-sm text-gold transition hover:bg-gold/20 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy === "creating" ? "Creating order..." : busy === "verifying" ? "Verifying..." : buttonLabel}
      </button>
      {unlockedUrl ? (
        <a href={unlockedUrl} className="block text-sm text-gold underline">
          Open your wallpaper
        </a>
      ) : null}
      {notice ? <p className="text-xs text-neutral-400">{notice}</p> : null}
      {error ? (
        <p className="rounded border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">{error}</p>
      ) : null}
    </div>
  );
}