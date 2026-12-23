import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import { Link } from "@tanstack/react-router";
import { Camera, Compass, Sparkles, Upload } from "lucide-react";
import Starfield from "~/components/Starfield";
import { Reveal, Tag } from "~/lib/ui";
import {
  detectPalmLines,
  readPalm,
  type PalmLandmark,
  type PalmReading,
  type PalmRoi,
} from "~/lib/palm-analysis";
import {
  buildGuidedPalmReading,
  correlatePalmWithChart,
  type GuidedPalmInput,
  type HandSide,
} from "~/lib/samudrika-astro";
import { GRAHAS, RASHIS, type PlanetKey } from "~/content/vedic-mapping";
import { useChart } from "~/components/ChartProvider";
import { SamudrikaReportPanel } from "~/components/SamudrikaReportPanel";

const WASM_PATH = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const WASM_FALLBACK_PATH = "https://unpkg.com/@mediapipe/tasks-vision@1.5.0/wasm";
const HAND_MODEL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const SANSKRIT_LINES: Record<string, string> = {
  life: "Āyu Rekhā",
  head: "Mastiṣka Rekhā",
  heart: "Hṛdaya Rekhā",
  fate: "Bhāgya Rekhā",
};
const SANSKRIT_MOUNTS: Record<string, { label: string; planet: PlanetKey }> = {
  jupiter: { label: "Guru Parvata", planet: "jupiter" },
  saturn: { label: "Śani Parvata", planet: "saturn" },
  apollo: { label: "Sūrya Parvata", planet: "sun" },
  mercury: { label: "Budha Parvata", planet: "mercury" },
  mars: { label: "Maṅgala Parvata", planet: "mars" },
  moon: { label: "Candra Parvata", planet: "moon" },
  venus: { label: "Śukra Parvata", planet: "venus" },
};
const WASM_TIMEOUT_MS = 25_000;
const MAX_INFER_DIM = 960;
const AMBER = "rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100";
const HAND_CONNECTIONS: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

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

function palmRoi(landmarks: readonly PalmLandmark[], width: number, height: number): PalmRoi {
  const indices = [0, 1, 2, 5, 9, 13, 17];
  const xs: number[] = [];
  const ys: number[] = [];
  for (const index of indices) {
    const point = landmarks[index];
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    xs.push(point.x * width);
    ys.push(point.y * height);
  }
  if (xs.length === 0 || ys.length === 0) {
    return { x: 0, y: 0, width: Math.max(1, width), height: Math.max(1, height) };
  }
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const padX = (maxX - minX) * 0.15;
  const padY = (maxY - minY) * 0.15;
  const x = Math.max(0, Math.floor(minX - padX));
  const y = Math.max(0, Math.floor(minY - padY));
  const right = Math.min(width, Math.ceil(maxX + padX));
  const bottom = Math.min(height, Math.ceil(maxY + padY));
  return { x, y, width: Math.max(1, right - x), height: Math.max(1, bottom - y) };
}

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

const DEFAULT_GUIDED: GuidedPalmInput = {
  handSide: "right",
  palmShape: "earth",
  dominantMount: "jupiter",
  lifeLine: "deep",
  headLine: "curved",
  heartLine: "curved",
  fateLine: "strong",
};

