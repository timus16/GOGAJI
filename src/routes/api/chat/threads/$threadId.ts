import { createFileRoute } from "@tanstack/react-router";
import {
  deleteChatThreadForOwner,
  getChatThreadForOwner,
  listChatMessages,
  updateChatThreadMemory,
} from "~/server/db";
import {
  buildChartMemorySnapshot,
  isValidBirthInput,
  normalizeChatLanguage,
  sanitizeUserMessage,
} from "~/lib/jyotisha-memory";
import { currentUserId } from "~/server/session-helpers";
import { checkRateLimit } from "~/server/rate-limit.server";

function json(payload: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/chat/threads/$threadId")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 60,
            windowMs: 60_000,
            scope: "chat:threads:read",
            allowMissingIp: true,
            message: "Too many requests.",
          });
          if (limited) return json({ error: limited }, 429);

          const userId = await currentUserId(request);
          if (!userId) return json({ error: "Authentication required" }, 401);

          const threadRes = await getChatThreadForOwner(params.threadId, userId);
          if (!threadRes.ok || !threadRes.value) return json({ error: "Conversation not found" }, 404);

          const messagesRes = await listChatMessages(params.threadId, userId, 80);
          let snapshot = null;
          try {
            const parsedBirth = JSON.parse(threadRes.value.chartInputJson);
            if (isValidBirthInput(parsedBirth)) {
              snapshot = buildChartMemorySnapshot(parsedBirth);
            }
          } catch {
            snapshot = null;
          }

          return json(
            {
              thread: threadRes.value,
              messages: messagesRes.ok ? messagesRes.value : [],
              snapshot,
            },
            200,
          );
        } catch {
          return json({ error: "Could not load conversation" }, 500);
        }
      },

      PATCH: async ({ request, params }) => {
        try {
          const userId = await currentUserId(request);
          if (!userId) return json({ error: "Authentication required" }, 401);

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

          const threadRes = await getChatThreadForOwner(params.threadId, userId);
          if (!threadRes.ok || !threadRes.value) return json({ error: "Conversation not found" }, 404);

          const memoryNotes = Array.isArray(body.memoryNotes)
            ? body.memoryNotes
                .filter((v): v is string => typeof v === "string")
                .map((v) => sanitizeUserMessage(v, 110))
                .filter(Boolean)
                .slice(0, 12)
            : threadRes.value.memoryNotes;

          const language = body.language !== undefined ? normalizeChatLanguage(body.language) : undefined;
          const title = typeof body.title === "string" ? sanitizeUserMessage(body.title, 64) || undefined : undefined;

          const updated = await updateChatThreadMemory({
            threadId: params.threadId,
            userId,
            memoryNotes,
            language,
            title,
          });
          if (!updated.ok || !updated.value) return json({ error: "Could not update conversation memory" }, 500);

          return json({ ok: true, memoryNotes, language: language ?? threadRes.value.language }, 200);
        } catch {
          return json({ error: "Could not update conversation" }, 500);
        }
      },

      DELETE: async ({ request, params }) => {
        try {
          const userId = await currentUserId(request);
          if (!userId) return json({ error: "Authentication required" }, 401);

          const deleted = await deleteChatThreadForOwner(params.threadId, userId);
          if (!deleted.ok || !deleted.value) return json({ error: "Conversation not found" }, 404);
          return json({ ok: true }, 200);
        } catch {
          return json({ error: "Could not delete conversation" }, 500);
        }
      },
    },
  },
});
