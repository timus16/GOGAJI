/**
 * In-memory publish/subscribe broker for Server-Sent Events.
 * Subscribers live within the same process instance; the deterministic
 * SVG wallpaper path keeps working regardless of broker state.
 */

type FeedbackEvent =
  | { kind: "feedback"; id: string; userId: string | null; type: string; subject: string; status: string; created_at: string }
  | { kind: "review"; id: string; userId: string; userName: string; rating: number; title?: string; status: string; created_at: string };

type Controller = ReadableStreamDefaultController<Uint8Array>;

const subscribers = new Set<Controller>();

export function subscribe(controller: Controller): () => void {
  subscribers.add(controller);
  return () => {
    subscribers.delete(controller);
    try {
      controller.close();
    } catch {
      // already closed
    }
  };
}

export function publish(event: FeedbackEvent): void {
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  const bytes = new TextEncoder().encode(payload);
  for (const controller of subscribers) {
    try {
      controller.enqueue(bytes);
    } catch {
      subscribers.delete(controller);
    }
  }
}

export function subscriberCount(): number {
  return subscribers.size;
}
