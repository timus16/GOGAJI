import { createFileRoute } from "@tanstack/react-router";
import { currentUserId } from "~/server/session-helpers";
import { createReview } from "~/server/db";
import { publish } from "~/server/feedback-broker";

export const Route = createFileRoute("/api/reviews/submit")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const userId = await currentUserId(request);
          if (!userId) {
            return new Response(JSON.stringify({ error: "Sign in required" }), {
              status: 401,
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
          const rating = typeof record.rating === "number" ? record.rating : undefined;
          if (rating === undefined || !Number.isInteger(rating) || rating < 1 || rating > 5) {
            return new Response(JSON.stringify({ error: "rating must be an integer between 1 and 5" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          const title = typeof record.title === "string" ? record.title.trim() : "";
          if (!title) {
            return new Response(JSON.stringify({ error: "title is required" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          const body = typeof record.body === "string" ? record.body.trim() : "";
          if (!body) {
            return new Response(JSON.stringify({ error: "body is required" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          const userName = typeof record.userName === "string" ? record.userName.trim() : "";
          if (!userName) {
            return new Response(JSON.stringify({ error: "user name is required" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          const result = await createReview({ userId, userName, rating, title, body });
          if (!result.ok) {
            return new Response(JSON.stringify({ error: result.error }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          publish({
            kind: "review",
            id: result.value.id,
            userId,
            userName,
            rating,
            title,
            status: "pending",
            created_at: new Date().toISOString(),
          });

          return new Response(JSON.stringify({ ok: true, id: result.value.id }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (err) {
          console.error("review submit failed:", err);
          return new Response(JSON.stringify({ error: "Review submission failed" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
