import { createFileRoute } from "@tanstack/react-router";
import { RegionalStudio } from "~/components/RegionalStudio";
import { StudioErrorBoundary } from "~/components/StudioErrorBoundary";

export const Route = createFileRoute("/regional")({
  head: () => ({
    meta: [
      { title: "Pan-India Regional Vedic Astrology (28 States & 8 UTs) – Nakshatra Canvas" },
      {
        name: "description",
        content:
          "Compute authentic Tamil, Malayalam, Bengali, Telugu, Kannada, Marathi, Gujarati, Odia, Punjabi, Assamese, and North Indian kundlis with amānta/pūrṇimānta reckoning and native scripts.",
      },
    ],
    links: [
      {
        rel: "canonical",
        href: "https://nakshatra-canvas.timus1666.workers.dev/regional",
      },
    ],
  }),
  component: RegionalRoute,
});

function RegionalRoute() {
  return (
    <StudioErrorBoundary>
      <RegionalStudio />
    </StudioErrorBoundary>
  );
}
