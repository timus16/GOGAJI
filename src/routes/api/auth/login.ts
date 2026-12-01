import { createFileRoute } from "@tanstack/react-router";
import { loginAccount, type CredentialsInput } from "~/server/api-auth.server";

export const Route = createFileRoute("/api/auth/login")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const data: CredentialsInput = await request.json();
          const result = await loginAccount(data, request);
          const { cookieHeader, ...responseBody } = result;
          const headers: Record<string, string> = { "Content-Type": "application/json" };
          if (cookieHeader) {
            headers["Set-Cookie"] = cookieHeader;
          }
          return new Response(JSON.stringify(responseBody), {
            status: result.ok ? 200 : 400,
            headers,
          });
        } catch (err) {
          return new Response(JSON.stringify({ ok: false, error: "Login failed" }), {
            status: 500,
            headers: { "Content-Type": "application/json" }
          });
        }
      },
    },
  },
});
