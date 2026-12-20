import { createFileRoute } from "@tanstack/react-router";
import { listReviews } from "~/server/db";

export const Route = createFileRoute("/api/reviews/list")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const url = new URL(request.url);
          const approvedOnly = url.searchParams.get("approvedOnly") !== "false";

          const pageRaw = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
          const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;

          const pageSizeRaw = Number.parseInt(url.searchParams.get("pageSize") ?? "20", 10);
          const pageSize = Number.isFinite(pageSizeRaw) && pageSizeRaw > 0 ? Math.min(50, pageSizeRaw) : 20;

          const result = await listReviews(approvedOnly);
          if (!result.ok) {
            return new Response(JSON.stringify({ error: result.error }), {
              status: 500,
              headers: { "Content-Type": "application/json" },
            });
          }

          const all = result.value;
          const total = all.length;
          const totalPages = Math.ceil(total / pageSize) || 1;
          const start = (page - 1) * pageSize;
          const pageItems = all.slice(start, start + pageSize);

          return new Response(
            JSON.stringify({
              reviews: pageItems,
              page,
              pageSize,
              total,
              totalPages,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        } catch (err) {
          console.error("reviews list failed:", err);
          return new Response(JSON.stringify({ error: "Failed to load reviews" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
