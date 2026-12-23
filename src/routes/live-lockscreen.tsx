import { createFileRoute } from "@tanstack/react-router";
import { LiveLockscreenStudio } from "~/components/LiveLockscreenStudio";

export const Route = createFileRoute("/live-lockscreen")({
  head: () => ({
    meta: [
      { title: "Live Lockscreen Wallpaper Studio – Nakshatra Canvas" },
      {
        name: "description",
        content:
          "Preview your Vedic birth chart behind a real ticking phone lockscreen clock and live lunar transit ring, then unlock clean Ultra-HD PNG, vector SVG, and 6-second animated WebM exports.",
      },
    ],
    links: [
      {
        rel: "canonical",
        href: "https://nakshatra-canvas.timus1666.workers.dev/live-lockscreen",
      },
    ],
  }),
  component: LiveLockscreenPage,
});

function LiveLockscreenPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-8 md:py-12">
      <LiveLockscreenStudio />
    </div>
  );
}
