import { createFileRoute } from "@tanstack/react-router";
import { ChildWallpaper } from "~/components/ChildWallpaper";

export const Route = createFileRoute("/child-wallpaper")({
  head: () => ({
    meta: [
      { title: "Child Glassmorphism Kundli Wallpaper – Nakshatra Canvas" },
      {
        name: "description",
        content:
          "Create a bespoke frosted glassmorphism Vedic child wallpaper with exact Nāmakaraṇa syllable, nakshatra, pada, lagna, and Navagraha placements.",
      },
    ],
    links: [
      {
        rel: "canonical",
        href: "https://nakshatra-canvas.timus1666.workers.dev/child-wallpaper",
      },
    ],
  }),
  component: ChildWallpaperPage,
});

function ChildWallpaperPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 md:px-8 md:py-14">
      <ChildWallpaper />
    </div>
  );
}
