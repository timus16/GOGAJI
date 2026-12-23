import { createFileRoute } from "@tanstack/react-router";
import { MasterEngineStudio } from "~/components/MasterEngineStudio";
import { StudioErrorBoundary } from "~/components/StudioErrorBoundary";

export const Route = createFileRoute("/master-engine")({
  head: () => ({
    meta: [
      { title: "Advanced Jaimini & Classical Predictive Engine – Nakshatra Canvas" },
      {
        name: "description",
        content:
          "Deterministic 7 Chara Karakas, Jaimini Chara Dasha, Double Transit triggers, Ashtakavarga filters, and BVB marriage timing scoring engine.",
      },
    ],
    links: [
      {
        rel: "canonical",
        href: "https://nakshatra-canvas.timus1666.workers.dev/master-engine",
      },
    ],
  }),
  component: MasterEngineRoute,
});

function MasterEngineRoute() {
  return (
    <StudioErrorBoundary>
      <MasterEngineStudio />
    </StudioErrorBoundary>
  );
}
