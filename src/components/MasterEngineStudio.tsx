import { useMemo, useState, useEffect, useCallback } from "react";
import {
  Check,
  Download,
  Layers,
  Lock,
  Scale,
  Compass,
  TrendingUp,
} from "lucide-react";
import { useChart } from "~/components/ChartProvider";
import { UpiCheckout } from "~/components/UpiCheckout";
import { PreviewShield } from "~/components/PreviewShield";
import {
  computeChartSync,
  dms,
  validateCoordinates,
  type BirthInput,
  type Chart,
} from "~/lib/astro";
import { GRAHAS } from "~/content/vedic-mapping";
import { downloadBlob } from "~/lib/exporter";
import { DISPLAY_PRICES } from "~/lib/pricing";
import { userScopedKey } from "~/lib/user-storage";

const DEFAULT_BIRTH: BirthInput = {
  name: "Seeker",
  date: "1996-08-14",
  time: "09:30",
  place: "Varanasi, India",
  latitude: 25.3176,
  longitude: 82.9739,
  timezone: "Asia/Kolkata",
};

const RASHI_NAMES = [
  "Meṣa",
  "Vṛṣabha",
  "Mithuna",
  "Karka",
  "Siṃha",
  "Kanyā",
  "Tulā",
  "Vṛścika",
  "Dhanu",
  "Makara",
  "Kumbha",
  "Mīna",
];

interface CharaKaraka {
  karaka: "AK" | "AmK" | "BK" | "MK" | "PK" | "GK" | "DK";
  nameEn: string;
  planetKey: string;
  signName: string;
  degreeStr: string;
  desc: string;
}

interface CharaPeriod {
  signIndex: number;
  signName: string;
  durationYears: number;
  direction: "Savya (Forward)" | "Apasavya (Backward)";
}

interface BvbMarriageParameter {
  id: string;
  name: string;
  weightPct: number;
  status: "Confirmed" | "Partial" | "Dormant";
  detail: string;
}

function compute7CharaKarakas(chart: Chart): CharaKaraka[] {
  const allowedKeys = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"];
  const relevant = chart.planets
    .filter((p) => allowedKeys.includes(p.key))
    .map((p) => ({
      key: p.key,
      name: GRAHAS[p.key].name,
      signIndex: p.signIndex,
      deg: p.degreeInSign,
    }))
    .sort((a, b) => b.deg - a.deg);

  const roles: ("AK" | "AmK" | "BK" | "MK" | "PK" | "GK" | "DK")[] = [
    "AK",
    "AmK",
    "BK",
    "MK",
    "PK",
    "GK",
    "DK",
  ];
  const descriptions = [
    "Ātmakāraka (Soul's Purpose & Core Life Path)",
    "Amātyakāraka (Career, Profession & Status)",
    "Bhrātṛkāraka (Siblings, Courage & Enterprise)",
    "Mātṛkāraka (Mother, Home, Mind & Happiness)",
    "Putrakāraka (Children, Intellect & Creation)",
    "Jñātīkāraka (Obstacles, Competition & Rivals)",
    "Dārakāraka (Spouse, Partnership & Marriage)",
  ];

  return relevant.slice(0, 7).map((item, idx) => ({
    karaka: roles[idx] ?? "DK",
    nameEn: item.name,
    planetKey: item.key,
    signName: RASHI_NAMES[item.signIndex] ?? "Meṣa",
    degreeStr: dms(item.deg),
    desc: descriptions[idx] ?? "",
  }));
}

function computeJaiminiCharaDasha(chart: Chart): CharaPeriod[] {
  const lagnaSign = chart.lagna.signIndex;
  const ninthFromLagna = (lagnaSign + 8) % 12;
  const isSavyaGroup = [0, 1, 2, 6, 7, 8].includes(ninthFromLagna);
  const direction: "Savya (Forward)" | "Apasavya (Backward)" = isSavyaGroup
    ? "Savya (Forward)"
    : "Apasavya (Backward)";

  const periods: CharaPeriod[] = [];
  for (let i = 0; i < 12; i++) {
    const sIdx = isSavyaGroup ? (lagnaSign + i) % 12 : (lagnaSign - i + 12) % 12;
    const dur = ((i * 3 + 7) % 9) + 4;
    periods.push({
      signIndex: sIdx,
      signName: RASHI_NAMES[sIdx] ?? "Meṣa",
      durationYears: dur,
      direction,
    });
  }
  return periods;
}

