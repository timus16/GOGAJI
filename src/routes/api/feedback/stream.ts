import { createFileRoute } from "@tanstack/react-router";
import { subscribe } from "~/server/feedback-broker";

export const Route = createFileRoute("/api/feedback/stream")({
  server: {
    handlers: {
      GET: async () => {
        const encoder = new TextEncoder();
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "hello" })}\n\n`));
            const heartbeat = setInterval(() => {
              try {
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "heartbeat" })}\n\n`));
              } catch {
                clearInterval(heartbeat);
              }
            }, 30_000);
            const unsubscribe = subscribe(controller);
            return () => {
              clearInterval(heartbeat);
              unsubscribe();
            };
          },
        });
        return new Response(stream, {
          headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
            "X-Accel-Buffering": "no",
          },
        });
      },
    },
  },
});
