import { createFileRoute } from "@tanstack/react-router";
import { sessionState, type SessionInput } from "~/server/api-auth.server";

export const Route = createFileRoute("/api/auth/session")({
  server: {
    handlers: {
      GET: async () =>
        new Response(JSON.stringify({ error: "Method not allowed. Use POST." }), {
          status: 405,
          headers: { "Content-Type": "application/json", Allow: "POST" },
        }),
      POST: async ({ request }) => {
        try {
          let data: SessionInput = {};
          try {
            const text = await request.text();
            if (text.trim()) data = JSON.parse(text) as SessionInput;
          } catch {
            data = {};
          }
          const result = await sessionState(data, request);
          return new Response(JSON.stringify(result), {
            headers: { "Content-Type": "application/json" }
          });
        } catch (err) {
          return new Response(JSON.stringify({ 
            loggedIn: false, plan: "free", isPremium: false, 
            quota: { used: 0, limit: 0, remaining: 0, authRequired: true },
            error: "Session check failed" 
          }), { status: 500, headers: { "Content-Type": "application/json" } });
        }
      },
    },
  },
});