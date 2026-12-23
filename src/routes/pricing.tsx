import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ChevronDown, Sparkles } from "lucide-react";
import {
  DISPLAY_PRICES,
  SUBSCRIPTION_DISPLAY_PLANS,
  WALLET_PACK_DISPLAY_LIST,
} from "~/lib/pricing";
import { SubscriptionCheckout } from "~/components/SubscriptionCheckout";
import { useLanguage } from "~/components/LanguageProvider";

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

const PRICING_FAQS = [
  {
    q: "What stays free forever?",
    a: "Your deterministic Vedic kundli chart, SVG phone and desktop wallpapers, Vimśottarī daśā timeline, monthly rashifal, live sky transits, Aṣṭakūṭa matchmaking, and the Nakshatra Atlas remain free with no card required.",
  },
  {
    q: "How do one-time HD wallpaper unlocks work?",
    a: "Choose Standard (₹99), Child Glassmorphism (₹199), or Premium Yantra (₹199) and scan the Direct UPI QR using PhonePe, Google Pay, Paytm, BHIM, or BharatPe. Zero UTR typing required — our checkout polls automatically for webhook confirmation.",
  },
  {
    q: "Can I upgrade or cancel a monthly or annual plan?",
    a: "Yes. Plans are paid cleanly in INR via UPI with no hidden auto-debit surprises. Your downloaded wallpapers remain yours permanently.",
  },
  {
    q: "How accurate are the planetary calculations?",
    a: "Every chart uses our deterministic astronomy engine with Lāhiri ayanāṃśa, whole-sign houses, and classical Vimśottarī daśā. AI is only used for optional interpretive copy based on those computed facts.",
  },
] as const;

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing & Plans – Nakshatra Canvas" },
      {
        name: "description",
        content:
          "Simple INR pricing for HD AI kundli wallpapers (₹99), Child Glassmorphism & Premium Yantra editions (₹199), and Sādhaka plans via Direct UPI QR.",
      },
    ],
    links: [{ rel: "canonical", href: "https://nakshatra-canvas.timus1666.workers.dev/pricing" }],
  }),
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
  const { t } = useLanguage();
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
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8 md:py-16">
      <header className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-medium tracking-wide text-gold">
          {t("pricing.eyebrow")}
        </p>
        <h1 className="display mt-2 text-balance text-2xl tracking-tight text-bone sm:text-4xl">
          {t("pricing.title")}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-mute">
          Accurate SVG kundli charts, Vimśottarī daśā, rashifal, live sky transits, matchmaking, and
          the Nakshatra Atlas are free. Pay once for a single wallpaper or subscribe for monthly
          creations.
        </p>
      </header>

      {!loading && activeSub ? (
        <section
          aria-label="Active subscription"
          className="mx-auto mt-8 max-w-3xl rounded-2xl border border-gold/35 bg-gold/10 p-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium text-gold">
                Current plan · {activeSub.status}
              </p>
              <h2 className="display mt-1 text-2xl text-bone">{activeSub.planName}</h2>
              <p className="mt-1 text-xs text-mute">
                Current period ends {formatDate(activeSub.currentPeriodEnd)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl border border-gold/20 bg-void/60 px-4 py-2.5">
                <p className="text-[11px] text-mute">Wallpapers left</p>
                <p className="mt-1 font-mono text-lg tabular-nums text-gold">
                  {activeSub.wallpapersRemaining}
                  <span className="text-xs text-mute"> / {activeSub.wallpapersLimit}</span>
                </p>
              </div>
              <div className="rounded-xl border border-gold/20 bg-void/60 px-4 py-2.5">
                <p className="text-[11px] text-mute">Readings left</p>
                <p className="mt-1 font-mono text-lg tabular-nums text-gold">
                  {activeSub.readingsRemaining}
                  <span className="text-xs text-mute"> / {activeSub.readingsLimit}</span>
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section aria-label="One-time and free options" className="mt-10 grid gap-6 md:grid-cols-3">
        <article className="flex flex-col rounded-2xl border border-gold/15 bg-void/60 p-6">
          <header>
            <p className="text-xs text-mute">Always free</p>
            <h2 className="display mt-1 text-2xl text-bone">Free Explorer</h2>
            <p className="mt-2 font-mono text-3xl tabular-nums text-bone">₹0</p>
          </header>
          <ul className="mt-5 flex-1 space-y-2.5 text-sm text-mute">
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>SVG Vedic kundli &amp; navāṃśa charts</span>
            </li>
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>Phone &amp; desktop PNG downloads</span>
            </li>
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>Daśā, rashifal, sky, match &amp; atlas</span>
            </li>
          </ul>
          <footer className="mt-6">
            <Link
              to="/chart"
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-gold/30 bg-void/80 px-4 py-2.5 text-sm font-medium text-bone transition hover:border-gold hover:text-gold"
            >
              Open free chart
            </Link>
          </footer>
        </article>

        <article className="flex flex-col rounded-2xl border border-gold/30 bg-void/70 p-6">
          <header>
            <p className="text-xs font-medium text-gold">One-time unlock</p>
            <h2 className="display mt-1 text-2xl text-bone">Single Wallpaper</h2>
            <p className="mt-2 font-mono text-3xl tabular-nums text-gold">
              {DISPLAY_PRICES.standard}
              <span className="ml-2 font-sans text-xs text-mute">one-time</span>
            </p>
          </header>
          <ul className="mt-5 flex-1 space-y-2.5 text-sm text-mute">
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>1 HD AI kundli wallpaper unlock</span>
            </li>
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>Up to 2 style regenerations before unlock</span>
            </li>
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>Saved gallery &amp; shareable link</span>
            </li>
          </ul>
          <footer className="mt-6">
            <Link
              to="/chart"
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-sm font-medium text-gold transition hover:bg-gold/20"
            >
              Create &amp; unlock ({DISPLAY_PRICES.standard})
            </Link>
          </footer>
        </article>

        <article className="flex flex-col rounded-2xl border border-gold/35 bg-gold/[0.04] p-6">
          <header>
            <p className="text-xs font-medium text-gold">Glassmorphism &amp; Yantra</p>
            <h2 className="display mt-1 text-2xl text-bone">Child Glass &amp; Yantra</h2>
            <p className="mt-2 font-mono text-3xl tabular-nums text-gold">
              {DISPLAY_PRICES.child_glass}
              <span className="ml-2 font-sans text-xs text-mute">one-time</span>
            </p>
          </header>
          <ul className="mt-5 flex-1 space-y-2.5 text-sm text-mute">
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>Dedicated frosted glassmorphism child artwork</span>
            </li>
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>Exact Nāmakaraṇa syllable, nakshatra &amp; Navagraha strip</span>
            </li>
            <li className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>Or choose Planetary Yantra with Devanagari mantra</span>
            </li>
          </ul>
          <footer className="mt-6">
            <Link
              to="/child-wallpaper"
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2.5 text-sm font-semibold text-void transition hover:from-gold-light hover:to-gold"
            >
              Create glassmorphism ({DISPLAY_PRICES.child_glass})
            </Link>
          </footer>
        </article>
      </section>

      <section aria-label="Specialised devotional and regional editions" className="mt-6 grid gap-6 md:grid-cols-3">
        <article className="flex flex-col rounded-2xl border border-gold/30 bg-white/[0.02] p-6">
          <header>
            <p className="text-xs font-medium text-gold">Free preview · Pay only to download</p>
            <h2 className="display mt-1 text-2xl text-bone">Deity &amp; Bīja Mantra Wallpaper</h2>
            <p className="mt-2 font-mono text-3xl tabular-nums text-gold">
              {DISPLAY_PRICES.deity_mantra}
              <span className="ml-2 font-sans text-xs text-mute">HD download</span>
            </p>
          </header>
          <p className="mt-3 flex-1 text-sm leading-relaxed text-mute">
            Gilded Tanjore temple-frame devotional painting matched deterministically to your birth
            chart, active daśā, and life concern — with crisp Devanagari &amp; Roman Bīja Mantra plaque.
          </p>
          <footer className="mt-5">
            <Link
              to="/deity-wallpaper"
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-sm font-medium text-gold transition hover:bg-gold/20"
            >
              Generate free preview →
            </Link>
          </footer>
        </article>

        <article className="flex flex-col rounded-2xl border border-gold/40 bg-gold/[0.06] p-6">
          <header>
            <p className="text-xs font-medium text-gold">App-wide toggle · 28 States &amp; 8 UTs</p>
            <h2 className="display mt-1 text-2xl text-bone">Regional Calculation Mode</h2>
            <p className="mt-2 font-mono text-3xl tabular-nums text-gold">
              {DISPLAY_PRICES.regional_toggle}
              <span className="ml-2 font-sans text-xs text-mute">one-time</span>
            </p>
          </header>
          <p className="mt-3 flex-1 text-sm leading-relaxed text-mute">
            Unlocks the live ON/OFF Regional Calculation toggle across the whole app — amānta /
            pūrṇimānta months, Śaka / Vikram / Kolla Varṣam / Bangābda eras, 60-year Samvatsara,
            and native-script North, South &amp; East Indian chart layouts.
          </p>
          <footer className="mt-5">
            <Link
              to="/regional"
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2.5 text-sm font-semibold text-void transition hover:from-gold-light hover:to-gold"
            >
              Unlock regional mode ({DISPLAY_PRICES.regional_toggle})
            </Link>
          </footer>
        </article>

        <article className="flex flex-col rounded-2xl border border-gold/30 bg-white/[0.02] p-6">
          <header>
            <p className="text-xs font-medium text-gold">Includes toggle + clean downloads</p>
            <h2 className="display mt-1 text-2xl text-bone">Regional Chart &amp; Report Pack</h2>
            <p className="mt-2 font-mono text-3xl tabular-nums text-gold">
              {DISPLAY_PRICES.regional_pack}
              <span className="ml-2 font-sans text-xs text-mute">one-time</span>
            </p>
          </header>
          <p className="mt-3 flex-1 text-sm leading-relaxed text-mute">
            Everything in Regional Calculation Mode plus clean watermark-free native-script SVG
            chart export and the complete downloadable Pañchāṅga, D9 Navāṁśa &amp; Daśā report.
          </p>
          <footer className="mt-5">
            <Link
              to="/regional"
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-sm font-medium text-gold transition hover:bg-gold/20"
            >
              Explore regional studio ({DISPLAY_PRICES.regional_pack})
            </Link>
          </footer>
        </article>
      </section>

      <section aria-label="Advanced Predictive Engine edition" className="mt-6">
        <article className="relative overflow-hidden rounded-2xl border border-gold/40 bg-gradient-to-r from-gold/[0.12] via-void/90 to-void p-6 sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold">
                <Sparkles size={14} aria-hidden="true" />
                <span>Professional Research Suite · 7 Chara Karakas &amp; Chara Dasha</span>
              </span>
              <h2 className="display mt-2 text-2xl text-bone sm:text-3xl">
                Advanced Jaimini &amp; Classical Predictive Engine
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-mute">
                Complete deterministic analytics suite featuring 7 Chara Karakas, Savya/Apasavya Chara Dasha periods, Double Transit triggers, Ashtakavarga BAV filters, and the 8-parameter weighted marriage timing scoring engine with downloadable analytical dossier.
              </p>
            </div>
            <div className="shrink-0 text-left md:text-right">
              <p className="font-mono text-3xl tabular-nums text-gold">{DISPLAY_PRICES.master_engine}</p>
              <p className="text-xs text-mute">one-time lifetime access</p>
              <Link
                to="/master-engine"
                className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-gold to-gold-deep px-6 text-sm font-semibold text-void transition hover:from-gold-light hover:to-gold md:w-auto"
              >
                Open Master Engine ({DISPLAY_PRICES.master_engine}) →
              </Link>
            </div>
          </div>
        </article>
      </section>

      <section aria-label="AI Jyotiṣa Credit Wallet packs" className="mt-14">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-b border-gold/15 pb-3">
          <div>
            <h2 className="display text-2xl text-bone">AI Jyotiṣa Credit Wallet</h2>
            <p className="mt-1 text-xs text-mute">
              Pay-per-question chart-memory chat in English, Hinglish, or हिंदी · 1 credit per reply ·
              Auto-refunded if AI is offline
            </p>
          </div>
          <Link
            to="/jyotisha-chat"
            className="text-xs font-medium text-gold underline-offset-4 hover:underline"
          >
            Open Jyotiṣa Chat (5 free starter credits) →
          </Link>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {WALLET_PACK_DISPLAY_LIST.map((pack) => {
            const featured = Boolean(pack.featured);
            return (
              <article
                key={pack.id}
                className={
                  featured
                    ? "flex flex-col rounded-2xl border border-gold/45 bg-gold/[0.06] p-5"
                    : "flex flex-col rounded-2xl border border-gold/20 bg-void/65 p-5"
                }
              >
                <header>
                  <p className="text-xs font-medium text-gold">
                    {featured ? "Most popular · Best per-question value" : "Pay-as-you-go pack"}
                  </p>
                  <h3 className="display mt-1.5 text-xl text-bone">{pack.name}</h3>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="font-mono text-3xl tabular-nums text-bone">
                      {pack.price}
                    </span>
                    <span className="text-xs text-mute">
                      {pack.credits} credits ({pack.perQuestion})
                    </span>
                  </div>
                </header>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-mute">{pack.tagline}</p>
                <footer className="mt-5">
                  <Link
                    to="/jyotisha-chat"
                    className={
                      featured
                        ? "flex min-h-[44px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2.5 text-sm font-semibold text-void transition hover:from-gold-light hover:to-gold"
                        : "flex min-h-[44px] w-full items-center justify-center rounded-xl border border-gold/35 bg-void/80 px-4 py-2.5 text-sm font-medium text-bone transition hover:border-gold hover:text-gold"
                    }
                  >
                    Top up in Jyotiṣa Chat
                  </Link>
                </footer>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-label="Subscription plans" className="mt-14">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-b border-gold/15 pb-3">
          <h2 className="display text-2xl text-bone">Monthly &amp; Annual Plans</h2>
          <p className="text-xs text-mute">No auto-debit surprises · Direct UPI QR</p>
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
                    ? "flex flex-col rounded-2xl border border-gold/50 bg-gold/[0.06] p-6 shadow-xl"
                    : "flex flex-col rounded-2xl border border-gold/20 bg-void/65 p-6"
                }
              >
                <header>
                  <p className="text-xs font-medium text-gold">
                    {isCurrent
                      ? "Active plan"
                      : isPopular
                        ? "Most popular · Best for families & regulars"
                        : "Subscription"}
                  </p>
                  <h3 className="display mt-2 text-2xl text-bone">{plan.name}</h3>
                  <p className="mt-2 font-mono text-3xl tabular-nums text-bone">{plan.price}</p>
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
                      className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-gold/40 bg-void/70 px-4 py-2.5 text-sm font-medium text-gold transition hover:bg-gold/10"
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

      <section aria-label="Frequently asked questions" className="mx-auto mt-16 max-w-3xl">
        <h2 className="display text-center text-2xl text-bone sm:text-3xl">
          Frequently asked questions
        </h2>
        <div className="mt-6 divide-y divide-gold/15 border-y border-gold/15">
          {PRICING_FAQS.map((item) => (
            <details key={item.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-bone sm:text-base [&::-webkit-details-marker]:hidden">
                <span>{item.q}</span>
                <ChevronDown
                  size={16}
                  className="shrink-0 text-gold transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-mute">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <p className="mt-10 text-center text-xs text-mute">
        All prices are in Indian Rupees (INR). Payments go directly to our BharatPe UPI merchant
        account with 0% gateway fee and webhook-ready auto-verification.
      </p>
    </div>
  );
}
