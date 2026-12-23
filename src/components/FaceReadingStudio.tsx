import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { Link } from "@tanstack/react-router";
import { Camera, Compass, Sparkles, Upload } from "lucide-react";
import Starfield from "~/components/Starfield";
import { Reveal, Tag } from "~/lib/ui";
import { readFace, type FaceReading } from "~/lib/face-analysis";
import {
  buildGuidedFaceReading,
  correlateFaceWithChart,
  type GuidedFaceInput,
} from "~/lib/samudrika-astro";
import { GRAHAS, RASHIS } from "~/content/vedic-mapping";
import { useChart } from "~/components/ChartProvider";
import { SamudrikaReportPanel } from "~/components/SamudrikaReportPanel";

const WASM_PATH = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const WASM_FALLBACK_PATH = "https://unpkg.com/@mediapipe/tasks-vision@1.5.0/wasm";
const FACE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const WASM_TIMEOUT_MS = 25_000;
const MAX_INFER_DIM = 960;
const AMBER = "rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const race = Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("timeout")), ms);
    }),
  ]);
  return race.finally(() => clearTimeout(timer));
}

function drawScaledToCanvas(
  source: HTMLImageElement | HTMLVideoElement,
  srcW: number,
  srcH: number,
  canvas: HTMLCanvasElement,
): void {
  const scale = Math.min(1, MAX_INFER_DIM / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.drawImage(source, 0, 0, w, h);
}

const DEFAULT_GUIDED: GuidedFaceInput = {
  faceShape: "oval",
  forehead: "broad",
  eyes: "almond",
  nose: "straight",
  jaw: "balanced",
};

export function FaceReadingStudio() {
  const { chart: userChart } = useChart();
  const [mode, setMode] = useState<"scan" | "guided">("scan");
  const [adult, setAdult] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [reading, setReading] = useState<FaceReading | null>(null);
  const [guided, setGuided] = useState<GuidedFaceInput>(DEFAULT_GUIDED);
  const [narrative, setNarrative] = useState<string | null>(null);
  const [narrating, setNarrating] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<FaceLandmarker | null>(null);
  const mountedRef = useRef(true);

  const astro = useMemo(
    () => (reading ? correlateFaceWithChart(reading, userChart) : null),
    [reading, userChart],
  );

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStreaming(false);
  }, []);

  useEffect(() => () => {
    mountedRef.current = false;
    stopCamera();
    detectorRef.current?.close?.();
  }, [stopCamera]);

  const loadDetector = useCallback(async (minConfidence = 0.35): Promise<FaceLandmarker | null> => {
    if (detectorRef.current) return detectorRef.current;
    setStatusMsg("Loading on-device Samudrika vision model…");
    let mod: typeof import("@mediapipe/tasks-vision");
    try {
      mod = await withTimeout(import("@mediapipe/tasks-vision"), WASM_TIMEOUT_MS);
    } catch {
      setOffline(true);
      setError("Vision SDK could not load. Use the Guided Samudrika Calculator tab for full astrologer calculations offline.");
      return null;
    }

    let vision: unknown = null;
    for (const wasmPath of [WASM_PATH, WASM_FALLBACK_PATH]) {
      try {
        vision = await withTimeout(mod.FilesetResolver.forVisionTasks(wasmPath), WASM_TIMEOUT_MS);
        break;
      } catch {
        continue;
      }
    }
    if (!vision) {
      setOffline(true);
      setError("Vision model CDN is unreachable on this network. Switch to the Guided Samudrika Calculator tab for instant offline calculations.");
      return null;
    }

    const { FaceLandmarker: Detector } = mod;
    for (const delegate of ["GPU", "CPU"] as const) {
      try {
        detectorRef.current = await withTimeout(
          Detector.createFromOptions(vision as never, {
            baseOptions: { modelAssetPath: FACE_MODEL, delegate },
            runningMode: "IMAGE" as const,
            numFaces: 1,
            minFaceDetectionConfidence: minConfidence,
            minFacePresenceConfidence: minConfidence,
          }),
          WASM_TIMEOUT_MS,
        );
        return detectorRef.current;
      } catch {
        continue;
      }
    }
    setOffline(true);
    setError("On-device face detector failed to start on GPU or CPU. Use the Guided Samudrika Calculator tab for instant offline analysis.");
    return null;
  }, []);

  const startCamera = useCallback(async () => {
    setError(null);
    setOffline(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }
      setStreaming(true);
    } catch (err: unknown) {
      const name = (err as { name?: string })?.name ?? "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setError("Camera access was denied — upload a clear front-facing photo or use the Guided Samudrika Calculator.");
      } else if (name === "NotFoundError") {
        setError("No camera found — upload a photo or use the Guided Samudrika Calculator.");
      } else {
        setError("Camera access failed — upload a photo or use the Guided Samudrika Calculator.");
      }
    }
  }, []);

  const analyse = useCallback(async (canvas: HTMLCanvasElement) => {
    if (!mountedRef.current) return;
    setBusy(true);
    setError(null);
    try {
      const detector = await loadDetector(0.35);
      if (!mountedRef.current) return;
      if (!detector) return;
      setStatusMsg("Measuring 468 facial landmarks…");
      let result = detector.detect(canvas);
      let landmarks = result.faceLandmarks?.[0];
      if (!landmarks || landmarks.length === 0) {
        // Retry once with slightly lower detection threshold by flipping via helper canvas contrast
        const retryCanvas = document.createElement("canvas");
        retryCanvas.width = canvas.width;
        retryCanvas.height = canvas.height;
        const rctx = retryCanvas.getContext("2d");
        if (rctx) {
          rctx.filter = "contrast(1.15) brightness(1.08)";
          rctx.drawImage(canvas, 0, 0);
          result = detector.detect(retryCanvas);
          landmarks = result.faceLandmarks?.[0];
        }
      }
      if (!landmarks || landmarks.length === 0) {
        setReading(null);
        setError("No clear face detected in this image. Please upload a well-lit, front-facing selfie (not a screenshot), or switch to the Guided Samudrika Calculator.");
        return;
      }
      const face = readFace(landmarks);
      if (!mountedRef.current) return;
      setReading(face);
      setNarrative(null);
      const overlay = overlayRef.current;
      const ctx = overlay?.getContext("2d");
      if (overlay && ctx) {
        overlay.width = canvas.width;
        overlay.height = canvas.height;
        ctx.clearRect(0, 0, overlay.width, overlay.height);
        ctx.fillStyle = face.dominant.accent;
        for (const point of landmarks) {
          ctx.beginPath();
          ctx.arc(point.x * canvas.width, point.y * canvas.height, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } catch {
      if (mountedRef.current && !offline) {
        setError("Face model could not complete analysis. Use the Guided Samudrika Calculator tab for instant offline calculations.");
      }
    } finally {
      if (mountedRef.current) {
        setBusy(false);
        setStatusMsg(null);
      }
    }
  }, [loadDetector, offline]);

  const captureFrame = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    drawScaledToCanvas(video, video.videoWidth || 640, video.videoHeight || 480, canvas);
    await analyse(canvas);
  }, [analyse]);

  const onFile = useCallback(async (file: File | undefined) => {
    const canvas = canvasRef.current;
    if (!file || !canvas) return;
    setError(null);
    let url: string | null = null;
    try {
      url = URL.createObjectURL(file);
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("image"));
        image.src = url!;
      });
      drawScaledToCanvas(image, image.naturalWidth || 640, image.naturalHeight || 480, canvas);
      await analyse(canvas);
    } catch {
      setError("That image could not be read — try a JPG or PNG selfie.");
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }, [analyse]);

  const runGuided = useCallback(() => {
    setError(null);
    setReading(buildGuidedFaceReading(guided));
    setNarrative(null);
  }, [guided]);

  const writeReading = useCallback(async () => {
    if (!reading) return;
    setNarrating(true);
    setError(null);
    try {
      const response = await fetch("/api/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope: "face",
          context: {
            face: {
              dominantSign: reading.dominant.sign,
              zone: reading.dominant.zone,
              traits: reading.dominant.traits,
              features: reading.features.map((f) => ({ label: f.label, value: f.value, reading: f.reading })),
              astroCorrelation: astro
                ? {
                    dominantPlanet: astro.planetName,
                    harmonyScore: astro.harmonyScore,
                    alignmentLabel: astro.alignmentLabel,
                  }
                : undefined,
            },
          },
        }),
      });
      const payload = (await response.json()) as { text?: unknown };
      if (!response.ok || typeof payload.text !== "string") throw new Error("interpret");
      setNarrative(payload.text);
    } catch {
      setError("Written interpretation is unavailable right now — the Samudrika & astrological calculations below are complete.");
    } finally {
      setNarrating(false);
    }
  }, [reading, astro]);

  const title = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

  return (
    <>
      <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />
      <div className="mx-auto max-w-6xl px-4 pb-16 md:px-8">
        <Reveal>
          <header className="mb-6 space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-gold">
              Sāmudrika Śāstra · On-Device Privacy · Chart Cross-Check
            </p>
            <h1 className="display text-2xl font-semibold text-bone sm:text-3xl">
              Vedic Face Reading (Mukha Sāmudrika)
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-mute">
              Scan a front-facing photo privately on your device (zero uploads) or use our offline Guided Sāmudrika Calculator — both cross-verified with your Vedic Lagna, Moon Rāśi &amp; planetary lords.
            </p>
          </header>
        </Reveal>

        <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Face analysis mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "scan"}
            onClick={() => setMode("scan")}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium transition ${
              mode === "scan"
                ? "border-gold bg-gold/15 text-gold"
                : "border-void-border bg-void/60 text-mute hover:border-gold/40 hover:text-bone"
            }`}
          >
            <Camera size={14} aria-hidden="true" />
            Photo / Camera Scan (AI)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "guided"}
            onClick={() => {
              setMode("guided");
              if (!reading) setReading(buildGuidedFaceReading(guided));
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium transition ${
              mode === "guided"
                ? "border-gold bg-gold/15 text-gold"
                : "border-void-border bg-void/60 text-mute hover:border-gold/40 hover:text-bone"
            }`}
          >
            <Compass size={14} aria-hidden="true" />
            Guided Samudrika Calculator (Offline)
          </button>
        </div>

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
          <div className="space-y-4">
            {mode === "scan" ? (
              <>
                <label className="flex items-center gap-2.5 rounded-xl border border-gold/15 bg-void/60 px-3.5 py-2.5 text-xs text-mute" htmlFor="face-adult">
                  <input
                    id="face-adult"
                    type="checkbox"
                    checked={adult}
                    onChange={(event) => setAdult(event.target.checked)}
                    className="checkbox"
                  />
                  I am 18 or older — on-device face scan is offered for adults only (no photo ever leaves your phone).
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={startCamera}
                    disabled={!adult || streaming || busy}
                    className="btn btn-primary min-h-[42px] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Camera size={14} aria-hidden="true" />
                    Use camera
                  </button>
                  <button
                    type="button"
                    onClick={captureFrame}
                    disabled={!adult || !streaming || busy}
                    className="btn btn-secondary min-h-[42px] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busy ? "Scanning…" : "Analyse frame"}
                  </button>
                  <label
                    htmlFor="face-photo"
                    className={`btn btn-secondary min-h-[42px] focus-within:outline-none focus-within:ring-2 focus-within:ring-gold/70 ${
                      adult && !busy ? "cursor-pointer" : "cursor-not-allowed opacity-50"
                    }`}
                  >
                    <Upload size={14} aria-hidden="true" />
                    Upload selfie
                    <input
                      id="face-photo"
                      aria-label="Upload front-facing selfie for face reading"
                      type="file"
                      accept="image/*"
                      disabled={!adult || busy}
                      onChange={(event) => {
                        const input = event.currentTarget;
                        void onFile(input.files?.[0]);
                        input.value = "";
                      }}
                      className="sr-only"
                    />
                  </label>
                  {streaming ? (
                    <button type="button" onClick={stopCamera} className="btn btn-secondary min-h-[42px]">
                      Stop camera
                    </button>
                  ) : null}
                </div>

                {statusMsg ? (
                  <p className="rounded-xl border border-gold/25 bg-gold/10 px-3 py-2 text-xs text-gold" role="status">
                    {statusMsg}
                  </p>
                ) : null}
                {offline ? (
                  <p className={AMBER} role="status">
                    Offline fallback ready — switch to the <strong>Guided Samudrika Calculator</strong> tab for instant astrological calculations without downloading any model.
                  </p>
                ) : null}
                {error ? <p className={AMBER} role="alert">{error}</p> : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <figure className="overflow-hidden rounded-xl border border-void-border bg-void/60">
                    <figcaption className="mono border-b border-void-border/60 px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-mute">
                      Camera preview
                    </figcaption>
                    <video ref={videoRef} playsInline muted className="block aspect-[4/3] w-full bg-void/80 object-cover" />
                  </figure>
                  <figure className="overflow-hidden rounded-xl border border-void-border bg-void/60">
                    <figcaption className="mono border-b border-void-border/60 px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-mute">
                      Analysed photo &amp; landmarks
                    </figcaption>
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-void/80">
                      <canvas ref={canvasRef} className="block h-full w-full object-contain" />
                      <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 block h-full w-full object-contain" />
                    </div>
                  </figure>
                </div>
              </>
            ) : (
              <div className="panel space-y-4 p-5">
                <div>
                  <h2 className="display text-lg font-medium text-bone">Guided Sāmudrika Assessment</h2>
                  <p className="mt-1 text-xs text-mute">
                    Select your observed facial proportions — calculates your classical Rāśi archetype, planetary lord harmony, and Vedic remedies instantaneously offline.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs text-mute">
                    Face shape (Mukha Ākāra)
                    <select
                      value={guided.faceShape}
                      onChange={(e) => setGuided({ ...guided, faceShape: e.target.value as GuidedFaceInput["faceShape"] })}
                      className="mt-1 w-full rounded-xl border border-gold/20 bg-void/80 px-3 py-2 text-sm text-bone"
                    >
                      <option value="oval">Oval (Tulā / Balanced)</option>
                      <option value="round">Round (Karka / Lunar)</option>
                      <option value="square">Square (Makara / Structured)</option>
                      <option value="long">Long (Kanyā / Analytical)</option>
                      <option value="heart">Heart (Siṃha / Solar)</option>
                    </select>
                  </label>
                  <label className="block text-xs text-mute">
                    Forehead (Lalāṭa)
                    <select
                      value={guided.forehead}
                      onChange={(e) => setGuided({ ...guided, forehead: e.target.value as GuidedFaceInput["forehead"] })}
                      className="mt-1 w-full rounded-xl border border-gold/20 bg-void/80 px-3 py-2 text-sm text-bone"
                    >
                      <option value="broad">Broad (Expansive Guru buddhi)</option>
                      <option value="balanced">Balanced (Even proportion)</option>
                      <option value="compact">Compact (Focused practical)</option>
                    </select>
                  </label>
                  <label className="block text-xs text-mute">
                    Eyes (Netra)
                    <select
                      value={guided.eyes}
                      onChange={(e) => setGuided({ ...guided, eyes: e.target.value as GuidedFaceInput["eyes"] })}
                      className="mt-1 w-full rounded-xl border border-gold/20 bg-void/80 px-3 py-2 text-sm text-bone"
                    >
                      <option value="large">Large &amp; expressive</option>
                      <option value="almond">Almond &amp; balanced</option>
                      <option value="deep">Deep-set &amp; observant</option>
                    </select>
                  </label>
                  <label className="block text-xs text-mute">
                    Nose bridge (Nāsikā)
                    <select
                      value={guided.nose}
                      onChange={(e) => setGuided({ ...guided, nose: e.target.value as GuidedFaceInput["nose"] })}
                      className="mt-1 w-full rounded-xl border border-gold/20 bg-void/80 px-3 py-2 text-sm text-bone"
                    >
                      <option value="prominent">Prominent &amp; regal</option>
                      <option value="straight">Straight &amp; symmetrical</option>
                      <option value="soft">Soft &amp; rounded</option>
                    </select>
                  </label>
                  <label className="block text-xs text-mute sm:col-span-2">
                    Jawline (Hanu)
                    <select
                      value={guided.jaw}
                      onChange={(e) => setGuided({ ...guided, jaw: e.target.value as GuidedFaceInput["jaw"] })}
                      className="mt-1 w-full rounded-xl border border-gold/20 bg-void/80 px-3 py-2 text-sm text-bone"
                    >
                      <option value="defined">Defined &amp; resolute (Śani / Maṅgala)</option>
                      <option value="balanced">Balanced &amp; harmonic</option>
                      <option value="tapered">Tapered &amp; refined</option>
                    </select>
                  </label>
                </div>
                <button type="button" onClick={runGuided} className="btn btn-primary min-h-[44px] w-full">
                  <Sparkles size={15} aria-hidden="true" />
                  Calculate Sāmudrika &amp; Chart Alignment
                </button>
              </div>
            )}
          </div>

          <aside className="space-y-4" aria-live="polite" aria-busy={busy || narrating}>
            {reading && astro ? (
              <>
                <Reveal>
                  <div className="panel space-y-3 border-gold/25 p-5">
                    {(() => {
                      const rashi = RASHIS.find((r) => r.english.toLowerCase() === reading.dominant.sign.toLowerCase());
                      const lord = rashi ? GRAHAS[rashi.lord] : null;
                      return (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Sāmudrika Match</p>
                            <Tag tone="gold">{rashi ? `${rashi.name} (${rashi.devanagari})` : title(reading.dominant.sign)}</Tag>
                          </div>
                          <p className="display text-xl font-semibold text-bone">
                            {title(reading.dominant.sign)} — {reading.dominant.zone}
                          </p>
                          <div className="rounded-xl border border-gold/20 bg-gold/[0.06] p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-gold">
                                Planetary Harmony ({astro.planetName} {astro.planetDevanagari})
                              </span>
                              <span className="font-mono text-sm font-semibold tabular-nums text-bone">
                                {astro.harmonyScore}/100
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-void-border">
                              <div className="h-full rounded-full bg-gradient-to-r from-gold-deep to-gold" style={{ width: `${astro.harmonyScore}%` }} />
                            </div>
                            <p className="mt-1.5 text-[11px] text-mute">{astro.alignmentLabel}</p>
                          </div>
                          {lord ? (
                            <p className="text-xs text-gold">Ruling Graha: {lord.name} ({lord.devanagari})</p>
                          ) : null}
                          <ul className="space-y-1 text-xs text-mute">
                            {astro.chartNotes.map((note, idx) => (
                              <li key={idx} className="leading-relaxed">• {note}</li>
                            ))}
                          </ul>
                          <p className="text-sm leading-6 text-bone">{reading.summary}</p>
                        </>
                      );
                    })()}
                  </div>
                </Reveal>

                <Reveal>
                  <div className="panel space-y-2.5 p-5">
                    <p className="mono text-[10px] uppercase tracking-[0.22em] text-gold">Classical Upāya (Remedy)</p>
                    <p className="display text-base text-bone">{astro.remedy.deity}</p>
                    <p className="text-lg text-gold">{astro.remedy.mantraDevanagari}</p>
                    <p className="text-xs italic text-mute">{astro.remedy.mantraRoman}</p>
                    <p className="text-xs text-mute">Day: <span className="text-bone">{astro.remedy.day}</span> · {astro.remedy.focus}</p>
                    <div className="flex flex-wrap gap-2 pt-2">
                      <Link to="/deity-wallpaper" className="btn btn-secondary min-h-[38px] text-xs">
                        Deity Mantra Wallpaper →
                      </Link>
                      {!userChart ? (
                        <Link to="/chart" className="btn btn-secondary min-h-[38px] text-xs">
                          Link Birth Chart →
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </Reveal>

                <Reveal>
                  <SamudrikaReportPanel
                    kind="face"
                    face={reading}
                    astro={astro}
                    personName={userChart?.input?.name}
                  />
                </Reveal>

                <Reveal>
                  <div className="panel p-5">
                    <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Feature Readings</p>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-void-border">
                            <th scope="col" className="py-2 pr-3 font-medium text-mute">Feature</th>
                            <th scope="col" className="py-2 pr-3 font-medium text-mute">Reading</th>
                            <th scope="col" className="py-2 font-medium text-mute">Ratio</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reading.features.map((feature) => (
                            <tr key={feature.key} className="border-b border-void-border/60">
                              <td className="py-2 pr-3 text-bone">{feature.label}</td>
                              <td className="py-2 pr-3 text-mute">{feature.reading}</td>
                              <td className="py-2 font-mono tabular-nums text-mute">{feature.value.toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </Reveal>

                <Reveal>
                  <div className="panel p-5">
                    <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">AI Written Synthesis</p>
                    <button type="button" onClick={writeReading} disabled={narrating} className="btn btn-primary mt-3 min-h-[42px] w-full">
                      {narrating ? "Writing…" : "Write detailed reading"}
                    </button>
                    {narrative ? (
                      <div className="mt-3 whitespace-pre-line rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm leading-relaxed text-amber-100">
                        {narrative}
                      </div>
                    ) : null}
                    <p className="mt-3 text-xs leading-5 text-mute">{reading.disclaimer}</p>
                    <p className="mt-1 text-xs leading-5 text-mute">{reading.caveat}</p>
                  </div>
                </Reveal>
              </>
            ) : (
              <Reveal>
                <div className="panel space-y-3 p-5">
                  <p className="display text-lg text-bone">Ready for your Sāmudrika reading</p>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-mute">
                    <li>• Use a clear, evenly lit, front-facing selfie (avoid social media screenshots).</li>
                    <li>• Keep face straight and unobstructed for accurate landmark ratios.</li>
                    <li>• On slow networks or without a selfie, switch to the offline Guided Calculator.</li>
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("guided");
                      setReading(buildGuidedFaceReading(guided));
                    }}
                    className="btn btn-primary min-h-[42px] w-full"
                  >
                    <Compass size={14} aria-hidden="true" />
                    Try Guided Samudrika Calculator
                  </button>
                </div>
              </Reveal>
            )}
          </aside>
        </section>
      </div>
    </>
  );
}
