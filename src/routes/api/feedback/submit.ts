import { createFileRoute } from "@tanstack/react-router";
import { checkRateLimit } from "~/server/rate-limit.server";
import { currentUserId } from "~/server/session-helpers";
import { createFeedback } from "~/server/db";
import { publish } from "~/server/feedback-broker";

function isFeedbackType(value: unknown): value is "bug" | "feature" | "praise" | "general" {
  return typeof value === "string" && ["bug", "feature", "praise", "general"].includes(value);
}

export const Route = createFileRoute("/api/feedback/submit")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 30,
            windowMs: 60_000,
            scope: "feedback:submit",
            message: "Too many feedback submissions. Please try again later.",
          });
          if (limited) {
            return new Response(JSON.stringify({ error: limited }), {
              status: 429,
              headers: { "Content-Type": "application/json" },
            });
          }

          let data: unknown;
          try {
            data = await request.json();
          } catch {
            return new Response(JSON.stringify({ error: "Invalid request body" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          if (!data || typeof data !== "object" || Array.isArray(data)) {
            return new Response(JSON.stringify({ error: "Invalid request body" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          const record = data as Record<string, unknown>;
          const type = isFeedbackType(record.type) ? record.type : undefined;
          if (!type) {
            return new Response(JSON.stringify({ error: "type is required (bug | feature | praise | general)" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          const subject = typeof record.subject === "string" ? record.subject.trim() : "";
          if (!subject) {
            return new Response(JSON.stringify({ error: "subject is required" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          const message = typeof record.message === "string" ? record.message.trim() : "";
          if (!message) {
            return new Response(JSON.stringify({ error: "message is required" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          const rating = typeof record.rating === "number" ? record.rating : undefined;
          const pageUrl = typeof record.pageUrl === "string" ? record.pageUrl : undefined;
          const userId = await currentUserId(request);

          const result = await createFeedback({
            userId: userId ?? undefined,
            type,
            subject,
            message,
            rating,
            pageUrl,
            userAgent: request.headers.get("user-agent") ?? undefined,
          });
          if (!result.ok) {
            return new Response(JSON.stringify({ error: result.error }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          publish({
            kind: "feedback",
            id: result.value.id,
            userId: userId ?? null,
            type,
            subject,
            status: "open",
            created_at: new Date().toISOString(),
          });

          return new Response(JSON.stringify({ ok: true, id: result.value.id }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (err) {
          console.error("feedback submit failed:", err);
          return new Response(JSON.stringify({ error: "Feedback submission failed" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
