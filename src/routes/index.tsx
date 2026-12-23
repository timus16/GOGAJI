import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Generator from "~/components/Generator";
import HeroNicheA from "~/content/hero-niche-a";

interface LandingParams {
  name: string;
  subject: "self" | "child";
  autoGenerate: boolean;
  initialDate: string;
  initialTime: string;
  initialPlace: string;
}

const NO_PARAMS: LandingParams = {
  name: "",
  subject: "self",
  autoGenerate: false,
  initialDate: "",
  initialTime: "",
  initialPlace: "",
};

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const [params, setParams] = useState<LandingParams>(NO_PARAMS);

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const name = (search.get("name") ?? "").trim();
    const subjectParam = search.get("for");
    const subject =
      subjectParam === "child" || subjectParam === "girl" || subjectParam === "boy"
        ? "child"
        : "self";
    const autoGenerate = search.get("generate") === "1";
    const initialDate = search.get("date") ?? "";
    const initialTime = search.get("time") ?? "";
    const initialPlace = search.get("place") ?? "";
    setParams({ name, subject, autoGenerate, initialDate, initialTime, initialPlace });
  }, []);

  return (
    <div className="min-h-dvh bg-[#0b0805] bg-[radial-gradient(120%_80%_at_50%_-10%,#2a1a0d_0%,#0b0805_60%)] text-neutral-100">
      <HeroNicheA />
      <section id="generator" aria-label="Birth chart and wallpaper studio" className="scroll-mt-20 pb-16 pt-12">
        <Generator
          initialName={params.name}
          subject={params.subject}
          autoGenerate={params.autoGenerate}
          initialDate={params.initialDate}
          initialTime={params.initialTime}
          initialPlace={params.initialPlace}
        />
      </section>
    </div>
  );
}
