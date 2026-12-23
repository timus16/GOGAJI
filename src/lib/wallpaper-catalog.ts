import type { CSSProperties } from "react";
import type { StylePreset } from "~/content/vedic-mapping";

export type AestheticCategory = "all" | "temple" | "cosmic" | "aura" | "minimal";

export interface AestheticCategoryOption {
  id: AestheticCategory;
  label: string;
}

export const AESTHETIC_CATEGORIES: readonly AestheticCategoryOption[] = [
  { id: "all", label: "All" },
  { id: "temple", label: "Temple" },
  { id: "cosmic", label: "Cosmic" },
  { id: "aura", label: "Aura" },
  { id: "minimal", label: "Minimal" },
];

export function filterPresetsByCategory(
  presets: readonly StylePreset[],
  category: AestheticCategory,
): StylePreset[] {
  if (category === "all") return [...presets];
  return presets.filter((p) => p.category === category);
}

/** CSS gradient background previewing a preset's real wallpaper tones. */
export function presetSwatchStyle(preset: StylePreset): CSSProperties {
  const { from, via, to, angle } = preset.bg;
  return {
    backgroundImage: `linear-gradient(${angle}deg, ${from} 0%, ${via} 52%, ${to} 100%)`,
  };
}

const SAMPLE_PREVIEW_COLOR = {
  accent: "#e8c06a",
  deep: "#4c3822",
  glow: "#fff1c6",
};

export interface SilhouettePalette {
  ink: string;
  inkSoft: string;
  rule: string;
  badgeBg: string;
  badgeBorder: string;
  vignette: string;
}

export function previewSilhouetteColors(preset: StylePreset): SilhouettePalette {
  const ink = preset.ink(SAMPLE_PREVIEW_COLOR);
  const inkSoft = preset.inkSoft(SAMPLE_PREVIEW_COLOR);
  const rule = preset.rule(SAMPLE_PREVIEW_COLOR);
  return {
    ink,
    inkSoft,
    rule,
    badgeBg: preset.dark ? "rgba(0,0,0,0.42)" : "rgba(255,255,255,0.58)",
    badgeBorder: preset.dark ? "rgba(255,255,255,0.18)" : "rgba(36,29,22,0.18)",
    vignette: preset.bg.vignette,
  };
}
