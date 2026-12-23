import { useState, useEffect, useCallback } from "react";
import { Link } from "@tanstack/react-router";
import { gsap } from "gsap";
import { ChevronRight, Sparkles, Shield, Eye, Compass, Loader2 } from "lucide-react";
import { PreviewShield } from "~/components/PreviewShield";

const STUDIO_THEMES = [
  { id: "sandalwood", label: "Sandalwood", swatch: "linear-gradient(135deg,#1d160f,#dfbe80)" },
  { id: "indigo", label: "Indigo Night", swatch: "linear-gradient(135deg,#0c152e,#95a9dc)" },
  { id: "emerald", label: "Tulsi Emerald", swatch: "linear-gradient(135deg,#0d251d,#8cc2a5)" },
  { id: "lotus", label: "Lotus Dusk", swatch: "linear-gradient(135deg,#25131d,#e4b4a8)" },
] as const;
type StudioThemeId = (typeof STUDIO_THEMES)[number]["id"];

interface BirthInput {
  name: string;
  gender: "girl" | "boy";
  date: string;
  time: string;
  place: string;
}

interface PreviewResponse {
  svg?: string;
  chartFacts?: {
    nakshatra?: string;
    nakshatraDevanagari?: string;
    rulingPlanet?: string;
    namingSyllable?: string;
    namingSyllableDevanagari?: string;
  };
}

