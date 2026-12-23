import { useEffect, useState } from "react";
import { Check, CheckCircle2, Copy, ExternalLink, Loader2, QrCode, X } from "lucide-react";
import QRCode from "qrcode";
import { api } from "~/lib/api-client";
import { DISPLAY_PRICES } from "~/lib/pricing";

export type CheckoutSku =
  | "standard"
  | "chart_hd"
  | "yantra"
  | "child_glass"
  | "deity_mantra"
  | "regional_toggle"
  | "regional_pack"
  | "master_engine"
  | "samudrika_report";

export interface CheckoutPurchase {
  chartSummary: string;
  conditions: string;
  reading: string;
  wallpaperPrompt: string;
  image?: { dataUrl: string; mime: string; width: number; height: number };
  presetId?: string;
  focusAreas?: string[];
  sku?: CheckoutSku;
}

export interface UpiCheckoutProps {
  purchase: CheckoutPurchase;
  deviceId?: string;
  email?: string;
  name?: string;
  label?: string;
  className?: string;
  successTitle?: string;
  successActionLabel?: string;
  hideDefaultLink?: boolean;
  onUnlocked?: (wallpaperUrl: string, orderToken: string) => void;
}

interface UpiOrderState {
  orderRef: string;
  wallpaperToken: string;
  amountRupees: number;
  price: string;
  merchantVpa: string;
  merchantName: string;
  upiUri: string;
  sku: CheckoutSku;
}

export const MERCHANT_UPI_ID =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_UPI_MERCHANT_VPA) ||
  "BHARATPE.9G0Q0D1J2B475837@unitype";

export const MERCHANT_UPI_NAME =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_UPI_MERCHANT_NAME) ||
  "Nakshatra Canvas";

export function buildClientUpiUri(amountRupees: number, orderRef: string, note: string): string {
  const params = new URLSearchParams({
    pa: MERCHANT_UPI_ID,
    pn: MERCHANT_UPI_NAME,
    am: amountRupees.toFixed(2),
    cu: "INR",
    tr: orderRef,
    tn: note.slice(0, 60),
  });
  return `upi://pay?${params.toString()}`;
}

