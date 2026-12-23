import { useCallback, useEffect, useRef, useState } from "react";
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import Starfield from "~/components/Starfield";
import { Reveal, Tag } from "~/lib/ui";
import {
  detectPalmLines,
  readPalm,
  type PalmLandmark,
  type PalmReading,
  type PalmRoi,
} from "~/lib/palm-analysis";
import { GRAHAS, RASHIS, type PlanetKey } from "~/content/vedic-mapping";
import { useChart } from "~/components/ChartProvider";

const WASM_PATH = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const HAND_MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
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
const WASM_TIMEOUT_MS = 10_000;
const AMBER = "rounded border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100";
const HAND_CONNECTIONS: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

function palmRoi(
  landmarks: readonly PalmLandmark[],
  width: number,
  height: number,
): PalmRoi {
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
  const w = Math.max(1, right - x);
  const h = Math.max(1, bottom - y);
  return { x, y, width: w, height: h };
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

export function PalmReadingStudio() {
  const { chart: userChart } = useChart();
  const [streaming, setStreaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [reading, setReading] = useState<PalmReading | null>(null);
  const [narrative, setNarrative] = useState<string | null>(null);
  const [narrating, setNarrating] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<HandLandmarker | null>(null);
  const mountedRef = useRef(true);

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
    let vision: unknown;
    try {
      const mod = await withTimeout(import("@mediapipe/tasks-vision"), WASM_TIMEOUT_MS);
      vision = await withTimeout(mod.FilesetResolver.forVisionTasks(WASM_PATH), WASM_TIMEOUT_MS);
    } catch {
      setOffline(true);
      setError("Offline mode - the MediaPipe CDN is unreachable. Deterministic readings below still work.");
      return null;
    }
    const { HandLandmarker: Detector } = await import("@mediapipe/tasks-vision");
    const options = (delegate: "GPU" | "CPU") => ({
      baseOptions: { modelAssetPath: HAND_MODEL, delegate },
      runningMode: "IMAGE" as const,
      numHands: 1,
    });
    for (const delegate of ["GPU", "CPU"] as const) {
      try {
        detectorRef.current = await Detector.createFromOptions(vision as any, options(delegate));
        return detectorRef.current;
      } catch (e) {
      }
    }
    setOffline(true);
    setError("The hand model could not be loaded on GPU or CPU - check your connection - everything else on the page still works.");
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
    } catch (err: any) {
      const name = err?.name ?? "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setError("Camera access was denied - upload a photo instead.");
      } else if (name === "NotFoundError") {
        setError("No camera found - upload a photo instead.");
      } else if (name === "NotReadableError") {
        setError("Camera could not be read - upload a photo instead.");
      } else {
        setError("Camera access failed - upload a photo instead.");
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
      const result = detector.detect(canvas);
      const landmarks = result.landmarks[0];
      if (!landmarks || landmarks.length === 0) {
        setReading(null);
        setError("No palm was detected - try a clear, evenly lit photo of an open palm.");
        return;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const roi = palmRoi(landmarks, canvas.width, canvas.height);
      if (!Number.isFinite(roi.x) || !Number.isFinite(roi.y) || !Number.isFinite(roi.width) || !Number.isFinite(roi.height)) {
        setReading(null);
        setError("Could not determine palm region - try a clearer photo.");
        return;
      }
      const imageData = ctx.getImageData(roi.x, roi.y, roi.width, roi.height);
      const thumbOnRight = landmarks[2].x > landmarks[17].x;
      const lines = detectPalmLines(imageData, { x: 0, y: 0, width: roi.width, height: roi.height }, thumbOnRight);
      const palm = readPalm(landmarks, lines);
      if (!mountedRef.current) return;
      setReading(palm);
      setNarrative(null);
      const overlay = overlayRef.current;
      const octx = overlay?.getContext("2d");
      if (overlay && octx) {
        overlay.width = canvas.width;
        overlay.height = canvas.height;
        octx.clearRect(0, 0, overlay.width, overlay.height);
        octx.strokeStyle = "rgba(212, 175, 55, 0.85)";
        octx.lineWidth = 1.5;
        for (const [from, to] of HAND_CONNECTIONS) {
          const a = landmarks[from];
          const b = landmarks[to];
          if (!a || !b) continue;
          octx.beginPath();
          octx.moveTo(a.x * canvas.width, a.y * canvas.height);
          octx.lineTo(b.x * canvas.width, b.y * canvas.height);
          octx.stroke();
        }
        octx.strokeStyle = "rgba(120, 200, 255, 0.9)";
        octx.strokeRect(roi.x, roi.y, roi.width, roi.height);
      }
    } catch {
      if (mountedRef.current && !offline) {
        setError("The hand model could not be loaded - check your connection - everything else on the page still works.");
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  }, [loadDetector, offline]);

  const captureFrame = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, width, height);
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
      canvas.width = image.naturalWidth || 640;
      canvas.height = image.naturalHeight || 480;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(image, 0, 0);
      await analyse(canvas);
    } catch {
      setError("That image could not be read - try a different photo.");
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }, [analyse]);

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
              handType: reading.handType,
              handTypeLabel: reading.handTypeLabel,
              traits: reading.handTypeTraits,
              lines: reading.lines.map((line) => ({ key: line.key, found: line.found, length: line.length, clarity: line.clarity })),
              mounts: reading.mounts.map((mount) => ({ key: mount.key, prominence: mount.prominence })),
            },
          },
        }),
      });
      const payload = (await response.json()) as { text?: unknown };
      if (!response.ok || typeof payload.text !== "string") throw new Error("interpret");
      setNarrative(payload.text);
    } catch {
      setError("The written reading is unavailable right now - the deterministic reading below is complete.");
    } finally {
      setNarrating(false);
    }
  }, [reading]);

  return (
    <>
      <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />
      <div className="mx-auto max-w-5xl px-4 md:px-8 pb-16">
        <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
          <div className="space-y-6">
            <Reveal>
              <header className="space-y-2">
                <h1 className="display text-2xl md:text-3xl font-semibold text-bone">Palm reading</h1>
                <p className="max-w-2xl text-sm leading-6 text-mute">
                  Your palm photo is analysed on this device. It is never uploaded, never stored and never sent to our servers.
                </p>
              </header>
            </Reveal>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn btn-primary whitespace-nowrap"
                onClick={() => void startCamera()}
                disabled={streaming || busy}
              >
                Use camera
              </button>
              <button
                type="button"
                className="btn btn-secondary whitespace-nowrap"
                onClick={() => void captureFrame()}
                disabled={!streaming || busy}
              >
                {busy ? "Analysing..." : "Analyse frame"}
              </button>
              <label
                htmlFor="palm-photo"
                className="btn btn-secondary whitespace-nowrap cursor-pointer focus-within:outline-none focus-within:ring-2 focus-within:ring-gold/70"
              >
                Upload a photo
                <input
                  id="palm-photo"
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
                <button type="button" className="btn btn-secondary" onClick={stopCamera}>
                  Stop camera
                </button>
              ) : null}
            </div>

            {offline ? (
              <p className={AMBER} role="status">Offline mode - the MediaPipe CDN is unreachable. Deterministic readings below still work.</p>
            ) : null}
            {error ? <p className={AMBER} role="alert">{error}</p> : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <figure className="overflow-hidden rounded border border-void-border bg-void/60">
                <video
                  ref={videoRef}
                  className="aspect-[4/3] w-full bg-void object-cover"
                  autoPlay
                  muted
                  playsInline
                />
                <figcaption className="mono px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-mute">Camera preview</figcaption>
              </figure>
              <figure className="overflow-hidden rounded border border-void-border bg-void/60">
                <div className="relative aspect-[4/3] w-full bg-void">
                  <canvas ref={canvasRef} className="block h-full w-full object-contain" />
                  <canvas
                    ref={overlayRef}
                    className="pointer-events-none absolute inset-0 block h-full w-full"
                  />
                </div>
                <figcaption className="mono px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-mute">Analysed photo</figcaption>
              </figure>
            </div>
          </div>

          <aside className="space-y-4" aria-live="polite" aria-busy={busy || narrating}>
            {reading ? (
              <>
                <Reveal>
                  <div className="panel p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Hand type</p>
                      <Tag tone="gold">{reading.handTypeLabel}</Tag>
                    </div>
                    <h2 className="mt-2 display text-xl font-semibold text-bone">{reading.handTypeLabel}</h2>
                    <ul className="mt-3 space-y-1 text-sm text-mute">
                      {reading.handTypeTraits.map((trait, index) => (
                        <li key={`${trait}-${index}`}>{trait}</li>
                      ))}
                    </ul>
                  </div>
                </Reveal>

                <Reveal>
                  <div className="panel p-5">
                    <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Palm lines</p>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-void-border">
                            <th scope="col" className="py-2 pr-3 font-medium text-mute">Line</th>
                            <th scope="col" className="py-2 pr-3 font-medium text-mute">State</th>
                            <th scope="col" className="py-2 pr-3 font-medium text-mute">Length</th>
                            <th scope="col" className="py-2 pr-3 font-medium text-mute">Curvature</th>
                            <th scope="col" className="py-2 pr-3 font-medium text-mute">Clarity</th>
                            <th scope="col" className="py-2 font-medium text-mute">Meaning</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reading.lines.map((line) => (
                            <tr key={line.key} className="border-b border-void-border/60 align-top">
                              <td className="py-2 pr-3 text-bone">
                                <span className="capitalize">{String(line.key)} line</span>
                                <span className="block text-[10px] text-gold">{SANSKRIT_LINES[line.key] ?? ""}</span>
                              </td>
                              <td className="py-2 pr-3 text-amber-200">{line.found ? "Found" : "Not found"}</td>
                              <td className="py-2 pr-3 text-mute">{String(line.length)}</td>
                              <td className="py-2 pr-3 text-mute">{String(line.curvature)}</td>
                              <td className="py-2 pr-3 text-mute">{String(line.clarity)}</td>
                              <td className="py-2 leading-5 text-mute">
                                <span className="block text-bone">{line.short}</span>
                                {line.meaning}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </Reveal>

                <Reveal>
                  <div className="panel p-5">
                    <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Mounts</p>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-void-border">
                            <th scope="col" className="py-2 pr-3 font-medium text-mute">Mount</th>
                            <th scope="col" className="py-2 pr-3 font-medium text-mute">Prominence</th>
                            <th scope="col" className="py-2 font-medium text-mute">Meaning</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reading.mounts.map((mount) => {
                            const info = SANSKRIT_MOUNTS[mount.key];
                            const lagnaLord = userChart ? RASHIS[userChart.lagna.signIndex]?.lord : null;
                            const isLagnaMount = Boolean(info && lagnaLord && info.planet === lagnaLord);
                            return (
                              <tr key={mount.key} className="border-b border-void-border/60 align-top">
                                <td className="py-2 pr-3 text-bone">
                                  {mount.label}
                                  {info ? (
                                    <span className="block text-[10px] text-gold">
                                      {info.label} · {GRAHAS[info.planet].devanagari}
                                      {isLagnaMount ? " · Lagna lord" : ""}
                                    </span>
                                  ) : null}
                                </td>
                                <td className="py-2 pr-3 text-amber-200">{String(mount.prominence)}</td>
                                <td className="py-2 leading-5 text-mute">{mount.meaning}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </Reveal>

                <Reveal>
                  <div className="panel p-5">
                    <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Features</p>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-void-border">
                            <th scope="col" className="py-2 pr-3 font-medium text-mute">Feature</th>
                            <th scope="col" className="py-2 pr-3 font-medium text-mute">Value</th>
                            <th scope="col" className="py-2 font-medium text-mute">Reading</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reading.features.map((feature) => (
                            <tr key={feature.key} className="border-b border-void-border/60 align-top">
                              <td className="py-2 pr-3 text-bone">{feature.label}</td>
                              <td className="py-2 pr-3 text-amber-200">{String(feature.value)}</td>
                              <td className="py-2 leading-5 text-mute">{feature.reading}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </Reveal>

                <Reveal>
                  <div className="panel p-5">
                    <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Summary</p>
                    <p className="mt-2 text-sm leading-6 text-bone">{reading.summary}</p>
                  </div>
                </Reveal>

                <Reveal>
                  <div className="panel p-5">
                    <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Written reading</p>
                    <button
                      type="button"
                      className="btn btn-primary mt-4 w-full"
                      onClick={() => void writeReading()}
                      disabled={narrating}
                    >
                      {narrating ? "Writing..." : "Write my reading"}
                    </button>
                    {narrative ? (
                      <div className="mt-4 whitespace-pre-line rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-4 text-sm leading-6 text-amber-100">
                        {narrative}
                      </div>
                    ) : null}
                    <p className="mt-4 text-xs leading-5 text-mute">{reading.disclaimer}</p>
                    <p className="mt-1 text-xs leading-5 text-mute">{reading.caveat}</p>
                  </div>
                </Reveal>
              </>
            ) : (
              <Reveal>
                <div className="panel p-5">
                  <p className="text-sm leading-6 text-mute">No reading yet - capture a frame or upload a photo.</p>
                </div>
              </Reveal>
            )}
          </aside>
        </section>
      </div>
    </>
  );
}
