import { useEffect, useState } from "react";
import { Check, CheckCircle2, Copy, ExternalLink, Loader2, Wallet, X } from "lucide-react";
import { UpiQrCanvas } from "~/components/UpiCheckout";
import { WALLET_PACK_DISPLAY_LIST } from "~/lib/pricing";

export type WalletPackId = (typeof WALLET_PACK_DISPLAY_LIST)[number]["id"];

export interface LedgerEntry {
  id: string;
  amount: number;
  type: string;
  referenceId: string | null;
  created_at: string;
}

interface TopupOrder {
  orderRef: string;
  packId: WalletPackId;
  packName: string;
  credits: number;
  amountRupees: number;
  price: string;
  merchantVpa: string;
  merchantName: string;
  upiUri: string;
}

interface WalletTopupModalProps {
  open: boolean;
  credits: number;
  ledger: LedgerEntry[];
  onClose: () => void;
  onCredited: (newBalance: number) => void;
}

function formatLedgerType(raw: string): string {
  if (raw === "jyotisha_chat_q") return "Jyotiṣa question";
  if (raw === "jyotisha_chat_refund") return "Auto-refund (offline fallback)";
  if (raw.startsWith("wallet_topup:")) return "UPI wallet top-up";
  return raw;
}

export function WalletTopupModal({
  open,
  credits,
  ledger,
  onClose,
  onCredited,
}: WalletTopupModalProps) {
  const [selectedPack, setSelectedPack] = useState<WalletPackId>("sadhaka_49");
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<TopupOrder | null>(null);
  const [confirmedCredits, setConfirmedCredits] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setOrder(null);
      setConfirmedCredits(null);
      setError(null);
      setCopied(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !order || confirmedCredits !== null) return;
    let active = true;
    const timer = setInterval(() => {
      void (async () => {
        try {
          const res = await fetch(
            `/api/wallet/topup/status?orderRef=${encodeURIComponent(order.orderRef)}`,
            { credentials: "include", headers: { Accept: "application/json" } },
          );
          if (!res.ok || !active) return;
          const data = (await res.json()) as {
            paid?: boolean;
            credits?: number;
            creditsGranted?: number;
          };
          if (data.paid && active) {
            const nextBal = typeof data.credits === "number" ? data.credits : credits + order.credits;
            setConfirmedCredits(data.creditsGranted ?? order.credits);
            onCredited(nextBal);
          }
        } catch {
          // Continue polling quietly until webhook settles
        }
      })();
    }, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [open, order, confirmedCredits, credits, onCredited]);

  if (!open) return null;

  const startTopup = async (packId: WalletPackId) => {
    setError(null);
    setConfirmedCredits(null);
    setBusy(true);
    try {
      const res = await fetch("/api/wallet/topup/create", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packId }),
      });
      const data = (await res.json()) as Partial<TopupOrder> & { error?: string };
      if (!res.ok || data.error || !data.orderRef || !data.upiUri) {
        throw new Error(data.error ?? "Could not start wallet top-up.");
      }
      setOrder({
        orderRef: data.orderRef,
        packId,
        packName: data.packName ?? packId,
        credits: data.credits ?? 5,
        amountRupees: data.amountRupees ?? 29,
        price: data.price ?? "₹29",
        merchantVpa: data.merchantVpa ?? "",
        merchantName: data.merchantName ?? "Nakshatra Canvas",
        upiUri: data.upiUri,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start wallet top-up.");
    } finally {
      setBusy(false);
    }
  };

  const copyVpa = async () => {
    if (!order?.merchantVpa) return;
    try {
      await navigator.clipboard.writeText(order.merchantVpa);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-gold/25 bg-[#090c14] p-5 shadow-2xl sm:p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close wallet"
          className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-mute transition-colors hover:border-gold/40 hover:text-bone"
        >
          <X size={16} />
        </button>

        <div className="flex items-center gap-2 text-xs text-gold">
          <Wallet size={14} aria-hidden="true" />
          <span>Direct UPI QR · 0% fee · No UTR needed</span>
        </div>
        <h2 id="wallet-modal-title" className="display mt-1.5 text-2xl text-bone">
          Jyotiṣa Credit Wallet
        </h2>
        <p className="mt-1 text-sm text-mute">
          Current balance:{" "}
          <span className="font-mono tabular-nums text-bone">{credits} credits</span>
          <span className="mx-1.5 text-mute/60" aria-hidden="true">·</span>
          <span>1 credit = 1 live AI answer (auto-refunded if offline)</span>
        </p>

        {confirmedCredits !== null ? (
          <div className="mt-6 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-6 text-center">
            <CheckCircle2 size={32} className="mx-auto text-emerald-300" aria-hidden="true" />
            <p className="mt-2.5 text-base font-medium text-emerald-100">
              +{confirmedCredits} credits added to your wallet
            </p>
            <p className="mt-1 text-xs text-mute">
              Updated balance: <span className="font-mono tabular-nums text-bone">{credits}</span> credits
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-gold to-gold-deep px-5 text-sm font-medium text-void"
            >
              Continue chatting
            </button>
          </div>
        ) : order ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-center">
              <p className="text-xs text-mute">
                {order.packName} · <span className="font-mono tabular-nums text-bone">{order.credits} credits</span> · Order{" "}
                <span className="font-mono text-bone">{order.orderRef}</span>
              </p>
              <div className="mt-3">
                <UpiQrCanvas uri={order.upiUri} size={208} />
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-gold/20 bg-void/80 px-3 py-2 text-left">
                <div className="min-w-0">
                  <p className="text-[11px] text-mute">Merchant UPI ID</p>
                  <p className="truncate font-mono text-xs text-bone">{order.merchantVpa}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyVpa()}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-md border border-gold/30 bg-gold/10 px-2.5 text-xs text-gold hover:bg-gold/20"
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <a
                href={order.upiUri}
                className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-gold/40 bg-gold/10 px-4 text-sm font-medium text-gold transition-colors hover:bg-gold/20"
              >
                <ExternalLink size={15} aria-hidden="true" />
                <span>Open in UPI app ({order.price})</span>
              </a>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl border border-gold/20 bg-gold/[0.05] px-3.5 py-2.5 text-xs text-bone">
              <Loader2 size={14} className="shrink-0 animate-spin text-gold" aria-hidden="true" />
              <span>Checking payment automatically every 4 seconds — credits unlock on confirmation.</span>
            </div>
            <button
              type="button"
              onClick={() => setOrder(null)}
              className="w-full py-2 text-xs text-mute transition-colors hover:text-bone"
            >
              Choose a different pack
            </button>
          </div>
        ) : (
          <>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {WALLET_PACK_DISPLAY_LIST.map((pack) => {
                const active = selectedPack === pack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => setSelectedPack(pack.id)}
                    aria-pressed={active}
                    className={`flex flex-col rounded-xl border p-4 text-left transition-colors ${
                      active
                        ? "border-gold bg-gold/10"
                        : "border-white/10 bg-white/[0.02] hover:border-gold/40"
                    }`}
                  >
                    <div className="text-xs text-gold">{pack.featured ? "Most popular" : pack.name}</div>
                    <div className="display mt-1 font-mono tabular-nums text-2xl text-bone">{pack.price}</div>
                    <div className="mt-1 text-sm font-medium text-bone tabular-nums">
                      {pack.credits} credits
                    </div>
                    <div className="mt-0.5 text-xs text-mute">{pack.perQuestion}</div>
                  </button>
                );
              })}
            </div>

            {error ? (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100"
              >
                {error}
              </p>
            ) : null}

            <button
              type="button"
              onClick={() => void startTopup(selectedPack)}
              disabled={busy}
              className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-gold to-gold-deep px-5 text-sm font-semibold text-void transition-colors hover:from-gold-light hover:to-gold disabled:opacity-60"
            >
              {busy
                ? "Preparing UPI QR…"
                : `Top up ${WALLET_PACK_DISPLAY_LIST.find((p) => p.id === selectedPack)?.price ?? "₹49"} via UPI`}
            </button>

            {ledger.length > 0 ? (
              <div className="mt-6 border-t border-white/10 pt-4">
                <h3 className="text-xs font-medium text-mute">Recent credit activity</h3>
                <ul className="mt-2.5 divide-y divide-white/5">
                  {ledger.slice(0, 6).map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                      <span className="truncate text-bone/90">{formatLedgerType(item.type)}</span>
                      <span
                        className={`shrink-0 font-mono tabular-nums ${
                          item.amount >= 0 ? "text-emerald-300" : "text-mute"
                        }`}
                      >
                        {item.amount >= 0 ? `+${item.amount}` : item.amount}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