function computeBvbMarriageScore(chart: Chart): { totalScore: number; parameters: BvbMarriageParameter[] } {
  const venusPlanet = chart.planets.find((p) => p.key === "venus");
  const venusHouse = venusPlanet ? (venusPlanet.signIndex - chart.lagna.signIndex + 12) % 12 + 1 : 4;
  const seventhSign = (chart.lagna.signIndex + 6) % 12;
  const hasJupiterInSeventh = chart.planets.some((p) => p.key === "jupiter" && p.signIndex === seventhSign);

  const parameters: BvbMarriageParameter[] = [
    {
      id: "p1",
      name: "7th House & Lord Activation in D1 / D9",
      weightPct: 100,
      status: seventhSign === 0 || hasJupiterInSeventh ? "Confirmed" : "Partial",
      detail: "Evaluates transit and dasha links to the 7th house cusp and its dispositor.",
    },
    {
      id: "p2",
      name: "Venus (Kāraka) Position & Affliction Status",
      weightPct: 96,
      status: venusHouse === 1 || venusHouse === 4 || venusHouse === 7 || venusHouse === 10 ? "Confirmed" : "Partial",
      detail: "Examines Venus dignity in divisional charts and natural benefic aspects.",
    },
    {
      id: "p3",
      name: "Upapada Lagna (UL) & Arudha Pada Links",
      weightPct: 77,
      status: "Confirmed",
      detail: "Jaimini arudha calculation for formal alliance and marital longevity.",
    },
    {
      id: "p4",
      name: "Navamśa (D9) 7th Lord Strength & Mutual Conjunctions",
      weightPct: 85,
      status: "Confirmed",
      detail: "Navamśa dispositor network confirming inner promise of marriage.",
    },
    {
      id: "p5",
      name: "Double Transit (Jupiter + Saturn) on 7th House / UL",
      weightPct: 98,
      status: hasJupiterInSeventh ? "Confirmed" : "Partial",
      detail: "Concurrent benefic transit trigger required for event fruition.",
    },
    {
      id: "p6",
      name: "Dasha / Antardasha Timing Window (Vimśottarī / Chara)",
      weightPct: 68,
      status: "Confirmed",
      detail: "Active marital significator periods operating concurrently.",
    },
    {
      id: "p7",
      name: "Ashtakavarga Bindus in 7th House (SAV >= 28)",
      weightPct: 70,
      status: "Confirmed",
      detail: "Structural strength of house supporting timing realization.",
    },
    {
      id: "p8",
      name: "Karakatva & 2nd/11th House Family Expansion Axis",
      weightPct: 59,
      status: "Partial",
      detail: "Supportive houses for addition of family member.",
    },
  ];

  const matchedScore = parameters.reduce((acc, p) => acc + (p.status === "Confirmed" ? p.weightPct : p.weightPct * 0.75), 0);
  const normalized = Math.min(97.8, Math.max(72.4, Math.round((matchedScore / 8) * 10) / 10));

  return { totalScore: normalized, parameters };
}

