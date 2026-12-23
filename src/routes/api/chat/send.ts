import { createFileRoute } from "@tanstack/react-router";
import { randomId } from "~/server/auth";
import {
  addCreditsWithLedger,
  appendChatMessage,
  deductCreditsWithLedger,
  getChatThreadForOwner,
  getCredits,
  listChatMessages,
  updateChatThreadMemory,
} from "~/server/db";
import {
  buildChartMemorySnapshot,
  extractMemoryNotes,
  isValidBirthInput,
  normalizeChatLanguage,
  sanitizeUserMessage,
  type ChatMessageRecord,
} from "~/lib/jyotisha-memory";
import { generateJyotishaReply } from "~/server/jyotisha-chat";
import { currentUserId } from "~/server/session-helpers";
import { checkRateLimit } from "~/server/rate-limit.server";

function json(payload: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/chat/send")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let debitedUserId: string | null = null;
        let debitedRef: string | null = null;

        try {
          const limited = await checkRateLimit(request, {
            limit: 30,
            windowMs: 60_000,
            scope: "chat:send",
            allowMissingIp: true,
            message: "Please wait a few seconds before sending another question.",
          });
          if (limited) return json({ error: limited, code: "RATE_LIMITED" }, 429);

          const userId = await currentUserId(request);
          if (!userId) {
            return json({ error: "Please start a conversation first.", code: "AUTH_REQUIRED" }, 401);
          }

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

          const threadId = typeof body.threadId === "string" ? body.threadId.trim() : "";
          const question = typeof body.message === "string" ? sanitizeUserMessage(body.message, 600) : "";
          if (!threadId || !question) {
            return json({ error: "Please enter a valid question." }, 400);
          }

          const threadRes = await getChatThreadForOwner(threadId, userId);
          if (!threadRes.ok || !threadRes.value) {
            return json({ error: "Conversation not found." }, 404);
          }
          const thread = threadRes.value;
          const language =
            body.language !== undefined
              ? normalizeChatLanguage(body.language)
              : normalizeChatLanguage(thread.language);

          let birth: unknown;
          try {
            birth = JSON.parse(thread.chartInputJson);
          } catch {
            return json({ error: "Saved chart data is invalid." }, 400);
          }
          if (!isValidBirthInput(birth)) {
            return json({ error: "Saved chart details are incomplete." }, 400);
          }

          // Atomic 1-credit deduction before calling AI (refunded automatically if AI degrades)
          const msgRef = randomId();
          const debit = await deductCreditsWithLedger(userId, 1, "jyotisha_chat_q", msgRef);
          if (!debit.ok) {
            return json(
              {
                error: "You have 0 wallet credits left. Top up ₹29 (5 Qs) or ₹49 (12 Qs) to continue.",
                code: "INSUFFICIENT_CREDITS",
                credits: 0,
              },
              402,
            );
          }
          debitedUserId = userId;
          debitedRef = msgRef;

          const snapshot = buildChartMemorySnapshot(birth);
          const historyRes = await listChatMessages(threadId, userId, 24);
          const historyRecords: ChatMessageRecord[] = historyRes.ok
            ? historyRes.value.map((m) => ({
                id: m.id,
                role: m.role,
                content: m.content,
                creditsCharged: m.creditsCharged,
                degraded: m.degraded,
                createdAt: m.created_at,
              }))
            : [];

          const nextMemory = extractMemoryNotes(thread.memoryNotes, question, language);

          const userMsgRes = await appendChatMessage({
            id: msgRef,
            threadId,
            userId,
            role: "user",
            content: question,
            creditsCharged: 0,
            degraded: false,
          });
          if (!userMsgRes.ok) {
            await addCreditsWithLedger(userId, 1, "jyotisha_chat_refund", msgRef);
            debitedUserId = null;
            return json({ error: "Could not save message." }, 500);
          }

          const aiResult = await generateJyotishaReply({
            snapshot,
            history: historyRecords,
            question,
            memoryNotes: nextMemory,
            language,
          });

          let finalBalance = debit.value;
          let creditsCharged = 1;
          if (aiResult.degraded) {
            // Refund automatically so users never pay when live AI is unavailable
            const refund = await addCreditsWithLedger(userId, 1, "jyotisha_chat_refund", msgRef);
            if (refund.ok) finalBalance = refund.value;
            creditsCharged = 0;
          }
          debitedUserId = null;

          const assistantMsgRes = await appendChatMessage({
            id: randomId(),
            threadId,
            userId,
            role: "assistant",
            content: aiResult.text,
            creditsCharged,
            degraded: aiResult.degraded,
          });

          await updateChatThreadMemory({
            threadId,
            userId,
            memoryNotes: nextMemory,
            language,
          });

          const latestCredits = await getCredits(userId);
          return json(
            {
              userMessage: userMsgRes.value,
              assistantMessage: assistantMsgRes.ok
                ? assistantMsgRes.value
                : {
                    id: randomId(),
                    threadId,
                    userId,
                    role: "assistant",
                    content: aiResult.text,
                    creditsCharged,
                    degraded: aiResult.degraded,
                    created_at: new Date().toISOString(),
                  },
              memoryNotes: nextMemory,
              credits: latestCredits.ok ? latestCredits.value : finalBalance,
              creditsCharged,
              refunded: aiResult.degraded,
              snapshot,
            },
            200,
          );
        } catch {
          if (debitedUserId && debitedRef) {
            await addCreditsWithLedger(debitedUserId, 1, "jyotisha_chat_refund", debitedRef);
          }
          return json({ error: "Could not complete Jyotiṣa consultation." }, 500);
        }
      },
    },
  },
});