export function PalmReadingStudio() {
  const { chart: userChart } = useChart();
  const [mode, setMode] = useState<"scan" | "guided">("scan");
  const [handSide, setHandSide] = useState<HandSide>("right");
  const [streaming, setStreaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [reading, setReading] = useState<PalmReading | null>(null);
  const [guided, setGuided] = useState<GuidedPalmInput>(DEFAULT_GUIDED);
  const [narrative, setNarrative] = useState<string | null>(null);
  const [narrating, setNarrating] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<HandLandmarker | null>(null);
  const mountedRef = useRef(true);

  const astro = useMemo(
    () => (reading ? correlatePalmWithChart(reading, userChart) : null),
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

  const loadDetector = useCallback(async (): Promise<HandLandmarker | null> => {
    if (detectorRef.current) return detectorRef.current;
    setStatusMsg("Loading on-device Hasta vision model…");
    let mod: typeof import("@mediapipe/tasks-vision");
    try {
      mod = await withTimeout(import("@mediapipe/tasks-vision"), WASM_TIMEOUT_MS);
    } catch {
      setOffline(true);
      setError("Vision SDK could not load. Use the Guided Hasta Calculator tab for instant offline calculations.");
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
      setError("Vision model CDN is unreachable on this network. Switch to the Guided Hasta Calculator tab for instant offline readings.");
      return null;
    }
    const { HandLandmarker: Detector } = mod;
    for (const delegate of ["GPU", "CPU"] as const) {
      try {
        detectorRef.current = await withTimeout(
          Detector.createFromOptions(vision as never, {
            baseOptions: { modelAssetPath: HAND_MODEL, delegate },
            runningMode: "IMAGE" as const,
            numHands: 1,
            minHandDetectionConfidence: 0.35,
            minHandPresenceConfidence: 0.35,
          }),
          WASM_TIMEOUT_MS,
        );
        return detectorRef.current;
      } catch {
        continue;
      }
    }
    setOffline(true);
    setError("On-device hand detector failed on GPU and CPU. Use the Guided Hasta Calculator tab for instant offline calculations.");
    return null;
  }, []);

  const startCamera = useCallback(async () => {
    setError(null);
    setOffline(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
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
        setError("Camera access was denied — upload an open-palm photo or use the Guided Hasta Calculator.");
      } else {
        setError("Camera could not open — upload an open-palm photo or use the Guided Hasta Calculator.");
      }
    }
  }, []);

  const analyse = useCallback(async (canvas: HTMLCanvasElement) => {
    if (!mountedRef.current) return;
    setBusy(true);
    setError(null);
    try {
      const detector = await loadDetector();
      if (!mountedRef.current) return;
      if (!detector) return;
      setStatusMsg("Mapping 21 hand landmarks & palm lines…");
      let result = detector.detect(canvas);
      let landmarks = result.landmarks?.[0];
      if (!landmarks || landmarks.length === 0) {
        const retryCanvas = document.createElement("canvas");
        retryCanvas.width = canvas.width;
        retryCanvas.height = canvas.height;
        const rctx = retryCanvas.getContext("2d");
        if (rctx) {
          rctx.filter = "contrast(1.18) brightness(1.08)";
          rctx.drawImage(canvas, 0, 0);
          result = detector.detect(retryCanvas);
          landmarks = result.landmarks?.[0];
        }
      }
      if (!landmarks || landmarks.length === 0) {
        setReading(null);
        setError("No open palm detected in this image. Please upload a clear, well-lit open palm photo (not a screenshot), or switch to the Guided Hasta Calculator.");
        return;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const roi = palmRoi(landmarks, canvas.width, canvas.height);
      const imageData = ctx.getImageData(roi.x, roi.y, roi.width, roi.height);
      const thumbOnRight = landmarks[2].x > landmarks[17].x;
      const lines = detectPalmLines(imageData, { x: 0, y: 0, width: roi.width, height: roi.height }, thumbOnRight);
      const palm = readPalm(landmarks, lines);
      if (!mountedRef.current) return;
      setReading({
        ...palm,
        handTypeTraits: [
          handSide === "right" ? "Right hand (Karma / active path)" : "Left hand (Prārabdha / innate path)",
          ...palm.handTypeTraits,
        ],
      });
      setNarrative(null);
      const overlay = overlayRef.current;
      const octx = overlay?.getContext("2d");
      if (overlay && octx) {
        overlay.width = canvas.width;
        overlay.height = canvas.height;
        octx.clearRect(0, 0, overlay.width, overlay.height);
        octx.strokeStyle = "rgba(232, 192, 106, 0.9)";
        octx.lineWidth = 2;
        for (const [from, to] of HAND_CONNECTIONS) {
          const a = landmarks[from];
          const b = landmarks[to];
          if (!a || !b) continue;
          octx.beginPath();
          octx.moveTo(a.x * canvas.width, a.y * canvas.height);
          octx.lineTo(b.x * canvas.width, b.y * canvas.height);
          octx.stroke();
        }
        octx.strokeStyle = "rgba(120, 200, 255, 0.85)";
        octx.lineWidth = 1.5;
        octx.strokeRect(roi.x, roi.y, roi.width, roi.height);
        octx.fillStyle = "#e8c06a";
        octx.font = "bold 11px sans-serif";
        const mountMarkers: Array<[number, string]> = [
          [5, "Guru"],
          [9, "Śani"],
          [13, "Sūrya"],
          [17, "Budha"],
        ];
        for (const [idx, label] of mountMarkers) {
          const p = landmarks[idx];
          if (p) octx.fillText(label, p.x * canvas.width - 12, p.y * canvas.height - 6);
        }
      }
    } catch {
      if (mountedRef.current && !offline) {
        setError("Palm analysis could not finish. Switch to the Guided Hasta Calculator tab for instant offline calculations.");
      }
    } finally {
      if (mountedRef.current) {
        setBusy(false);
        setStatusMsg(null);
      }
    }
  }, [loadDetector, offline, handSide]);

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
        image.src = url as string;
      });
      drawScaledToCanvas(image, image.naturalWidth || 640, image.naturalHeight || 480, canvas);
      await analyse(canvas);
    } catch {
      setError("That image could not be read — try a JPG or PNG photo of your open palm.");
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }, [analyse]);

  const runGuided = useCallback(() => {
    setError(null);
    setReading(buildGuidedPalmReading({ ...guided, handSide }));
    setNarrative(null);
  }, [guided, handSide]);

  const writeReading = useCallback(async () => {
    if (!reading) return;
    setNarrating(true);
    setError(null);
    try {
      const response = await fetch("/api/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope: "palm",
          context: {
            palm: {
              handSide,
              handType: reading.handType,
              handTypeLabel: reading.handTypeLabel,
              traits: reading.handTypeTraits,
              lines: reading.lines.map((l) => ({ key: l.key, found: l.found, length: l.length, clarity: l.clarity })),
              mounts: reading.mounts.map((m) => ({ key: m.key, prominence: m.prominence })),
              astroCorrelation: astro
                ? { dominantPlanet: astro.planetName, harmonyScore: astro.harmonyScore, alignmentLabel: astro.alignmentLabel }
                : undefined,
            },
          },
        }),
      });
      const payload = (await response.json()) as { text?: unknown };
      if (!response.ok || typeof payload.text !== "string") throw new Error("interpret");
      setNarrative(payload.text);
    } catch {
      setError("Written interpretation is unavailable right now — the Hasta Sāmudrika & astrological calculations below are complete.");
    } finally {
      setNarrating(false);
    }
  }, [reading, handSide, astro]);

  return (
    <>
      <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />
      <div className="mx-auto max-w-6xl px-4 pb-16 md:px-8">
        <Reveal>
          <header className="mb-6 space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-gold">
              Hasta Sāmudrika · Navagraha Parvata · Chart Cross-Check
            </p>
            <h1 className="display text-2xl font-semibold text-bone sm:text-3xl">
              Vedic Palm Reading (Hasta Sāmudrika)
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-mute">
              Analyse an open palm privately on your device (zero uploads) or use our offline Guided Hasta Calculator — mapping Āyu, Mastiṣka, Hṛdaya, Bhāgya Rekhās and Navagraha mounts directly to your birth chart.
            </p>
          </header>
        </Reveal>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Palm analysis mode">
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
                if (!reading) setReading(buildGuidedPalmReading({ ...guided, handSide }));
              }}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium transition ${
                mode === "guided"
                  ? "border-gold bg-gold/15 text-gold"
                  : "border-void-border bg-void/60 text-mute hover:border-gold/40 hover:text-bone"
              }`}
            >
              <Compass size={14} aria-hidden="true" />
              Guided Hasta Calculator (Offline)
            </button>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-gold/20 bg-void/60 p-1">
            <button
              type="button"
              onClick={() => setHandSide("right")}
              className={`min-h-[34px] rounded-lg px-3 text-xs transition ${handSide === "right" ? "bg-gold/20 text-gold font-medium" : "text-mute hover:text-bone"}`}
            >
              Right (Karma)
            </button>
            <button
              type="button"
              onClick={() => setHandSide("left")}
              className={`min-h-[34px] rounded-lg px-3 text-xs transition ${handSide === "left" ? "bg-gold/20 text-gold font-medium" : "text-mute hover:text-bone"}`}
            >
              Left (Prārabdha)
            </button>
          </div>
        </div>

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
          <div className="space-y-4">
            {mode === "scan" ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="btn btn-primary min-h-[42px] whitespace-nowrap" onClick={() => void startCamera()} disabled={streaming || busy}>
                    <Camera size={14} aria-hidden="true" />
                    Use camera
                  </button>
                  <button type="button" className="btn btn-secondary min-h-[42px] whitespace-nowrap" onClick={() => void captureFrame()} disabled={!streaming || busy}>
                    {busy ? "Scanning…" : "Analyse frame"}
                  </button>
                  <label htmlFor="palm-photo" className="btn btn-secondary min-h-[42px] cursor-pointer whitespace-nowrap focus-within:outline-none focus-within:ring-2 focus-within:ring-gold/70">
                    <Upload size={14} aria-hidden="true" />
                    Upload palm photo
                    <input
                      id="palm-photo"
                      aria-label="Upload open palm photo for palm reading"
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={busy}
                      onChange={(event) => {
                        const input = event.currentTarget;
                        void onFile(input.files?.[0]);
                        input.value = "";
                      }}
                    />
                  </label>
                  {streaming ? (
                    <button type="button" className="btn btn-secondary min-h-[42px]" onClick={stopCamera}>Stop camera</button>
                  ) : null}
                </div>

                {statusMsg ? (
                  <p className="rounded-xl border border-gold/25 bg-gold/10 px-3 py-2 text-xs text-gold" role="status">
                    {statusMsg}
                  </p>
                ) : null}
                {offline ? (
                  <p className={AMBER} role="status">
                    Offline fallback ready — switch to the <strong>Guided Hasta Calculator</strong> tab for instant astrological calculations without downloading any model.
                  </p>
                ) : null}
                {error ? <p className={AMBER} role="alert">{error}</p> : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <figure className="overflow-hidden rounded-xl border border-void-border bg-void/60">
                    <figcaption className="mono border-b border-void-border/60 px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-mute">
                      Camera preview
                    </figcaption>
                    <video ref={videoRef} className="block aspect-[4/3] w-full bg-void/80 object-cover" autoPlay muted playsInline />
                  </figure>
                  <figure className="overflow-hidden rounded-xl border border-void-border bg-void/60">
                    <figcaption className="mono border-b border-void-border/60 px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-mute">
                      Analysed palm &amp; Parvatas
                    </figcaption>
                    <div className="relative aspect-[4/3] w-full bg-void/80">
                      <canvas ref={canvasRef} className="block h-full w-full object-contain" />
                      <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 block h-full w-full object-contain" />
                    </div>
                  </figure>
                </div>
              </>
            ) : (
              <div className="panel space-y-4 p-5">
                <div>
                  <h2 className="display text-lg font-medium text-bone">Guided Hasta Sāmudrika Calculator</h2>
                  <p className="mt-1 text-xs text-mute">
                    Select your hand element, prominent Navagraha mount, and four major Rekhās — works 100% offline with instant birth-chart harmony &amp; remedy mapping.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs text-mute">
                    Hand element (Tattva)
                    <select value={guided.palmShape} onChange={(e) => setGuided({ ...guided, palmShape: e.target.value as GuidedPalmInput["palmShape"] })} className="mt-1 w-full rounded-xl border border-gold/20 bg-void/80 px-3 py-2 text-sm text-bone">
                      <option value="earth">Earth (Pṛthvī — Square, shorter fingers)</option>
                      <option value="air">Air (Vāyu — Square, long fingers)</option>
                      <option value="fire">Fire (Agni — Rectangular, short fingers)</option>
                      <option value="water">Water (Jala — Rectangular, long fingers)</option>
                    </select>
                  </label>
                  <label className="block text-xs text-mute">
                    Strongest Navagraha Parvata (Mount)
                    <select value={guided.dominantMount} onChange={(e) => setGuided({ ...guided, dominantMount: e.target.value as GuidedPalmInput["dominantMount"] })} className="mt-1 w-full rounded-xl border border-gold/20 bg-void/80 px-3 py-2 text-sm text-bone">
                      <option value="jupiter">Guru Parvata (below index)</option>
                      <option value="saturn">Śani Parvata (below middle)</option>
                      <option value="apollo">Sūrya Parvata (below ring)</option>
                      <option value="mercury">Budha Parvata (below pinky)</option>
                      <option value="venus">Śukra Parvata (thumb base)</option>
                      <option value="moon">Candra Parvata (outer base)</option>
                      <option value="mars">Maṅgala Parvata (inner/outer edge)</option>
                    </select>
                  </label>
                  <label className="block text-xs text-mute">
                    Āyu Rekhā (Life line)
                    <select value={guided.lifeLine} onChange={(e) => setGuided({ ...guided, lifeLine: e.target.value as GuidedPalmInput["lifeLine"] })} className="mt-1 w-full rounded-xl border border-gold/20 bg-void/80 px-3 py-2 text-sm text-bone">
                      <option value="deep">Long, clear &amp; sweeping</option>
                      <option value="medium">Moderate balanced curve</option>
                      <option value="faint">Fine, delicate or chained</option>
                    </select>
                  </label>
                  <label className="block text-xs text-mute">
                    Mastiṣka Rekhā (Head line)
                    <select value={guided.headLine} onChange={(e) => setGuided({ ...guided, headLine: e.target.value as GuidedPalmInput["headLine"] })} className="mt-1 w-full rounded-xl border border-gold/20 bg-void/80 px-3 py-2 text-sm text-bone">
                      <option value="straight">Straight &amp; analytical</option>
                      <option value="curved">Gently sloping &amp; creative</option>
                      <option value="short">Compact &amp; action-led</option>
                    </select>
                  </label>
                  <label className="block text-xs text-mute">
                    Hṛdaya Rekhā (Heart line)
                    <select value={guided.heartLine} onChange={(e) => setGuided({ ...guided, heartLine: e.target.value as GuidedPalmInput["heartLine"] })} className="mt-1 w-full rounded-xl border border-gold/20 bg-void/80 px-3 py-2 text-sm text-bone">
                      <option value="curved">Curving upward (warm &amp; expressive)</option>
                      <option value="straight">Level &amp; steady (measured)</option>
                      <option value="faint">Subtle &amp; private</option>
                    </select>
                  </label>
                  <label className="block text-xs text-mute">
                    Bhāgya Rekhā (Fate line)
                    <select value={guided.fateLine} onChange={(e) => setGuided({ ...guided, fateLine: e.target.value as GuidedPalmInput["fateLine"] })} className="mt-1 w-full rounded-xl border border-gold/20 bg-void/80 px-3 py-2 text-sm text-bone">
                      <option value="strong">Clear central line</option>
                      <option value="partial">Partial / multi-stage</option>
                      <option value="subtle">Faint / self-charted path</option>
                    </select>
                  </label>
                </div>
                <button type="button" onClick={runGuided} className="btn btn-primary min-h-[44px] w-full">
                  <Sparkles size={15} aria-hidden="true" />
                  Calculate Hasta &amp; Chart Alignment
                </button>
              </div>
            )}
          </div>

          <aside className="space-y-4" aria-live="polite" aria-busy={busy || narrating}>
            {reading && astro ? (
              <>
                <Reveal>
                  <div className="panel space-y-3 border-gold/25 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Hand Type</p>
                      <Tag tone="gold">{reading.handTypeLabel}</Tag>
                    </div>
                    <h2 className="display text-xl font-semibold text-bone">{reading.handTypeLabel}</h2>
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
                    <ul className="space-y-1 text-xs text-mute">
                      {astro.chartNotes.map((note, idx) => (
                        <li key={idx} className="leading-relaxed">• {note}</li>
                      ))}
                    </ul>
                    <ul className="space-y-1 border-t border-void-border/60 pt-2 text-xs text-bone/90">
                      {reading.handTypeTraits.map((trait, idx) => (
                        <li key={idx}>{trait}</li>
                      ))}
                    </ul>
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
                    kind="palm"
                    palm={reading}
                    astro={astro}
                    handSide={handSide}
                    personName={userChart?.input?.name}
                  />
                </Reveal>

                <Reveal>
                  <div className="panel p-5">
                    <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Major Rekhās (Palm Lines)</p>
                    <div className="mt-3 space-y-2.5">
                      {reading.lines.map((line) => (
                        <div key={line.key} className="rounded-xl border border-void-border/70 bg-void/40 p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-bone">
                              {SANSKRIT_LINES[line.key] ?? line.key} <span className="capitalize text-mute">({line.key})</span>
                            </span>
                            <span className={line.found ? "text-gold" : "text-mute"}>
                              {line.found ? line.short : "Faint / not clear"}
                            </span>
                          </div>
                          <p className="mt-1 leading-relaxed text-mute">{line.meaning}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </Reveal>

                <Reveal>
                  <div className="panel p-5">
                    <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Navagraha Parvatas (Mounts)</p>
                    <div className="mt-3 space-y-2">
                      {reading.mounts.map((mount) => {
                        const info = SANSKRIT_MOUNTS[mount.key];
                        const lagnaLord = userChart ? RASHIS[userChart.lagna.signIndex]?.lord : null;
                        const isLagnaMount = Boolean(info && lagnaLord && info.planet === lagnaLord);
                        return (
                          <div key={mount.key} className="flex items-start justify-between gap-3 border-b border-void-border/50 pb-2 text-xs last:border-b-0">
                            <div>
                              <span className="font-medium text-bone">{info?.label ?? mount.label}</span>{" "}
                              {info ? <span className="text-gold">{GRAHAS[info.planet].devanagari}</span> : null}
                              {isLagnaMount ? <span className="ml-1.5 rounded bg-gold/15 px-1.5 py-0.5 text-[10px] text-gold">Lagna Lord</span> : null}
                              <p className="mt-0.5 text-mute">{mount.meaning}</p>
                            </div>
                            <span className="shrink-0 font-mono tabular-nums text-amber-200">{Math.round(mount.prominence * 100)}%</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </Reveal>

                <Reveal>
                  <div className="panel p-5">
                    <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">AI Written Synthesis</p>
                    <button type="button" className="btn btn-primary mt-3 min-h-[42px] w-full" onClick={() => void writeReading()} disabled={narrating}>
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
                  <p className="display text-lg text-bone">Ready for your Hasta Sāmudrika reading</p>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-mute">
                    <li>• Photograph an open palm flat against soft daylight (avoid screenshots).</li>
                    <li>• Right hand reflects Karma (active life path); Left reflects Prārabdha (innate nature).</li>
                    <li>• No clear photo handy? Use the offline Guided Hasta Calculator instantly.</li>
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("guided");
                      setReading(buildGuidedPalmReading({ ...guided, handSide }));
                    }}
                    className="btn btn-primary min-h-[42px] w-full"
                  >
                    <Compass size={14} aria-hidden="true" />
                    Try Guided Hasta Calculator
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
