import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Sparkles } from "lucide-react";
import { DISPLAY_PRICES, SUBSCRIPTION_DISPLAY_PLANS } from "~/lib/pricing";
import { SubscriptionCheckout } from "~/components/SubscriptionCheckout";

interface ActiveSubscriptionInfo {
  planId: string;
  planName: string;
  interval: "monthly" | "yearly";
  status: string;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  wallpapersUsed: number;
  wallpapersLimit: number;
  wallpapersRemaining: number;
  readingsUsed: number;
  readingsLimit: number;
  readingsRemaining: number;
}

interface SubscriptionStatusResponse {
  active: boolean;
  authenticated?: boolean;
  subscription: ActiveSubscriptionInfo | null;
}

export const Route = createFileRoute("/pricing")({
  component: PricingPage,
});

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function PricingPage() {
  const [status, setStatus] = useState<SubscriptionStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/subscription/status", {
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        setStatus({ active: false, authenticated: false, subscription: null });
        return;
      }
      const data = (await response.json()) as SubscriptionStatusResponse;
      setStatus(data);
    } catch {
      setStatus({ active: false, authenticated: false, subscription: null });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const activeSub = status?.active ? status.subscription : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 md:px-8">
      <header className="mx-auto max-w-3xl text-center">
        <p className="mono text-[11px] uppercase tracking-[0.22em] text-gold">
          Simple INR Pricing · Powered by Razorpay
        </p>
        <h1 className="display mt-3 text-4xl tracking-tight text-bone sm:text-5xl">
          Pay once or subscribe for monthly AI craft
        </h1>
        <p className="mt-4 text-base leading-relaxed text-mute">
          Deterministic SVG kundli charts, Vimśottarī daśā, rashifal, sky transit, match, and atlas
          always remain free. Pay only for HD AI artwork and deep AI interpretations.
        </p>
      </header>

      {!loading && activeSub ? (
        <section
          aria-label="Active subscription"
          className="mx-auto mt-8 max-w-3xl rounded-2xl border border-gold/35 bg-gold/10 p-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="mono text-[10px] uppercase tracking-widest text-gold">
                Current plan · {activeSub.status}
              </p>
              <h2 className="display mt-1 text-2xl text-bone">{activeSub.planName}</h2>
              <p className="mt-1 text-xs text-mute">
                Current period ends {formatDate(activeSub.currentPeriodEnd)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl border border-gold/20 bg-void/60 px-4 py-2.5">
                <p className="mono text-[10px] uppercase tracking-wider text-mute">Wallpapers left</p>
                <p className="mt-1 font-mono text-lg text-gold">
                  {activeSub.wallpapersRemaining}
                  <span className="text-xs text-mute"> / {activeSub.wallpapersLimit}</span>
                </p>
              </div>
              <div className="rounded-xl border border-gold/20 bg-void/60 px-4 py-2.5">
                <p className="mono text-[10px] uppercase tracking-wider text-mute">Readings left</p>
                <p className="mt-1 font-mono text-lg text-gold">
                  {activeSub.readingsRemaining}
                  <span className="text-xs text-mute"> / {activeSub.readingsLimit}</span>
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section aria-label="One-time and free options" className="mt-10 grid gap-6 md:grid-cols-2">
        <article className="flex flex-col rounded-2xl border border-gold/15 bg-void/60 p-6">
          <header>
            <p className="mono text-[10px] uppercase tracking-widest text-mute">Always Free</p>
            <h2 className="display mt-1 text-2xl text-bone">Free Explorer</h2>
            <p className="mt-2 font-mono text-3xl text-bone">₹0</p>
          </header>
          <ul className="mt-5 flex-1 space-y-2.5 text-sm text-mute">
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>Deterministic SVG Vedic kundli &amp; navāṃśa charts</span>
            </li>
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>Vimśottarī daśā, rashifal, sky, match &amp; nakṣatra atlas</span>
            </li>
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>Local browser profiles — no card required</span>
            </li>
          </ul>
          <footer className="mt-6">
            <Link
              to="/chart"
              className="block w-full rounded-xl border border-gold/30 bg-void/80 px-4 py-2.5 text-center text-sm font-medium text-bone transition hover:border-gold hover:text-gold"
            >
              Open free chart
            </Link>
          </footer>
        </article>

        <article className="flex flex-col rounded-2xl border border-gold/30 bg-void/70 p-6">
          <header>
            <p className="mono text-[10px] uppercase tracking-widest text-gold">Pay Per Wallpaper</p>
            <h2 className="display mt-1 text-2xl text-bone">Single Wallpaper</h2>
            <p className="mt-2 font-mono text-3xl text-gold">
              {DISPLAY_PRICES.standard}
              <span className="ml-2 font-sans text-xs text-mute">one-time</span>
            </p>
          </header>
          <ul className="mt-5 flex-1 space-y-2.5 text-sm text-mute">
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>1 bespoke HD AI kundli wallpaper unlock</span>
            </li>
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>Includes up to 2 style regenerations before unlock</span>
            </li>
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>Permanent download &amp; share link in your gallery</span>
            </li>
          </ul>
          <footer className="mt-6">
            <Link
              to="/"
              className="block w-full rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-center text-sm font-medium text-gold transition hover:bg-gold/20"
            >
              Create &amp; unlock for {DISPLAY_PRICES.standard}
            </Link>
          </footer>
        </article>
      </section>

      <section aria-label="Subscription plans" className="mt-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <h2 className="display text-2xl text-bone">Monthly &amp; Annual Subscriptions</h2>
          <p className="mono text-[10px] uppercase tracking-widest text-mute">
            Cancel anytime via Razorpay
          </p>
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          {SUBSCRIPTION_DISPLAY_PLANS.map((plan) => {
            const isPopular = plan.id === "pro_monthly";
            const isCurrent = activeSub?.planId === plan.id;
            return (
              <article
                key={plan.id}
                className={
                  isPopular
                    ? "relative flex flex-col rounded-2xl border border-gold/50 bg-gold/[0.06] p-6 shadow-xl"
                    : "flex flex-col rounded-2xl border border-gold/20 bg-void/65 p-6"
                }
              >
                <header>
                  <div className="flex items-center justify-between gap-2">
                    <p className="mono text-[10px] uppercase tracking-widest text-gold">
                      {isCurrent ? "Active Plan" : isPopular ? "Best Value for Regulars" : "Subscription"}
                    </p>
                    {isPopular ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-0.5 text-[10px] font-medium text-gold">
                        <Sparkles size={11} aria-hidden="true" />
                        Popular
                      </span>
                    ) : null}
                  </div>
                  <h3 className="display mt-2 text-2xl text-bone">{plan.name}</h3>
                  <p className="mt-2 font-mono text-3xl text-bone">{plan.price}</p>
                </header>
                <ul className="mt-5 flex-1 space-y-2.5 text-sm text-mute">
                  {plan.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <footer className="mt-6">
                  {isCurrent ? (
                    <Link
                      to="/account"
                      className="block w-full rounded-xl border border-gold/40 bg-void/70 px-4 py-2.5 text-center text-sm font-medium text-gold transition hover:bg-gold/10"
                    >
                      Manage in Account
                    </Link>
                  ) : (
                    <SubscriptionCheckout
                      planId={plan.id}
                      planName={plan.name}
                      priceLabel={plan.price}
                      highlight={isPopular}
                      onActivated={() => {
                        void loadStatus();
                      }}
                    />
                  )}
                </footer>
              </article>
            );
          })}
        </div>
      </section>

      <footer className="mt-10 text-center text-xs text-mute">
        All prices are in Indian Rupees (INR). One-time wallpapers and recurring subscriptions are
        verified server-side with Razorpay HMAC signatures and webhooks.
      </footer>
    </div>
  );
}
