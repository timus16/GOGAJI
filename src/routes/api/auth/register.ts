import { createFileRoute } from "@tanstack/react-router";
import { registerAccount, type CredentialsInput } from "~/server/api-auth.server";
import { parseCredentialsInput } from "~/server/auth-core.server";

export const Route = createFileRoute("/api/auth/register")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          let raw: unknown;
          try {
            raw = await request.json();
          } catch {
            return new Response(JSON.stringify({ ok: false, error: "Invalid email or password" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }
          const data: CredentialsInput = parseCredentialsInput(raw);
          const result = await registerAccount(data, request);
          const { cookieHeader, ...responseBody } = result;
          const headers: Record<string, string> = { "Content-Type": "application/json" };
          if (cookieHeader) {
            headers["Set-Cookie"] = cookieHeader;
          }
          return new Response(JSON.stringify(responseBody), {
            status: result.ok ? 200 : 400,
            headers,
          });
        } catch {
          console.error("registration route failed");
          return new Response(JSON.stringify({ ok: false, error: "Registration failed" }), {
            status: 500,
            headers: { "Content-Type": "application/json" }
          });
        }
      },
    },
  },
});