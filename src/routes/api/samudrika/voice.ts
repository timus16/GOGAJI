import { createFileRoute } from "@tanstack/react-router";
import { checkRateLimit } from "~/server/rate-limit.server";
import { getKey } from "~/lib/env";
import { syncedEnv } from "~/server/env-sync";
import { currentUserId } from "~/server/session-helpers";
import { getWallpaperForOwner } from "~/server/db";

const FREE_TEASER_MAX_CHARS = 280;
const PAID_MAX_CHARS = 2400;

function base64ToUint8Array(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function wrapPcm16Wav(pcm: Uint8Array, sampleRate = 24000): Uint8Array {
  const out = new Uint8Array(44 + pcm.length);
  const view = new DataView(out.buffer);
  const putStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(off + i, s.charCodeAt(i));
  };
  putStr(0, "RIFF");
  view.setUint32(4, 36 + pcm.length, true);
  putStr(8, "WAVE");
  putStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  putStr(36, "data");
  view.setUint32(40, pcm.length, true);
  out.set(pcm, 44);
  return out;
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/samudrika/voice")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const limited = await checkRateLimit(request, {
          limit: 10,
          windowMs: 10 * 60_000,
          scope: "samudrika:voice",
          allowMissingIp: true,
          message: "Too many voice requests. Please try again shortly.",
        });
        if (limited) return json({ ok: false, error: limited }, 429);

        let body: { text?: unknown; lang?: unknown; wallpaperToken?: unknown };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return json({ ok: false, error: "Invalid request body" }, 400);
        }

        const rawText = typeof body.text === "string" ? body.text.trim() : "";
        if (!rawText) return json({ ok: false, error: "Missing narration text" }, 400);

        const lang = body.lang === "hi" || body.lang === "hinglish" ? body.lang : "en";
        const token = typeof body.wallpaperToken === "string" ? body.wallpaperToken.trim() : "";
        let isUnlocked = false;
        if (token) {
          const userId = await currentUserId(request);
          if (userId) {
            const row = await getWallpaperForOwner(token, userId);
            if (row && row.status === "paid" && row.sku === "samudrika_report") {
              isUnlocked = true;
            }
          }
        }

        const maxChars = isUnlocked ? PAID_MAX_CHARS : FREE_TEASER_MAX_CHARS;
        if (rawText.length > maxChars && !isUnlocked) {
          return json({ ok: false, error: "Unlock the ₹99 report for full downloadable voice narration." }, 402);
        }
        const safeText = rawText.slice(0, maxChars);

        const apiKey = getKey("GEMINI_API_KEY", undefined, syncedEnv());
        if (!apiKey) {
          return json({ ok: false, fallback: "browser_tts" }, 200);
        }

        try {
          const voiceName = lang === "en" ? "Kore" : "Aoede";
          const res = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
              },
              body: JSON.stringify({
                contents: [{ parts: [{ text: safeText }] }],
                generationConfig: {
                  responseModalities: ["AUDIO"],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName },
                    },
                  },
                },
              }),
              signal: AbortSignal.timeout(25_000),
            },
          );
          if (!res.ok) {
            return json({ ok: false, fallback: "browser_tts" }, 200);
          }
          const payload = (await res.json()) as {
            candidates?: Array<{
              content?: {
                parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
              };
            }>;
          };
          const inline = payload.candidates?.[0]?.content?.parts?.[0]?.inlineData;
          if (!inline?.data) return json({ ok: false, fallback: "browser_tts" }, 200);
          const rawBytes = base64ToUint8Array(inline.data);
          const wavBytes =
            inline.mimeType && inline.mimeType.includes("wav")
              ? rawBytes
              : wrapPcm16Wav(rawBytes, 24000);
          const buf = wavBytes.buffer.slice(wavBytes.byteOffset, wavBytes.byteOffset + wavBytes.byteLength) as ArrayBuffer;
          return new Response(buf, {
            status: 200,
            headers: {
              "Content-Type": "audio/wav",
              "Content-Disposition": 'attachment; filename="nakshatra-samudrika-reading.wav"',
              "Cache-Control": "no-store",
            },
          });
        } catch {
          return json({ ok: false, fallback: "browser_tts" }, 200);
        }
      },
    },
  },
});