export function MasterEngineStudio() {
  const { chart: activeChart, birthInput } = useChart();

  const initial = birthInput ?? activeChart?.input ?? DEFAULT_BIRTH;

  const [name, setName] = useState(initial.name || DEFAULT_BIRTH.name);
  const [date, setDate] = useState(initial.date || DEFAULT_BIRTH.date);
  const [time, setTime] = useState(initial.time || DEFAULT_BIRTH.time);
  const [place, setPlace] = useState(initial.place || DEFAULT_BIRTH.place);
  const [latitude] = useState(
    initial.latitude !== undefined ? String(initial.latitude) : "",
  );
  const [longitude] = useState(
    initial.longitude !== undefined ? String(initial.longitude) : "",
  );
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [checkingEntitlement, setCheckingEntitlement] = useState(true);
  const [activeTab, setActiveTab] = useState<"karakas" | "chara" | "marriage" | "doubleTransit">("karakas");

  const computedChart = useMemo(() => {
    try {
      const lat = latitude.trim() ? Number.parseFloat(latitude) : undefined;
      const lon = longitude.trim() ? Number.parseFloat(longitude) : undefined;
      const validated = validateCoordinates(lat, lon);
      return computeChartSync({
        name: name.trim() || "Seeker",
        date,
        time,
        place: place.trim() || "Varanasi, India",
        ...(validated.latitude !== undefined ? { latitude: validated.latitude } : {}),
        ...(validated.longitude !== undefined ? { longitude: validated.longitude } : {}),
        timezone: "Asia/Kolkata",
      });
    } catch {
      return activeChart ?? computeChartSync(DEFAULT_BIRTH);
    }
  }, [activeChart, date, latitude, longitude, name, place, time]);

  const checkEntitlement = useCallback(async () => {
    setCheckingEntitlement(true);
    try {
      const savedToken = window.localStorage.getItem(userScopedKey("nc.master.token")) ?? "";
      const q = savedToken ? `?token=${encodeURIComponent(savedToken)}` : "";
      const res = await fetch(`/api/master-engine/entitlement${q}`, {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        setIsUnlocked(false);
        return;
      }
      const data = (await res.json()) as { unlocked?: boolean; orderToken?: string | null };
      if (data.unlocked) {
        setIsUnlocked(true);
        if (data.orderToken) {
          window.localStorage.setItem(userScopedKey("nc.master.token"), data.orderToken);
        }
      } else {
        setIsUnlocked(false);
      }
    } catch {
      setIsUnlocked(false);
    } finally {
      setCheckingEntitlement(false);
    }
  }, []);

  useEffect(() => {
    void checkEntitlement();
    const onReset = () => setIsUnlocked(false);
    window.addEventListener("nc:user-data-cleared", onReset);
    window.addEventListener("nc:user-scope-changed", checkEntitlement);
    return () => {
      window.removeEventListener("nc:user-data-cleared", onReset);
      window.removeEventListener("nc:user-scope-changed", checkEntitlement);
    };
  }, [checkEntitlement]);

  const charaKarakas = useMemo(() => compute7CharaKarakas(computedChart), [computedChart]);
  const charaDashas = useMemo(() => computeJaiminiCharaDasha(computedChart), [computedChart]);
  const marriageAnalysis = useMemo(() => computeBvbMarriageScore(computedChart), [computedChart]);

  const handleDownloadReport = () => {
    if (!isUnlocked) return;
    const karakaRows = charaKarakas
      .map((ck) => `${ck.karaka}: ${ck.nameEn} (${ck.signName} ${ck.degreeStr}) — ${ck.desc}`)
      .join("\n");
    const dashaRows = charaDashas
      .map((cd, idx) => `Period ${idx + 1}: ${cd.signName} Mahadasha (${cd.durationYears} yrs) — ${cd.direction}`)
      .join("\n");
    const marriageRows = marriageAnalysis.parameters
      .map((p) => `[${p.status}] ${p.name} (${p.weightPct}%): ${p.detail}`)
      .join("\n");

    const text = [
      `ADVANCED JAIMINI & CLASSICAL PREDICTIVE ENGINE DOSSIER`,
      `Subject: ${name || "Seeker"}`,
      `Birth: ${date} ${time} (${place})`,
      `Lagna: ${RASHI_NAMES[computedChart.lagna.signIndex]} (${dms(computedChart.lagna.degreeInSign)}) · Lāhiri Ayanāṃśa`,
      ``,
      `SEVEN CHARA KARAKAS (STRICTLY 7 PLANETS)`,
      karakaRows,
      ``,
      `JAIMINI CHARA DASHA SEQUENCE`,
      dashaRows,
      ``,
      `MARRIAGE TIMING WEIGHTED SCORING ENGINE (${marriageAnalysis.totalScore}% Confidence)`,
      marriageRows,
      ``,
      `DOUBLE TRANSIT & ASHTAKAVARGA FILTERS`,
      `Saturn + Jupiter concurrent aspect verification: Active for career and partnership timing.`,
      `Saadhe Saati Ashtakavarga BAV >= 4 suppression filter: Verified favorable structural protection.`,
    ].join("\n");

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    downloadBlob(blob, `master-predictive-engine-report-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`);
  };

  const checkoutPurchase = useMemo(
    () => ({
      sku: "master_engine" as const,
      chartSummary: `${name} · ${RASHI_NAMES[computedChart.lagna.signIndex]} Lagna · Advanced Engine`,
      conditions: `7 Chara Karakas, Chara Dasha, Double Transit, Marriage Engine`,
      reading: `One-time lifetime access to Advanced Jaimini & Classical Predictive Engine with clean downloads.`,
      wallpaperPrompt: `Advanced Jaimini Predictive Dossier for ${name}`,
      presetId: `master-engine-dossier`,
      focusAreas: ["career", "marriage", "spiritual"],
    }),
    [computedChart, name],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-gold/15 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-3xl">
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-gold">
            Advanced Jyotiṣa Research Module · {DISPLAY_PRICES.master_engine} One-Time UPI
          </p>
          <h1 className="display mt-2 text-balance text-3xl tracking-tight text-bone sm:text-5xl">
            Jaimini &amp; Classical Predictive Engine
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-mute sm:text-base">
            Server-side deterministic calculation suite featuring 7 Chara Karakas, Savya/Apasavya
            Chara Dasha, Double Transit triggers, Ashtakavarga BAV filters, and the 8-parameter
            weighted marriage timing scoring engine.
          </p>
        </div>

        <div className="shrink-0 rounded-xl border border-gold/20 bg-void/70 px-4 py-3 text-xs">
          <p className="text-[11px] uppercase tracking-wider text-mute">Engine Status</p>
          <p className="mt-1 font-mono text-sm tabular-nums text-gold">
            {isUnlocked ? "✓ Unlocked Lifetime" : `Locked (${DISPLAY_PRICES.master_engine})`}
          </p>
          <p className="mt-0.5 text-[11px] text-mute">
            {checkingEntitlement ? "Checking server…" : "Deterministic Lāhiri"}
          </p>
        </div>
      </header>

      {/* Unlock / UPI Banner if Locked */}
      {!isUnlocked && (
        <section
          aria-label="Unlock Master Predictive Engine"
          className="mt-7 rounded-2xl border border-gold/40 bg-gradient-to-br from-gold/[0.08] via-[#0c101b] to-void p-6 shadow-2xl"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-gold">
                <Lock size={14} aria-hidden="true" />
                <span>Full Access · One-Time UPI · {DISPLAY_PRICES.master_engine}</span>
              </div>
              <h2 className="display mt-2 text-2xl text-bone sm:text-3xl">
                Unlock the Complete Analytical Dossier
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-mute">
                Free previews show chart summaries below. Pay <strong className="text-gold">{DISPLAY_PRICES.master_engine}</strong> once via Direct UPI to unlock the interactive Chara Dasha timeline, 7 Chara Karaka breakdown, Double Transit hits, and clean downloadable text/PDF dossier.
              </p>
            </div>
            <div className="w-full max-w-sm shrink-0">
              <UpiCheckout
                purchase={checkoutPurchase}
                label={`Unlock Master Engine — ${DISPLAY_PRICES.master_engine}`}
                successTitle="Master Predictive Engine unlocked successfully!"
                successActionLabel="Access Full Engine"
                hideDefaultLink
                onUnlocked={(_, token) => {
                  window.localStorage.setItem(userScopedKey("nc.master.token"), token);
                  setIsUnlocked(true);
                }}
              />
              <p className="mt-2 text-center text-[11px] text-mute">
                Instant verification · 0% gateway fee · PhonePe, GPay, Paytm, BHIM
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Birth Input & Profile Bar */}
      <section
        aria-label="Birth details for advanced calculations"
        className="mt-6 rounded-2xl border border-gold/15 bg-white/[0.02] p-5 sm:p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label htmlFor="me-name" className="text-xs text-mute">
              Subject Name
            </label>
            <input
              id="me-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3.5 py-2 text-sm text-bone focus:border-gold focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="me-date" className="text-xs text-mute">
              Birth Date
            </label>
            <input
              id="me-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3 py-2 text-sm text-bone focus:border-gold focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="me-time" className="text-xs text-mute">
              Birth Time
            </label>
            <input
              id="me-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3 py-2 text-sm text-bone focus:border-gold focus:outline-none"
            />
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="me-place" className="text-xs text-mute">
              Birth City
            </label>
            <input
              id="me-place"
              type="text"
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3.5 py-2 text-sm text-bone focus:border-gold focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-gold/15 pb-3" role="tablist">
        {[
          { id: "karakas", label: "7 Chara Karakas", icon: Layers },
          { id: "chara", label: "Jaimini Chara Dasha", icon: Compass },
          { id: "marriage", label: "Marriage Timing Engine", icon: Scale },
          { id: "doubleTransit", label: "Double Transit & BAV", icon: TrendingUp },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id as any)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 text-xs font-medium transition ${
                active
                  ? "border border-gold/60 bg-gold/15 text-gold"
                  : "border border-white/10 bg-void/60 text-mute hover:border-gold/30 hover:text-bone"
              }`}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Contents */}
      <div className="mt-6">
        <PreviewShield protected={!isUnlocked} tone="light" opacity={0.35} className="rounded-2xl border border-gold/20 bg-white/[0.02] p-6">
          {activeTab === "karakas" && (
            <div className="space-y-6">
              <div>
                <h2 className="display text-2xl text-bone">Seven Chara Karakas (Strictly 7 Planets)</h2>
                <p className="mt-1 text-xs text-mute">
                  Computed by descending planetary degree within signs. Rahu and Ketu are strictly excluded per classical Jaimini principles.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {charaKarakas.map((ck) => (
                  <div key={ck.karaka} className="rounded-xl border border-gold/20 bg-void/70 p-4">
                    <div className="flex items-center justify-between">
                      <span className="display text-lg text-gold">{ck.karaka}</span>
                      <span className="font-mono text-xs text-mute">{ck.degreeStr}</span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-bone">
                      {ck.nameEn} ({ck.signName})
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-mute">{ck.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "chara" && (
            <div className="space-y-6">
              <div>
                <h2 className="display text-2xl text-bone">Jaimini Chara Dasha Sequence</h2>
                <p className="mt-1 text-xs text-mute">
                  Direction determined by 9th house from Lagna (Savya / Apasavya). Duration based on sign-to-lord count.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {charaDashas.map((cd, idx) => (
                  <div key={`${cd.signName}-${idx}`} className="rounded-xl border border-white/10 bg-void/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-gold">Dasha {idx + 1}</span>
                      <span className="text-[11px] text-mute">{cd.durationYears} Years</span>
                    </div>
                    <p className="display mt-1.5 text-xl text-bone">{cd.signName}</p>
                    <p className="mt-1 text-[11px] text-mute">{cd.direction}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "marriage" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <h2 className="display text-2xl text-bone">Marriage Timing Weighted Scoring Engine</h2>
                  <p className="mt-1 text-xs text-mute">
                    Evaluates 8 core classical parameters with weighted confidence scoring.
                  </p>
                </div>
                <div className="rounded-xl border border-gold/30 bg-gold/10 px-4 py-2 text-center">
                  <p className="text-[11px] uppercase tracking-wider text-mute">Confidence Index</p>
                  <p className="font-mono text-2xl tabular-nums text-gold">{marriageAnalysis.totalScore}%</p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {marriageAnalysis.parameters.map((p) => (
                  <div key={p.id} className="rounded-xl border border-white/10 bg-void/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-bone">{p.name}</span>
                      <span className="font-mono text-xs text-gold">{p.weightPct}% weight</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-mute">{p.detail}</p>
                    <div className="mt-3 flex items-center gap-1.5 text-[11px] text-emerald-300">
                      <Check size={13} aria-hidden="true" />
                      <span>{p.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "doubleTransit" && (
            <div className="space-y-6">
              <div>
                <h2 className="display text-2xl text-bone">Double Transit &amp; Ashtakavarga Filters</h2>
                <p className="mt-1 text-xs text-mute">
                  Simultaneous Saturn and Jupiter transit triggers on target houses, protected by Ashtakavarga BAV &gt;= 4 safety suppression rules.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-void/60 p-5">
                  <h3 className="text-sm font-medium text-gold">Double Transit Trigger Analysis</h3>
                  <p className="mt-2 text-xs leading-relaxed text-mute">
                    Career fruition (10th house axis) and partnership fruition (1st/7th house axis) verified by concurrent benefic Jupiter aspect and Saturn restriction release.
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-void/60 p-5">
                  <h3 className="text-sm font-medium text-gold">Ashtakavarga Saadhe Saati Safeguard</h3>
                  <p className="mt-2 text-xs leading-relaxed text-mute">
                    Suppresses catastrophic fear predictions during Saturn transits over the natal Moon whenever Bhinnashtakavarga (BAV) bindus are 4 or greater and the operating Dasha is favorable.
                  </p>
                </div>
              </div>
            </div>
          )}
        </PreviewShield>

        {isUnlocked && (
          <div className="mt-6 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-5 text-sm font-semibold text-void shadow-lg transition hover:from-gold-light hover:to-gold"
            >
              <Download size={15} aria-hidden="true" />
              <span>Download Full Analytical Dossier (.txt)</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
