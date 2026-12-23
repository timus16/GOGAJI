import { getKey } from "~/lib/env";
import { syncedEnv } from "~/server/env-sync";
import {
  buildFallbackJyotishaReply,
  buildHotHistoryWindow,
  buildJyotishaSystemPrompt,
  type ChartMemorySnapshot,
  type ChatLanguage,
  type ChatMessageRecord,
} from "~/lib/jyotisha-memory";

const CHAT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite-preview",
  "gemini-3.5-flash",
] as const;

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const CHAT_TIMEOUT_MS = 25_000;
const CHAT_RETRY_BACKOFF_MS = 350;

export interface JyotishaTurnResult {
  text: string;
  degraded: boolean;
  model?: string;
}

function isTimeoutError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const name = "name" in err ? (err as { name?: unknown }).name : "";
  return name === "TimeoutError" || name === "AbortError";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateJyotishaReply(params: {
  snapshot: ChartMemorySnapshot;
  history: ChatMessageRecord[];
  question: string;
  memoryNotes: string[];
  language: ChatLanguage;
}): Promise<JyotishaTurnResult> {
  const apiKey = getKey("GEMINI_API_KEY", undefined, syncedEnv());
  if (!apiKey) {
    return {
      text: buildFallbackJyotishaReply(
        params.snapshot,
        params.question,
        params.memoryNotes,
        params.language,
      ),
      degraded: true,
    };
  }

  const systemInstruction = buildJyotishaSystemPrompt(
    params.snapshot,
    params.memoryNotes,
    params.language,
  );
  const hotHistory = buildHotHistoryWindow(params.history, 8);
  const contents = [
    ...hotHistory.map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: "user" as const,
      parts: [{ text: params.question }],
    },
  ];

  for (let i = 0; i < CHAT_MODELS.length; i += 1) {
    const model = CHAT_MODELS[i];
    try {
      const res = await fetch(`${GEMINI_BASE}/${model}:generateContent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: {
            maxOutputTokens: 640,
            temperature: 0.65,
          },
        }),
        signal: AbortSignal.timeout(CHAT_TIMEOUT_MS),
      });

      if (!res.ok) {
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          break;
        }
        if ((res.status === 404 || res.status === 429 || res.status >= 500) && i + 1 < CHAT_MODELS.length) {
          await sleep(CHAT_RETRY_BACKOFF_MS);
          continue;
        }
        break;
      }

      const payload = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: unknown }[] } }[];
      };
      const parts = payload?.candidates?.[0]?.content?.parts ?? [];
      const text = parts
        .map((p) => (typeof p?.text === "string" ? p.text : ""))
        .join("")
        .trim();

      if (text) {
        return { text, degraded: false, model };
      }
    } catch (err) {
      if (isTimeoutError(err) && i + 1 < CHAT_MODELS.length) {
        await sleep(CHAT_RETRY_BACKOFF_MS);
        continue;
      }
    }
  }

  return {
    text: buildFallbackJyotishaReply(
      params.snapshot,
      params.question,
      params.memoryNotes,
      params.language,
    ),
    degraded: true,
  };
}