export default function HeroNicheA() {
  const [formData, setFormData] = useState<BirthInput>({
    name: "",
    gender: "girl",
    date: "",
    time: "",
    place: "New Delhi, India",
  });
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [chartData, setChartData] = useState<{
    nakshatra: string;
    nakshatraDevanagari: string;
    rulingPlanet: string;
    namingSyllable: string;
    namingSyllableDevanagari: string;
  } | null>(null);
  const [maxDate, setMaxDate] = useState<string | undefined>(undefined);
  const [studioTheme, setStudioTheme] = useState<StudioThemeId>("sandalwood");

  useEffect(() => {
    setMaxDate(new Date().toISOString().split("T")[0]);
    try {
      const saved = localStorage.getItem("nc.studioTheme") as StudioThemeId | null;
      if (saved && STUDIO_THEMES.some((t) => t.id === saved)) {
        setStudioTheme(saved);
        document.documentElement.dataset.studioTheme = saved;
      }
    } catch {
      /* ignore */
    }
  }, []);

  const selectTheme = (id: StudioThemeId) => {
    setStudioTheme(id);
    document.documentElement.dataset.studioTheme = id;
    try {
      localStorage.setItem("nc.studioTheme", id);
    } catch {
      /* ignore */
    }
  };

  const canPreview =
    Boolean(formData.name.trim()) &&
    Boolean(formData.date) &&
    Boolean(formData.time) &&
    Boolean(formData.place.trim());

  const generatePreview = useCallback(async () => {
    if (!canPreview) return;

    setPreviewLoading(true);
    setPreviewError(null);

    try {
      const response = await fetch("/api/preview/lightweight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name.trim(),
          birthDate: formData.date,
          birthTime: `${formData.time}:00`,
          birthPlace: formData.place.trim(),
          latitude: 28.6139,
          longitude: 77.209,
          timezone: "Asia/Kolkata",
          presetId: "temple-gold",
          focusAreas: ["all"],
          regionalSystem: "vedic",
          subject: formData.gender,
        }),
      });

      if (!response.ok) throw new Error("Preview generation failed");

      const data = (await response.json()) as PreviewResponse;

      if (data.svg) {
        const trimmed = data.svg.trim();
        setPreviewImage(
          trimmed.startsWith("data:")
            ? trimmed
            : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(trimmed)}`
        );
      }
      if (data.chartFacts) {
        setChartData({
          nakshatra: data.chartFacts.nakshatra || "Rohiṇī",
          nakshatraDevanagari: data.chartFacts.nakshatraDevanagari || "रोहिणी",
          rulingPlanet: data.chartFacts.rulingPlanet || "Moon",
          namingSyllable: data.chartFacts.namingSyllable || "Va",
          namingSyllableDevanagari: data.chartFacts.namingSyllableDevanagari || "वा",
        });
      }
    } catch {
      setPreviewError("Could not generate preview right now. Please check your birth details and retry.");
    } finally {
      setPreviewLoading(false);
    }
  }, [canPreview, formData]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (canPreview) {
        void generatePreview();
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [canPreview, generatePreview]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".hero-reveal",
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.65, stagger: 0.08, ease: "power3.out" }
      );
    });
    return () => ctx.revert();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPreview) return;
    const params = new URLSearchParams({
      name: formData.name.trim(),
      for: formData.gender,
      date: formData.date,
      time: formData.time,
      place: formData.place.trim(),
      generate: "1",
    });
    window.history.replaceState({}, "", `/?${params.toString()}#generator`);
    const target = document.getElementById("generator");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.location.href = `/?${params.toString()}#generator`;
    }
  };

  return (
    <section className="relative overflow-hidden bg-void transition-colors duration-500">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 55% at 50% -15%, var(--studio-aura-1, rgba(223,190,128,0.12)) 0%, transparent 70%), radial-gradient(ellipse 55% 40% at 85% 100%, var(--studio-aura-2, rgba(180,114,72,0.08)) 0%, transparent 60%)",
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 md:pb-16 md:pt-12 lg:px-8">
        <div className="grid items-stretch gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
          <div className="flex flex-col justify-center space-y-6">
            <div className="hero-reveal space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-medium tracking-wide text-saffron">
                  Lāhiri ayanāṃśa · Whole-sign houses · Vimśottarī daśā
                </p>
                <div className="flex items-center gap-1.5" role="group" aria-label="Studio calm color atmosphere">
                  {STUDIO_THEMES.map((item) => {
                    const active = studioTheme === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectTheme(item.id)}
                        title={item.label}
                        aria-label={`${item.label} theme`}
                        aria-pressed={active}
                        className={`h-5 w-5 rounded-full border transition ${
                          active ? "scale-110 border-gold ring-2 ring-gold/40" : "border-white/25 opacity-75 hover:opacity-100"
                        }`}
                        style={{ background: item.swatch }}
                      />
                    );
                  })}
                </div>
              </div>
              <h1 className="font-heading text-balance text-4xl font-medium leading-[1.06] tracking-normal text-parchment sm:text-5xl lg:text-[4.15rem]">
                Your child&apos;s nakshatra, <em className="font-normal italic text-saffron-light">drawn as sacred art</em>
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-parchment-dim sm:text-lg">
                Generate a precise Vedic birth chart, planetary yantra, and naming syllable wallpaper
                directly from birth date, time, and place — free to preview live. Unlock clean Ultra-HD downloads from ₹99.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="hero-reveal space-y-4 rounded-2xl border border-gold/20 bg-void/70 p-4 sm:p-6"
              noValidate
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="hero-name" className="label">
                    Name
                  </label>
                  <input
                    id="hero-name"
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Aarav or Ananya"
                    className="input min-h-[44px]"
                    autoComplete="name"
                  />
                </div>
                <div>
                  <label htmlFor="hero-gender" className="label">
                    For
                  </label>
                  <select
                    id="hero-gender"
                    value={formData.gender}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, gender: e.target.value as "girl" | "boy" }))
                    }
                    className="select min-h-[44px]"
                  >
                    <option value="girl">Daughter</option>
                    <option value="boy">Son</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="hero-date" className="label">
                    Birth date
                  </label>
                  <input
                    id="hero-date"
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
                    className="input min-h-[44px]"
                    max={maxDate}
                  />
                </div>
                <div>
                  <label htmlFor="hero-time" className="label">
                    Birth time
                  </label>
                  <input
                    id="hero-time"
                    type="time"
                    value={formData.time}
                    onChange={(e) => setFormData((prev) => ({ ...prev, time: e.target.value }))}
                    className="input min-h-[44px]"
                  />
                </div>
                <div>
                  <label htmlFor="hero-place" className="label">
                    Birth place
                  </label>
                  <input
                    id="hero-place"
                    type="text"
                    value={formData.place}
                    onChange={(e) => setFormData((prev) => ({ ...prev, place: e.target.value }))}
                    placeholder="City, Country"
                    className="input min-h-[44px]"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row">
                <button
                  type="submit"
                  disabled={!canPreview}
                  className="btn-primary flex min-h-[44px] w-full items-center justify-center gap-2 sm:flex-1"
                >
                  <span>Create {formData.name.trim() ? `${formData.name.trim()}'s` : "full"} wallpaper</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={generatePreview}
                  disabled={previewLoading || !canPreview}
                  className="btn-secondary flex min-h-[44px] w-full items-center justify-center gap-2 sm:w-auto"
                >
                  {previewLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Previewing…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span>Live preview</span>
                    </>
                  )}
                </button>
              </div>

              {previewError && (
                <p className="field-error" role="alert">
                  <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{previewError}</span>
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-parchment-dim">
                <span>Free live preview · Clean Ultra-HD downloads from ₹99</span>
                <Link to="/pricing" className="text-saffron underline-offset-4 hover:underline">
                  See pricing →
                </Link>
              </div>
            </form>
          </div>

          <div className="hero-reveal mx-auto flex w-full max-w-[380px] flex-col justify-center">
            <div className="overflow-hidden rounded-2xl border border-gold/25 bg-void shadow-2xl">
              <div className="flex items-center justify-between border-b border-gold/15 px-4 py-2.5 text-xs text-parchment-dim">
                <span>Live chart preview</span>
                <span className="text-saffron">{chartData ? chartData.nakshatra : "Sample · Rohiṇī"}</span>
              </div>

              <PreviewShield protected={true} tone="light" opacity={0.26} className="aspect-[3/4] bg-[#070503]">
                {previewImage ? (
                  <img
                    src={previewImage}
                    alt={`${formData.name || "Birth chart"} personalized Vedic wallpaper preview`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                    draggable={false}
                  />
                ) : (
                  <div className="relative flex h-full w-full flex-col justify-between p-7 text-parchment">
                    <img
                      src="/og-banner.jpg"
                      alt="Golden Sri Yantra and nakshatra constellation preview"
                      referrerPolicy="no-referrer"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
                      draggable={false}
                    />
                    <div
                      className="pointer-events-none absolute inset-0 bg-gradient-to-b from-void/80 via-void/35 to-void/90"
                      aria-hidden="true"
                    />
                    <div className="relative z-10 text-center">
                      <p className="text-xs tracking-wide text-saffron">Nakshatra</p>
                      <p className="mt-1 font-serif text-4xl font-bold text-bone sm:text-5xl">
                        {chartData?.nakshatra || "Rohiṇī"}
                      </p>
                      <p className="mt-1 text-base text-parchment-dim">
                        {chartData?.nakshatraDevanagari || "रोहिणी"} · {chartData?.rulingPlanet || "Moon"}
                      </p>
                    </div>
                    <div className="relative z-10 text-center">
                      <p className="text-xs tracking-wide text-saffron">Naming syllable</p>
                      <p className="mt-1 font-serif text-3xl text-bone sm:text-4xl">
                        {chartData?.namingSyllableDevanagari || "वा"} · {chartData?.namingSyllable || "Va"}
                      </p>
                    </div>
                  </div>
                )}

                {previewLoading && (
                  <div className="absolute inset-0 z-30 flex items-center justify-center bg-void/85 backdrop-blur-sm">
                    <div className="text-center">
                      <Loader2 className="mx-auto h-8 w-8 animate-spin text-saffron" aria-hidden="true" />
                      <p className="mt-3 text-sm text-parchment">Computing birth chart…</p>
                    </div>
                  </div>
                )}
              </PreviewShield>
            </div>
          </div>
        </div>

        <div className="mt-12 grid gap-6 border-t border-gold/12 pt-8 sm:grid-cols-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-bone">
              <Compass className="h-4 w-4 text-saffron" aria-hidden="true" />
              <h2 className="text-sm font-semibold">Deterministic astronomy</h2>
            </div>
            <p className="text-sm leading-relaxed text-parchment-dim">
              Every position, nakshatra, pada, and yantra comes from exact sidereal math — never AI guesswork.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-bone">
              <Eye className="h-4 w-4 text-saffron" aria-hidden="true" />
              <h2 className="text-sm font-semibold">6 regional traditions</h2>
            </div>
            <p className="text-sm leading-relaxed text-parchment-dim">
              Standard Vedic, Tamil Jathaka, Bengali, Malayalam, North Indian (KP), and South Indian charts.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-bone">
              <Shield className="h-4 w-4 text-saffron" aria-hidden="true" />
              <h2 className="text-sm font-semibold">Local-first privacy</h2>
            </div>
            <p className="text-sm leading-relaxed text-parchment-dim">
              Chart calculations run in your browser. Birth details are never sold or shared with third parties.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
