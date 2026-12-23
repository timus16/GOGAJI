import { createFileRoute } from "@tanstack/react-router";
import { DeityMantraStudio } from "~/components/DeityMantraStudio";
import { StudioErrorBoundary } from "~/components/StudioErrorBoundary";

export const Route = createFileRoute("/deity-wallpaper")({
  head: () => ({
    meta: [
      { title: "Deity & Bīja Mantra Wallpaper Studio – Nakshatra Canvas" },
      {
        name: "description",
        content:
          "Generate a free preview of a gilded temple-frame devotional deity & Bīja Mantra wallpaper matched to your Vedic birth chart and life concern. Download HD for ₹199 via Direct UPI QR.",
      },
    ],
    links: [
      {
        rel: "canonical",
        href: "https://nakshatra-canvas.timus1666.workers.dev/deity-wallpaper",
      },
    ],
  }),
  component: DeityWallpaperRoute,
});

function DeityWallpaperRoute() {
  return (
    <StudioErrorBoundary>
      <DeityMantraStudio />
    </StudioErrorBoundary>
  );
}
