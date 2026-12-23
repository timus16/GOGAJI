import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Download, FileText, Pause, Play, Square, Volume2 } from "lucide-react";
import { UpiCheckout } from "~/components/UpiCheckout";
import { DISPLAY_PRICES } from "~/lib/pricing";
import type { FaceReading } from "~/lib/face-analysis";
import type { PalmReading } from "~/lib/palm-analysis";
import type { AstroCorrelation, HandSide } from "~/lib/samudrika-astro";
import {
  buildAstrologerScript,
  buildSamudrikaReportHtml,
  buildSevenDayUpaya,
  getVedicAttributes,
  type SamudrikaKind,
  type VoiceLang,
} from "~/lib/samudrika-report";
import { downloadBlob } from "~/lib/exporter";
import { userScopedKey } from "~/lib/user-storage";

interface SamudrikaReportPanelProps {
  kind: SamudrikaKind;
  face?: FaceReading | null;
  palm?: PalmReading | null;
  astro: AstroCorrelation;
  handSide?: HandSide;
  personName?: string;
}

const CHECK_KEY_PREFIX = "nc.samudrika.upaya.";

export function SamudrikaReportPanel({
  kind,
  face,
  palm,
  astro,
  handSide,
  personName,
}: SamudrikaReportPanelProps) {
  const [voiceLang, setVoiceLang] = useState<VoiceLang>("hinglish");
  const [rate, setRate] = useState<number>(0.95);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [downloadingAudio, setDownloadingAudio] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [unlockedUrl, setUnlockedUrl] = useState<string | null>(null);
  const [completedDays, setCompletedDays] = useState<number[]>([]);
  const mountedRef = useRef(true);

  const storageKey = userScopedKey(`${CHECK_KEY_PREFIX}${kind}.${astro.dominantPlanet}`);
  const attrs = useMemo(() => getVedicAttributes(astro.dominantPlanet), [astro.dominantPlanet]);
  const upayaSteps = useMemo(() => buildSevenDayUpaya(astro), [astro]);

  const scriptText = useMemo(
    () =>
      buildAstrologerScript({
        kind,
        lang: voiceLang,
        face,
        palm,
        astro,
        handSide,
        personName,
      }),
    [kind, voiceLang, face, palm, astro, handSide, personName],
  );

  const teaserText = useMemo(
    () => scriptText.slice(0, 220).trim() + (scriptText.length > 220 ? "…" : ""),
    [scriptText],
  );

  const unlockedToken = useMemo(() => {
    if (!unlockedUrl) return "";
    const parts = unlockedUrl.split("/").filter(Boolean);
    return parts[parts.length - 1] ?? "";
  }, [unlockedUrl]);

  useEffect(() => {
    const loadTracker = () => {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved) as unknown;
          if (Array.isArray(parsed)) {
            setCompletedDays(parsed.filter((n): n is number => typeof n === "number"));
            return;
          }
        }
        setCompletedDays([]);
      } catch {
        setCompletedDays([]);
      }
    };
    loadTracker();
    const onClear = () => setCompletedDays([]);
    window.addEventListener("nc:user-data-cleared", onClear);
    window.addEventListener("nc:user-scope-changed", loadTracker);
    return () => {
      window.removeEventListener("nc:user-data-cleared", onClear);
      window.removeEventListener("nc:user-scope-changed", loadTracker);
    };
  }, [storageKey]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleDay = (day: number) => {
    setCompletedDays((prev) => {
      const next = prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const stopSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    setPaused(false);
  }, []);

  const speak = useCallback(
    (full: boolean) => {
      setVoiceNotice(null);
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setVoiceNotice("Browser voice playback is not supported here — download the PDF dossier to read your full script.");
        return;
      }
      const synth = window.speechSynthesis;
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(full ? scriptText : teaserText);
      utterance.rate = rate;
      utterance.pitch = 1.0;
      const targetLang = voiceLang === "hi" ? "hi-IN" : "en-IN";
      utterance.lang = targetLang;
      const voices = synth.getVoices();
      const matched =
        voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ??
        voices.find((v) => v.lang.toLowerCase().startsWith(voiceLang === "hi" ? "hi" : "en"));
      if (matched) utterance.voice = matched;
      utterance.onend = () => {
        if (mountedRef.current) {
          setSpeaking(false);
          setPaused(false);
        }
      };
      utterance.onerror = () => {
        if (mountedRef.current) {
          setSpeaking(false);
          setPaused(false);
          setVoiceNotice("Audio playback stopped. Try another browser voice or download the script dossier.");
        }
      };
      setSpeaking(true);
      setPaused(false);
      synth.speak(utterance);
    },
    [rate, scriptText, teaserText, voiceLang],
  );

  const togglePause = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    if (paused) {
      synth.resume();
      setPaused(false);
    } else {
      synth.pause();
      setPaused(true);
    }
  };

  const handleDownloadPdf = () => {
    const html = buildSamudrikaReportHtml({
      kind,
      face,
      palm,
      astro,
      handSide,
      personName,
      scriptText,
    });
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    downloadBlob(blob, `nakshatra-${kind}-samudrika-report.html`);
    setVoiceNotice("Full report downloaded! Open the file and tap 'Print / Save as PDF' for a crisp A4 PDF.");
  };

  const handleDownloadVoice = async () => {
    setDownloadingAudio(true);
    setVoiceNotice(null);
    try {
      const res = await fetch("/api/samudrika/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: scriptText,
          lang: voiceLang,
          wallpaperToken: unlockedToken,
        }),
      });
      const contentType = res.headers.get("content-type") ?? "";
      if (res.ok && contentType.includes("audio/")) {
        const blob = await res.blob();
        downloadBlob(blob, `nakshatra-${kind}-voice-reading-${voiceLang}.wav`);
        setVoiceNotice("Voice reading (.wav) downloaded successfully.");
      } else {
        setVoiceNotice("Studio WAV export is unavailable right now — use the Listen button above for instant voice playback.");
      }
    } catch {
      setVoiceNotice("Could not reach audio generator — use the Listen button above for instant playback.");
    } finally {
      setDownloadingAudio(false);
    }
  };

  const checkoutPurchase = useMemo(
    () => ({
      sku: "samudrika_report" as const,
      chartSummary: `${kind === "face" ? "Mukha" : "Hasta"} Samudrika · ${astro.planetName} · ${astro.harmonyScore}/100`,
      conditions: astro.alignmentLabel,
      reading: scriptText.slice(0, 600),
      wallpaperPrompt: `${kind === "face" ? "Face" : "Palm"} Samudrika PDF & Voice Dossier (${voiceLang})`,
      presetId: `samudrika-${kind}`,
    }),
    [kind, astro.planetName, astro.harmonyScore, astro.alignmentLabel, scriptText, voiceLang],
  );

  return (
    <div className="space-y-4">
      <div className="panel space-y-3 p-5">
        <p className="mono text-[10px] uppercase tracking-[0.22em] text-gold">Auspicious Vedic Attributes</p>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl border border-void-border/70 bg-void/50 p-2.5">
            <span className="block text-[10px] uppercase tracking-wider text-mute">Gemstone</span>
            <span className="mt-0.5 block font-medium text-bone">{attrs.luckyGemstone}</span>
          </div>
          <div className="rounded-xl border border-void-border/70 bg-void/50 p-2.5">
            <span className="block text-[10px] uppercase tracking-wider text-mute">Lucky Color</span>
            <span className="mt-0.5 flex items-center gap-1.5 font-medium text-bone">
              <span className="inline-block h-2.5 w-2.5 rounded-full border border-white/30" style={{ backgroundColor: attrs.luckyColorHex }} />
              {attrs.luckyColor}
            </span>
          </div>
          <div className="rounded-xl border border-void-border/70 bg-void/50 p-2.5">
            <span className="block text-[10px] uppercase tracking-wider text-mute">Metal</span>
            <span className="mt-0.5 block font-medium text-bone">{attrs.luckyMetal}</span>
          </div>
          <div className="rounded-xl border border-void-border/70 bg-void/50 p-2.5">
            <span className="block text-[10px] uppercase tracking-wider text-mute">Direction &amp; No.</span>
            <span className="mt-0.5 block font-medium text-bone">{attrs.luckyDirection} · #{attrs.luckyNumber}</span>
          </div>
        </div>
      </div>

      <div className="panel space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="mono text-[10px] uppercase tracking-[0.22em] text-gold">7-Day Upāya Tracker</p>
          <span className="font-mono text-[11px] tabular-nums text-mute">{completedDays.length}/7 done</span>
        </div>
        <ul className="space-y-2">
          {upayaSteps.map((step) => {
            const done = completedDays.includes(step.day);
            return (
              <li key={step.day}>
                <button
                  type="button"
                  onClick={() => toggleDay(step.day)}
                  aria-pressed={done}
                  className={`flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left text-xs transition ${
                    done
                      ? "border-jade/40 bg-jade/10 text-bone"
                      : "border-void-border/70 bg-void/40 text-mute hover:border-gold/40"
                  }`}
                >
                  <CheckCircle2
                    size={15}
                    className={`mt-0.5 shrink-0 ${done ? "text-jade" : "text-mute/50"}`}
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="block font-medium text-bone">
                      Day {step.day}: {step.title}
                    </strong>
                    <span className="mt-0.5 block leading-relaxed">{step.action}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="panel space-y-3.5 border-gold/30 bg-gold/[0.04] p-5">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="mono text-[10px] uppercase tracking-[0.22em] text-gold">PDF Dossier &amp; Voice Reading</p>
            <h3 className="display mt-1 text-lg text-bone">Downloadable Report Pack</h3>
          </div>
          <span className="font-mono text-2xl tabular-nums text-gold">{DISPLAY_PRICES.samudrika_report}</span>
        </div>
        <p className="text-xs leading-relaxed text-mute">
          Hear a free preview below or unlock the complete A4 printable PDF dossier, full spoken astrologer reading (English / Hinglish / Hindi), and downloadable audio file for {DISPLAY_PRICES.samudrika_report}.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-gold/20 bg-void/70 p-0.5 text-[11px]" role="group" aria-label="Voice language">
            {(["en", "hinglish", "hi"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  stopSpeech();
                  setVoiceLang(code);
                }}
                aria-pressed={voiceLang === code}
                className={`rounded-md px-2.5 py-1 capitalize transition ${
                  voiceLang === code ? "bg-gold/20 text-gold font-medium" : "text-mute hover:text-bone"
                }`}
              >
                {code === "hi" ? "हिंदी" : code === "hinglish" ? "Hinglish" : "English"}
              </button>
            ))}
          </div>
          <label className="ml-auto flex items-center gap-1.5 text-[11px] text-mute">
            Speed
            <select
              aria-label="Voice playback speed"
              value={String(rate)}
              onChange={(e) => setRate(Number(e.target.value))}
              className="rounded-lg border border-gold/20 bg-void/80 px-2 py-1 text-[11px] text-bone"
            >
              <option value="0.85">0.85×</option>
              <option value="0.95">1×</option>
              <option value="1.15">1.15×</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          {!speaking ? (
            <button
              type="button"
              onClick={() => speak(Boolean(unlockedUrl))}
              className="btn btn-secondary min-h-[40px] flex-1 text-xs"
            >
              <Volume2 size={14} aria-hidden="true" />
              {unlockedUrl ? "Play Full Voice Reading" : "Listen Free Teaser (15s)"}
            </button>
          ) : (
            <>
              <button type="button" onClick={togglePause} className="btn btn-secondary min-h-[40px] flex-1 text-xs">
                {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
                {paused ? "Resume" : "Pause"}
              </button>
              <button type="button" onClick={stopSpeech} className="btn btn-secondary min-h-[40px] px-3 text-xs" aria-label="Stop voice playback">
                <Square size={13} aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {unlockedUrl ? (
          <div className="space-y-2 border-t border-gold/20 pt-3">
            <p className="text-xs font-medium text-jade">Report unlocked — ready to download!</p>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="btn btn-primary min-h-[44px] w-full text-xs"
            >
              <FileText size={15} aria-hidden="true" />
              Download Printable PDF Dossier
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadVoice()}
              disabled={downloadingAudio}
              className="btn btn-secondary min-h-[42px] w-full text-xs disabled:opacity-60"
            >
              <Download size={14} aria-hidden="true" />
              {downloadingAudio ? "Preparing Audio…" : "Download Voice Reading (.wav)"}
            </button>
          </div>
        ) : (
          <div className="border-t border-gold/20 pt-3">
            <UpiCheckout
              purchase={checkoutPurchase}
              name={personName}
              label={`Unlock PDF + Voice Report — ${DISPLAY_PRICES.samudrika_report}`}
              onUnlocked={(url) => setUnlockedUrl(url)}
            />
          </div>
        )}

        {voiceNotice ? (
          <p role="status" className="rounded-lg border border-gold/20 bg-void/60 px-3 py-2 text-[11px] leading-relaxed text-amber-100">
            {voiceNotice}
          </p>
        ) : null}
      </div>
    </div>
  );
}
