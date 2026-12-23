import { useCallback, useEffect, useRef, useState } from "react";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import Starfield from "~/components/Starfield";
import { Reveal, Tag } from "~/lib/ui";
import { readFace, type FaceReading } from "~/lib/face-analysis";
import { GRAHAS, RASHIS } from "~/content/vedic-mapping";
import { useChart } from "~/components/ChartProvider";

const WASM_PATH = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const FACE_MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const WASM_TIMEOUT_MS = 10_000;
const AMBER = "rounded border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100";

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

export function FaceReadingStudio() {
  const { chart: userChart } = useChart();
  const [adult, setAdult] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [reading, setReading] = useState<FaceReading | null>(null);
  const [narrative, setNarrative] = useState<string | null>(null);
  const [narrating, setNarrating] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<FaceLandmarker | null>(null);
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

  const loadDetector = useCallback(async (): Promise<FaceLandmarker | null> => {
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
    const { FaceLandmarker: Detector } = await import("@mediapipe/tasks-vision");
    const options = (delegate: "GPU" | "CPU") => ({
      baseOptions: { modelAssetPath: FACE_MODEL, delegate },
      runningMode: "IMAGE" as const,
      numFaces: 1,
      minFaceDetectionConfidence: 0.5,
    });
    for (const delegate of ["GPU", "CPU"] as const) {
      try {
        detectorRef.current = await Detector.createFromOptions(vision as any, options(delegate));
        return detectorRef.current;
      } catch (e) {
      }
    }
    setOffline(true);
    setError("The face model could not be loaded on GPU or CPU - check your connection - everything else on the page still works.");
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
      const landmarks = result.faceLandmarks[0];
      if (!landmarks || landmarks.length === 0) {
        setReading(null);
        setError("No face was detected in that image - try a clear, front-facing photo.");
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
        setError("The face model could not be loaded - check your connection - everything else on the page still works.");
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
        image.src = url!;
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
          scope: "face",
          context: {
            face: {
              dominantSign: reading.dominant.sign,
              zone: reading.dominant.zone,
              traits: reading.dominant.traits,
              features: reading.features.map((feature) => ({ label: feature.label, value: feature.value, reading: feature.reading })),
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

  const title = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

  return (
    <>
      <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />
      <div className="mx-auto max-w-5xl px-4 md:px-8 pb-16">
        <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
          <div className="space-y-4">
            <Reveal>
              <header className="space-y-1">
                <h1 className="display text-2xl md:text-3xl font-semibold text-bone">Face reading</h1>
                <p className="text-sm text-mute">
                  Your photo is analysed on this device. It is never uploaded, never stored and never sent to our servers.
                </p>
              </header>
            </Reveal>

            <label className="flex items-center gap-2 text-xs text-mute" htmlFor="face-adult">
              <input
                id="face-adult"
                type="checkbox"
                checked={adult}
                onChange={(event) => setAdult(event.target.checked)}
                className="checkbox"
              />
              I am 18 or older - face analysis is offered for adults only
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={startCamera}
                disabled={!adult || streaming}
                className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                Use camera
              </button>
              <button
                type="button"
                onClick={captureFrame}
                disabled={!adult || !streaming || busy}
                className="btn btn-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                Analyse frame
              </button>
              <label
                className={`btn btn-secondary focus-within:outline-none focus-within:ring-2 focus-within:ring-gold/70 ${
                  adult ? "cursor-pointer" : "cursor-not-allowed opacity-50"
                }`}
              >
                Upload a photo
                <input
                  type="file"
                  accept="image/*"
                  disabled={!adult}
                  onChange={(event) => onFile(event.target.files?.[0])}
                  className="sr-only"
                />
              </label>
              {streaming ? (
                <button type="button" onClick={stopCamera} className="btn btn-secondary">
                  Stop camera
                </button>
              ) : null}
            </div>

            {offline ? (
              <p className={AMBER} role="status">Offline mode - the MediaPipe CDN is unreachable. Deterministic readings below still work.</p>
            ) : null}
            {error ? <p className={AMBER}>{error}</p> : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <figure className="overflow-hidden rounded border border-void-border bg-void/60">
                <figcaption className="mono px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-mute">Camera preview</figcaption>
                <video ref={videoRef} playsInline muted className="block w-full bg-void/60" />
              </figure>
              <figure className="overflow-hidden rounded border border-void-border bg-void/60">
                <figcaption className="mono px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-mute">Analysed photo</figcaption>
                <div className="relative w-full overflow-hidden bg-void/60">
                  <canvas ref={canvasRef} className="block w-full" />
                  <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 block w-full" />
                </div>
              </figure>
            </div>
          </div>

          <div className="space-y-4" aria-live="polite">
            {reading ? (
              <>
                <Reveal>
                  <div className="panel p-5">
                    {(() => {
                      const rashi = RASHIS.find(
                        (r) => r.english.toLowerCase() === reading.dominant.sign.toLowerCase(),
                      );
                      const lord = rashi ? GRAHAS[rashi.lord] : null;
                      const matchesLagna =
                        Boolean(userChart && rashi) &&
                        RASHIS[userChart!.lagna.signIndex]?.english.toLowerCase() ===
                          reading.dominant.sign.toLowerCase();
                      const matchesMoon =
                        Boolean(userChart && rashi) &&
                        RASHIS[userChart!.moonSign]?.english.toLowerCase() ===
                          reading.dominant.sign.toLowerCase();
                      return (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">
                              Samudrika Śāstra match
                            </p>
                            <Tag tone="gold">
                              {rashi ? `${rashi.name} (${rashi.devanagari})` : title(reading.dominant.sign)}
                            </Tag>
                          </div>
                          <p className="mt-2 display text-xl font-semibold text-bone">
                            {title(reading.dominant.sign)} — {reading.dominant.zone}
                          </p>
                          {rashi && lord ? (
                            <p className="mt-1 text-xs text-gold">
                              Ruling Graha: {lord.name} ({lord.devanagari})
                              {matchesLagna ? " · Matches your Birth Lagna" : ""}
                              {matchesMoon ? " · Matches your Moon Rāśi" : ""}
                            </p>
                          ) : null}
                          <ul className="mt-3 space-y-1 text-sm text-mute">
                            {reading.dominant.traits.map((trait) => (
                              <li key={trait}>{trait}</li>
                            ))}
                          </ul>
                          {reading.runnerUp ? (
                            <p className="mt-3 text-xs text-mute">
                              Runner-up: {title(reading.runnerUp.sign)} ({reading.runnerUp.zone})
                            </p>
                          ) : null}
                          <p className="mt-3 text-sm leading-6 text-bone">{reading.summary}</p>
                        </>
                      );
                    })()}
                  </div>
                </Reveal>

                <Reveal>
                  <div className="panel p-5">
                    <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Feature readings</p>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-void-border">
                            <th scope="col" className="py-2 pr-3 font-medium text-mute">Feature</th>
                            <th scope="col" className="py-2 pr-3 font-medium text-mute">Reading</th>
                            <th scope="col" className="py-2 font-medium text-mute">Value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reading.features.map((feature) => (
                            <tr key={feature.key} className="border-b border-void-border/60">
                              <td className="py-2 pr-3 text-bone">{feature.label}</td>
                              <td className="py-2 pr-3 text-mute">{feature.reading}</td>
                              <td className="py-2 text-mute">{feature.value.toFixed(3)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </Reveal>

                <Reveal>
                  <div className="panel p-5">
                    <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Written reading</p>
                    <button
                      type="button"
                      onClick={writeReading}
                      disabled={narrating}
                      className="btn btn-primary mt-4"
                    >
                      {narrating ? "Writing..." : "Write my reading"}
                    </button>
                    {narrative ? (
                      <div className="mt-4 whitespace-pre-line rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-4 text-sm leading-relaxed text-amber-100">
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
                  <p className="text-sm text-mute">No reading yet - capture a frame or upload a photo.</p>
                </div>
              </Reveal>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
