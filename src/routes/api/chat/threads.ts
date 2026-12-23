import { createFileRoute } from "@tanstack/react-router";
import { randomId } from "~/server/auth";
import { createChatThread, getCredits, listChatThreads } from "~/server/db";
import {
  buildChartMemorySnapshot,
  isValidBirthInput,
  normalizeChatLanguage,
  sanitizeUserMessage,
} from "~/lib/jyotisha-memory";
import { checkRateLimit } from "~/server/rate-limit.server";
import { resolveOrCreateSession } from "~/server/session-guest";

function json(payload: Record<string, unknown>, status: number, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...extraHeaders },
  });
}

export const Route = createFileRoute("/api/chat/threads")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 60,
            windowMs: 60_000,
            scope: "chat:threads:list",
            allowMissingIp: true,
            message: "Too many requests.",
          });
          if (limited) return json({ error: limited }, 429);

          const session = await resolveOrCreateSession(request, false);
          if (!session) {
            return json({ authenticated: false, credits: 5, threads: [] }, 200);
          }

          const [threadsRes, creditsRes] = await Promise.all([
            listChatThreads(session.userId, 25),
            getCredits(session.userId),
          ]);
          return json(
            {
              authenticated: true,
              credits: creditsRes.ok ? creditsRes.value : 0,
              threads: threadsRes.ok ? threadsRes.value : [],
            },
            200,
          );
        } catch {
          return json({ error: "Could not load conversations" }, 500);
        }
      },

      POST: async ({ request }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 20,
            windowMs: 60_000,
            scope: "chat:threads:create",
            allowMissingIp: true,
            message: "Too many new chats created. Please wait a moment.",
          });
          if (limited) return json({ error: limited }, 429);

          let body: Record<string, unknown>;
          try {
            const parsed = await request.json();
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
              return json({ error: "Invalid request body" }, 400);
            }
            body = parsed as Record<string, unknown>;
          } catch {
            return json({ error: "Invalid JSON body" }, 400);
          }

          if (!isValidBirthInput(body.birth)) {
            return json({ error: "Please provide valid birth date, time, timezone, and coordinates." }, 400);
          }

          const session = await resolveOrCreateSession(request, true);
          if (!session) {
            return json({ error: "Could not start chat session" }, 401);
          }

          const language = normalizeChatLanguage(body.language);
          const snapshot = buildChartMemorySnapshot(body.birth);
          const customTitle = typeof body.title === "string" ? sanitizeUserMessage(body.title, 64) : "";
          const title = customTitle || snapshot.headline;
          const initialNotes =
            language === "hi"
              ? ["Preferred style: Devanagari Hindi"]
              : language === "hinglish"
                ? ["Preferred style: Hinglish"]
                : [];

          const created = await createChatThread({
            id: randomId(),
            userId: session.userId,
            title,
            chartInputJson: JSON.stringify(body.birth),
            chartSummary: snapshot.headline,
            language,
            memoryNotes: initialNotes,
          });
          if (!created.ok) {
            return json({ error: "Could not save conversation" }, 500);
          }

          const creditsRes = await getCredits(session.userId);
          const extraHeaders = session.setCookie ? { "Set-Cookie": session.setCookie } : undefined;
          return json(
            {
              thread: created.value,
              snapshot,
              credits: creditsRes.ok ? creditsRes.value : 0,
            },
            200,
            extraHeaders,
          );
        } catch {
          return json({ error: "Could not create conversation" }, 500);
        }
      },
    },
  },
});
