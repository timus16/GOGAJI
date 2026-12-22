import {
  createStartHandler,
  createServerEntry as createCoreServerEntry,
} from "@tanstack/react-start/server";
import type { Register } from "@tanstack/react-router";
import type { RequestHandler } from "@tanstack/react-start/server";
import { StartServer } from "@tanstack/react-start/server";
import { renderRouterToStream } from "@tanstack/react-router/ssr/server";
import { defineHandlerCallback } from "@tanstack/router-core/ssr/server";
import { env as cloudflareEnv } from "cloudflare:workers";
import { processWallpaperJob } from "~/server/queue-consumer";
import { JobsDurableObject } from "~/server/jobs-do";
import { RateLimiterDO } from "~/server/rate-limiter-do";
import { syncEnv, type WorkerEnv } from "~/server/env-sync";

function resolveRuntimeEnv(): WorkerEnv {
  const cf =
    cloudflareEnv && typeof cloudflareEnv === "object" && Object.keys(cloudflareEnv).length > 0
      ? cloudflareEnv
      : undefined;
  const globalCf = (globalThis as { __CF_ENV__?: WorkerEnv }).__CF_ENV__;
  const nodeEnv = typeof process !== "undefined" ? process.env : undefined;
  return (cf ?? globalCf ?? nodeEnv ?? {}) as unknown as WorkerEnv;
}

const fetch = createStartHandler(
  defineHandlerCallback(async ({ request, router, responseHeaders }) => {
    syncEnv(resolveRuntimeEnv());
    const url = new URL(request.url);
    const pathname = url.pathname;

    const isApiRoute = pathname.startsWith("/api/");

    if (!isApiRoute) {
      try {
        await router.load({ _signal: request.signal, _skipLocationUpdate: true });
        const matches = router.state.matches;
        if (matches.length > 0) {
          const matchedRoute = matches[matches.length - 1];
          const route = router.routesById[matchedRoute.routeId];

          if (route?.server?.handlers?.[request.method as keyof typeof route.server.handlers]) {
            const handler = route.server.handlers[request.method as keyof typeof route.server.handlers];
            const res = await handler({
              request,
              router,
              responseHeaders,
              params: matchedRoute.params,
              next: () =>
                renderRouterToStream({
                  request,
                  router,
                  responseHeaders,
                  children: <StartServer router={router} />,
                }),
            });
            if (res instanceof Response) return res;
          }
        }
      } catch (e) {
        console.error("[SSR] router.load failed:", e);
        return new Response("Internal Server Error", { status: 500 });
      }
    }

    let routeId = pathname;
    if (pathname.startsWith("/api/auth/") || pathname === "/api/preview") {
      routeId = pathname;
    }
    let route = router.routesById[routeId];
    if (!route && isApiRoute && pathname.startsWith("/api/job/")) {
      route = router.routesById["/api/job/$id"];
    }
    if (route?.server?.handlers) {
      const handler = route.server.handlers[request.method as keyof typeof route.server.handlers];
      if (handler) {
        const params = pathname.startsWith("/api/job/")
          ? { id: pathname.slice("/api/job/".length) }
          : undefined;
        return handler({ request, router, responseHeaders, params });
      }
      if (isApiRoute) {
        const allow = Object.keys(route.server.handlers).join(", ");
        return new Response(JSON.stringify({ error: "Method not allowed" }), {
          status: 405,
          headers: { "Content-Type": "application/json", ...(allow ? { Allow: allow } : {}) },
        });
      }
    } else if (isApiRoute && !pathname.startsWith("/api/job/")) {
      return new Response(JSON.stringify({ error: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    return renderRouterToStream({
      request,
      router,
      responseHeaders,
      children: <StartServer router={router} />,
    });
  })
);

export type ServerEntry = { fetch: RequestHandler<Register> };
export const createServerEntry: (entry: ServerEntry) => ServerEntry =
  createCoreServerEntry<Register>;

export { processWallpaperJob, JobsDurableObject, RateLimiterDO, syncEnv };

export default createServerEntry({ fetch });
