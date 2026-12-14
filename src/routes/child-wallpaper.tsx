import { createFileRoute } from "@tanstack/react-router";
import { ChildWallpaper } from "~/components/ChildWallpaper";

export const Route = createFileRoute("/child-wallpaper")({
  component: ChildWallpaperPage,
});

function ChildWallpaperPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-12">
      <ChildWallpaper />
    </main>
  );
}