export function UpiQrCanvas({ uri, size = 220 }: { uri: string; size?: number }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(uri, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: size,
      color: { dark: "#0a0a0a", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [uri, size]);

  if (!dataUrl) {
    return (
      <div
        className="mx-auto flex items-center justify-center rounded-xl bg-white/90 text-xs text-neutral-600"
        style={{ width: size, height: size }}
      >
        Generating QR…
      </div>
    );
  }
  return (
    <img
      src={dataUrl}
      width={size}
      height={size}
      alt="UPI payment QR code for Nakshatra Canvas"
      className="mx-auto rounded-xl bg-white p-1.5 shadow-lg"
    />
  );
}

export function UpiCheckout({
  purchase,
  deviceId,
  label,
  className,
  successTitle,
  successActionLabel,
  hideDefaultLink,
  onUnlocked,
}: UpiCheckoutProps) {
  const sku: CheckoutSku = purchase.sku ?? "standard";
  const displayPrice = DISPLAY_PRICES[sku];
  const buttonLabel = label ?? `Pay via UPI — ${displayPrice}`;

  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<UpiOrderState | null>(null);
  const [copied, setCopied] = useState(false);
  const [unlockedUrl, setUnlockedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Automatic status polling for zero-UTR confirmation once gateway webhook settles the order
  useEffect(() => {
    if (!order || unlockedUrl) return;
    let active = true;
    const timer = setInterval(() => {
      void (async () => {
        try {
          const res = await fetch(
            `/api/payment/upi/status?token=${encodeURIComponent(order.wallpaperToken)}`,
            { credentials: "include", headers: { Accept: "application/json" } },
          );
          if (!res.ok || !active) return;
          const data = (await res.json()) as { paid?: boolean; wallpaperUrl?: string | null };
          if (data.paid && data.wallpaperUrl && active) {
            setUnlockedUrl(data.wallpaperUrl);
            onUnlocked?.(data.wallpaperUrl, order.wallpaperToken);
          }
        } catch {
          // Keep polling quietly without disrupting checkout
        }
      })();
    }, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [order, unlockedUrl, onUnlocked]);

  const startCheckout = async () => {
    setError(null);
    setUnlockedUrl(null);
    setBusy(true);
    try {
      const response = await api.post("/api/payment/upi/create", {
        wallpaperData: { ...purchase, sku },
        deviceId,
        sku,
      });
      const data = (await response.json()) as Partial<UpiOrderState> & { error?: string };
      if (!response.ok || data.error || !data.orderRef || !data.wallpaperToken || !data.upiUri) {
        throw new Error(data.error ?? "Could not start UPI checkout. Please try again.");
      }
      const fallbackRupees = Number.parseInt(displayPrice.replace(/[^\d]/g, ""), 10) || 99;
      setOrder({
        orderRef: data.orderRef,
        wallpaperToken: data.wallpaperToken,
        amountRupees: data.amountRupees ?? fallbackRupees,
        price: data.price ?? displayPrice,
        merchantVpa: data.merchantVpa ?? MERCHANT_UPI_ID,
        merchantName: data.merchantName ?? MERCHANT_UPI_NAME,
        upiUri: data.upiUri,
        sku,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start UPI checkout.");
    } finally {
      setBusy(false);
    }
  };

  const copyVpa = async () => {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.merchantVpa);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={() => void startCheckout()}
        disabled={busy}
        className={
          className ??
          "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-5 py-3 text-sm font-semibold text-void shadow-lg transition hover:from-gold-light hover:to-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 disabled:cursor-not-allowed disabled:opacity-60"
        }
      >
        <QrCode size={16} aria-hidden="true" />
        <span>{busy ? "Preparing UPI QR…" : buttonLabel}</span>
      </button>

      {error && !order ? (
        <p
          role="alert"
          className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100"
        >
          {error}
        </p>
      ) : null}

      {order ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upi-checkout-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-gold/30 bg-[#090c14] p-5 shadow-2xl sm:p-6">
            <button
              type="button"
              onClick={() => {
                setOrder(null);
                setError(null);
              }}
              aria-label="Close UPI checkout"
              className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-mute transition hover:border-gold/40 hover:text-bone"
            >
              <X size={16} />
            </button>

            <p className="text-xs font-medium tracking-wide text-gold">Direct UPI · 0% Fee · Auto-Check</p>
            <h3 id="upi-checkout-title" className="display mt-1 text-xl text-bone">
              Scan &amp; pay {order.price}
            </h3>
            <p className="mt-1 text-xs text-mute">
              Use PhonePe, Google Pay, Paytm, BHIM, or BharatPe. Order ref:{" "}
              <span className="font-mono text-bone">{order.orderRef}</span>
            </p>

            {unlockedUrl ? (
              <div className="mt-5 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-5 text-center">
                <CheckCircle2 size={32} className="mx-auto text-emerald-300" aria-hidden="true" />
                <p className="mt-2 text-sm font-medium text-emerald-100">
                  {successTitle ?? "Payment confirmed — unlocked!"}
                </p>
                {hideDefaultLink ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOrder(null);
                      setError(null);
                    }}
                    className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 text-sm font-semibold text-void"
                  >
                    {successActionLabel ?? "Continue →"}
                  </button>
                ) : (
                  <a
                    href={unlockedUrl}
                    className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 text-sm font-semibold text-void"
                  >
                    {successActionLabel ?? "Open HD wallpaper →"}
                  </a>
                )}
              </div>
            ) : (
              <>
                <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center">
                  <UpiQrCanvas uri={order.upiUri} size={212} />
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-gold/20 bg-void/80 px-3 py-2 text-left">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wider text-mute">
                        Merchant UPI ID
                      </p>
                      <p className="truncate font-mono text-xs text-bone">{order.merchantVpa}</p>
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
                    href={order.upiUri}
                    className="mt-3 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-gold/40 bg-gold/10 px-4 text-sm font-medium text-gold transition hover:bg-gold/20"
                  >
                    <ExternalLink size={15} aria-hidden="true" />
                    <span>Open in UPI app ({order.price})</span>
                  </a>
                </div>

                <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-gold/20 bg-gold/[0.05] px-3.5 py-2.5 text-xs text-bone">
                  <Loader2 size={14} className="shrink-0 animate-spin text-gold" aria-hidden="true" />
                  <span>
                    No UTR typing needed — waiting for automatic confirmation from your payment
                    webhook.
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
