import type { Chart } from "~/lib/astro";
import { GRAHAS, type PlanetKey } from "~/content/vedic-mapping";
import { NAKSHATRA_DETAILS } from "~/content/nakshatras";
import {
  AREA_YANTRA,
  YANTRAS,
  yantraForArea,
  type YantraDefinition,
} from "~/content/yantras";

export interface YantraSelection {
  yantra: YantraDefinition;
  area: string;
  highlightedGraha: string;
  highlightedCell: { row: number; col: number } | null;
  pada: number;
  rationale: string;
}

const hasArea = (area: string): boolean =>
  Object.prototype.hasOwnProperty.call(AREA_YANTRA, area);

export function selectYantra(
  chart: Chart,
  focusAreas: readonly string[],
): YantraSelection {
  const area = focusAreas.find(hasArea) ?? "spiritual";
  const yantra = YANTRAS[yantraForArea(area)];
  const nakIndex = chart.moon.nakshatraIndex;
  const record = NAKSHATRA_DETAILS.find((r) => r.index === nakIndex + 1);
  const lord = record?.lord;
  const grahaKey: PlanetKey = lord ?? chart.moon.key;
  const graha = GRAHAS[grahaKey];
  const cell = yantra.cells.find((c) => c.graha === grahaKey);
  const highlightedCell = cell ? { row: cell.row, col: cell.col } : null;
  const pada = chart.moonPada;
  const role = lord ? "nakshatra lord" : "Moon placement";
  const rationale = `${yantra.title} for ${area} - ${graha.english} (${graha.name}, ${role}) highlighted, pada ${pada}.`;
  return {
    yantra,
    area,
    highlightedGraha: grahaKey,
    highlightedCell,
    pada,
    rationale,
  };
}