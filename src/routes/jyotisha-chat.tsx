import { createFileRoute } from "@tanstack/react-router";
import { JyotishaChatStudio } from "~/components/JyotishaChatStudio";
import { StudioErrorBoundary } from "~/components/StudioErrorBoundary";

export const Route = createFileRoute("/jyotisha-chat")({
  head: () => ({
    meta: [
      { title: "AI Jyotiṣa Chat with Chart Memory – Nakshatra Canvas" },
      {
        name: "description",
        content:
          "Ask follow-up Vedic astrology questions in English, Hinglish, or Hindi grounded in your exact Lāhiri sidereal chart and active daśā. Top up credits from ₹29 via Direct UPI QR.",
      },
    ],
    links: [{ rel: "canonical", href: "https://nakshatra-canvas.timus1666.workers.dev/jyotisha-chat" }],
  }),
  component: JyotishaChatRoute,
});

function JyotishaChatRoute() {
  return (
    <StudioErrorBoundary>
      <JyotishaChatStudio />
    </StudioErrorBoundary>
  );
}
