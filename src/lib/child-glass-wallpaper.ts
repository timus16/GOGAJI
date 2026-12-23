import { dms, type Chart } from "~/lib/astro";
import {
  GRAHAS,
  NAKSHATRAS,
  RASHIS,
  getProblemAreaMantra,
  type PlanetKey,
  type ProblemArea,
} from "~/content/vedic-mapping";

export type GlassThemeId = "aurora" | "pearl" | "celestial";

export interface GlassTheme {
  id: GlassThemeId;
  label: string;
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  glassFill: string;
  glassFillStrong: string;
  glassBorder: string;
  glassHighlight: string;
  ink: string;
  inkSoft: string;
  inkMuted: string;
  dark: boolean;
}

export const GLASS_THEMES: Record<GlassThemeId, GlassTheme> = {
  aurora: {
    id: "aurora",
    label: "Obsidian Aurora",
    bgStart: "#050710",
    bgMid: "#0d1326",
    bgEnd: "#070911",
    glassFill: "rgba(255,255,255,0.065)",
    glassFillStrong: "rgba(255,255,255,0.105)",
    glassBorder: "rgba(255,255,255,0.22)",
    glassHighlight: "rgba(255,255,255,0.40)",
    ink: "#f8f4ea",
    inkSoft: "rgba(248,244,234,0.82)",
    inkMuted: "rgba(248,244,234,0.58)",
    dark: true,
  },
  celestial: {
    id: "celestial",
    label: "Celestial Indigo",
    bgStart: "#09061a",
    bgMid: "#19123a",
    bgEnd: "#0b0820",
    glassFill: "rgba(245,235,255,0.07)",
    glassFillStrong: "rgba(245,235,255,0.12)",
    glassBorder: "rgba(235,220,255,0.24)",
    glassHighlight: "rgba(255,255,255,0.44)",
    ink: "#faf5ff",
    inkSoft: "rgba(250,245,255,0.84)",
    inkMuted: "rgba(250,245,255,0.60)",
    dark: true,
  },
  pearl: {
    id: "pearl",
    label: "Pearl Dawn",
    bgStart: "#f8f3eb",
    bgMid: "#ede4d7",
    bgEnd: "#f4eee4",
    glassFill: "rgba(255,255,255,0.56)",
    glassFillStrong: "rgba(255,255,255,0.74)",
    glassBorder: "rgba(255,255,255,0.88)",
    glassHighlight: "rgba(255,255,255,0.98)",
    ink: "#1c1712",
    inkSoft: "rgba(28,23,18,0.80)",
    inkMuted: "rgba(28,23,18,0.58)",
    dark: false,
  },
};

export interface ChildGlassWallpaperOptions {
  chart: Chart;
  childName: string;
  width: number;
  height: number;
  themeId: GlassThemeId;
  fontFaceCss: string;
  focusArea?: string;
  sample?: boolean;
  subtitle?: string;
}

function escapeXml(value: string | undefined | null): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function seededRandom(seed: number): () => number {
  let s = Math.floor(seed * 1_000_000) >>> 0;
  if (s === 0) s = 4219;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildStars(
  chart: Chart,
  width: number,
  height: number,
  color: string,
  accent: string,
): string {
  const moonLon = chart.moon.longitude;
  const rng = seededRandom(chart.jd + moonLon * 17.3 + chart.lagna.longitude);
  const count = Math.round(Math.min(110, Math.max(48, (width * height) / 28000)));
  const stars: string[] = [];
  const pts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < count; i += 1) {
    const x = rng() * width;
    const y = rng() * height;
    const r = 0.8 + rng() * (Math.min(width, height) * 0.0024);
    const op = (0.18 + rng() * 0.62).toFixed(2);
    const fill = i % 9 === 0 ? accent : color;
    stars.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${fill}" opacity="${op}" />`);
    if (i < 12) pts.push({ x, y });
  }

  const constellationLines: string[] = [];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    if (dist < Math.min(width, height) * 0.42) {
      constellationLines.push(
        `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${accent}" stroke-opacity="0.16" stroke-width="${Math.max(1, width * 0.0009).toFixed(2)}" />`,
      );
    }
  }
  return constellationLines.join("") + stars.join("");
}

function buildOrbRing(
  chart: Chart,
  cx: number,
  cy: number,
  radius: number,
  accent: string,
  secondary: string,
  theme: GlassTheme,
): string {
  const parts: string[] = [];
  parts.push(
    `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${accent}" stroke-opacity="0.28" stroke-width="${Math.max(1.2, radius * 0.008).toFixed(2)}" />`,
    `<circle cx="${cx}" cy="${cy}" r="${(radius * 1.13).toFixed(1)}" fill="none" stroke="${secondary}" stroke-opacity="0.18" stroke-dasharray="4 8" stroke-width="${Math.max(1, radius * 0.006).toFixed(2)}" />`,
  );

  // Subtle 12-petal lotus aura honoring the 12 rāśis
  const petalR = radius * 0.94;
  for (let i = 0; i < 12; i += 1) {
    const angle = (i * 30 - 90) * (Math.PI / 180);
    const px = cx + Math.cos(angle) * petalR;
    const py = cy + Math.sin(angle) * petalR;
    parts.push(
      `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(radius * 0.018).toFixed(1)}" fill="${i === chart.moonSign ? accent : theme.inkMuted}" opacity="${i === chart.moonSign ? "0.95" : "0.35"}" />`,
    );
  }

  // Plot actual sidereal longitudes of all 9 navagrahas around the ring
  for (const placement of chart.GRAHAS) {
    const angle = ((placement.longitude - 90) * Math.PI) / 180;
    const rOrbit = placement.key === "moon" ? radius * 1.0 : radius * 1.13;
    const px = cx + Math.cos(angle) * rOrbit;
    const py = cy + Math.sin(angle) * rOrbit;
    const g = GRAHAS[placement.key];
    const dotR = placement.key === "moon" ? radius * 0.055 : radius * 0.032;
    parts.push(
      `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(dotR * 1.8).toFixed(1)}" fill="${g.colour.accent}" opacity="0.22" />`,
      `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${dotR.toFixed(1)}" fill="${g.colour.accent}" stroke="${theme.dark ? "#0b0e17" : "#ffffff"}" stroke-width="${Math.max(1, radius * 0.008).toFixed(2)}" />`,
    );
  }

  return parts.join("");
}

function glassRect(
  x: number,
  y: number,
  w: number,
  h: number,
  rx: number,
  theme: GlassTheme,
  strong = false,
): string {
  return `
    <g>
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${rx.toFixed(1)}" fill="${strong ? theme.glassFillStrong : theme.glassFill}" stroke="url(#nc-glass-rim)" stroke-width="${Math.max(1.2, Math.min(w, h) * 0.006).toFixed(2)}" />
      <rect x="${(x + 2).toFixed(1)}" y="${(y + 2).toFixed(1)}" width="${Math.max(0, w - 4).toFixed(1)}" height="${Math.max(0, h * 0.42).toFixed(1)}" rx="${Math.max(0, rx - 2).toFixed(1)}" fill="url(#nc-glass-sheen)" opacity="${theme.dark ? "0.42" : "0.65"}" />
    </g>
  `;
}

export function buildChildGlassWallpaperSvg(options: ChildGlassWallpaperOptions): string {
  const { chart, width, height, fontFaceCss, focusArea, sample, subtitle } = options;
  const theme = GLASS_THEMES[options.themeId] ?? GLASS_THEMES.aurora;
  const displayName = options.childName.trim() || "Balaka";

  // Strictly read every astrological fact from the deterministic Chart + tables
  const moonNakshatra = NAKSHATRAS[chart.moon.nakshatraIndex] ?? chart.moonNakshatra;
  const moonLord = GRAHAS[moonNakshatra.lord];
  const moonRashi = RASHIS[chart.moonSign];
  const moonRashiLord = GRAHAS[moonRashi?.lord ?? moonNakshatra.lord];
  const sunRashi = RASHIS[chart.sunSign];
  const lagnaRashi = RASHIS[chart.lagna.signIndex];
  const lagnaLord = GRAHAS[lagnaRashi?.lord ?? moonNakshatra.lord];
  const syllableDevanagari = chart.syllable.devanagari;
  const syllableRoman = chart.syllable.roman;
  const pada = chart.moonPada;
  const accent = moonLord.colour.accent;
  const secondary = lagnaLord.colour.accent !== accent ? lagnaLord.colour.accent : moonRashiLord.colour.glow;
  const tertiary = moonRashiLord.colour.accent;
  const mantra = focusArea ? getProblemAreaMantra(focusArea as ProblemArea) : null;

  const isLandscape = width > height * 1.15;
  const isSquare = !isLandscape && width / height > 0.85;
  const pad = Math.round(Math.min(width, height) * (isLandscape ? 0.055 : 0.068));

  const titleFont = isLandscape ? Math.round(height * 0.068) : Math.round(width * 0.088);
  const bodyFont = isLandscape ? Math.round(height * 0.025) : Math.round(width * 0.032);
  const monoFont = isLandscape ? Math.round(height * 0.019) : Math.round(width * 0.024);

  const starsLayer = buildStars(
    chart,
    width,
    height,
    theme.dark ? "#ffffff" : "#43382c",
    accent,
  );

  // Build 9-planet compact row from chart.GRAHAS
  const planetEntries = chart.GRAHAS.map((p) => {
    const g = GRAHAS[p.key as PlanetKey];
    const r = RASHIS[p.signIndex];
    return {
      symbol: g.symbol,
      name: g.english,
      sign: r ? r.name : "",
      deg: `${Math.floor(p.degreeInSign)}°`,
      color: g.colour.accent,
      retro: Boolean(p.retrograde),
    };
  });

  const renderPlanetStrip = (x: number, y: number, w: number, h: number) => {
    const cols = isLandscape ? 3 : 3;
    const rows = Math.ceil(planetEntries.length / cols);
    const cellW = w / cols;
    const cellH = h / rows;
    const items = planetEntries.map((p, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = x + col * cellW + cellW / 2;
      const cy = y + row * cellH + cellH / 2;
      return `
        <g>
          <text x="${cx.toFixed(1)}" y="${(cy - cellH * 0.1).toFixed(1)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${Math.max(10, monoFont * 0.92).toFixed(1)}" font-weight="600" fill="${p.color}">${escapeXml(p.symbol)}${p.retro ? " ℞" : ""}</text>
          <text x="${cx.toFixed(1)}" y="${(cy + cellH * 0.24).toFixed(1)}" text-anchor="middle" font-family="'Geist', sans-serif" font-size="${Math.max(9, monoFont * 0.82).toFixed(1)}" fill="${theme.inkSoft}">${escapeXml(p.sign)} ${escapeXml(p.deg)}</text>
        </g>
      `;
    });
    return items.join("");
  };

  let contentMarkup = "";

  if (isLandscape) {
    // Two-column balanced landscape glassmorphism composition
    const leftW = (width - pad * 2) * 0.44;
    const rightX = pad + leftW + pad * 0.7;
    const rightW = width - rightX - pad;
    const centerOrbX = pad + leftW / 2;
    const centerOrbY = height * 0.46;
    const orbR = Math.min(leftW, height) * 0.31;

    contentMarkup = `
      ${glassRect(pad, pad, leftW, height - pad * 2, 36, theme, true)}
      ${buildOrbRing(chart, centerOrbX, centerOrbY, orbR, accent, secondary, theme)}
      <circle cx="${centerOrbX}" cy="${centerOrbY}" r="${(orbR * 0.79).toFixed(1)}" fill="${theme.glassFillStrong}" stroke="${theme.glassHighlight}" stroke-width="1.5" />
      <text x="${centerOrbX}" y="${(centerOrbY - orbR * 0.42).toFixed(1)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.85).toFixed(1)}" letter-spacing="3" fill="${accent}">NĀMA AKṢARA</text>
      <text x="${centerOrbX}" y="${(centerOrbY + orbR * 0.14).toFixed(1)}" text-anchor="middle" font-family="'Noto Sans Devanagari', sans-serif" font-size="${(orbR * 0.46).toFixed(1)}" fill="${theme.ink}">${escapeXml(syllableDevanagari)}</text>
      <text x="${centerOrbX}" y="${(centerOrbY + orbR * 0.44).toFixed(1)}" text-anchor="middle" font-family="'Cinzel', serif" font-size="${(bodyFont * 1.0).toFixed(1)}" letter-spacing="2" fill="${theme.inkSoft}">“${escapeXml(syllableRoman)}” · Pada ${pada}</text>
      <text x="${centerOrbX}" y="${(height - pad - height * 0.095).toFixed(1)}" text-anchor="middle" font-family="'Cinzel', serif" font-size="${(bodyFont * 1.15).toFixed(1)}" fill="${theme.ink}">${escapeXml(moonNakshatra.devanagari)} · ${escapeXml(moonNakshatra.name)}</text>
      <text x="${centerOrbX}" y="${(height - pad - height * 0.052).toFixed(1)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.85).toFixed(1)}" fill="${theme.inkMuted}">Lord ${escapeXml(moonLord.name)} · Deity ${escapeXml(moonNakshatra.deityRoman)}</text>

      <text x="${rightX}" y="${(pad + titleFont * 0.95).toFixed(1)}" font-family="'Cinzel', serif" font-size="${titleFont}" font-weight="600" fill="${theme.ink}">${escapeXml(displayName)}</text>
      <text x="${rightX}" y="${(pad + titleFont * 1.48).toFixed(1)}" font-family="'Geist', sans-serif" font-size="${(bodyFont * 0.96).toFixed(1)}" fill="${theme.inkSoft}">${escapeXml(subtitle || `${moonRashi?.name ?? ""} Moon · ${lagnaRashi?.name ?? ""} Lagna · ${moonNakshatra.gana} Gaṇa`)}</text>

      ${glassRect(rightX, pad + height * 0.19, rightW, height * 0.24, 26, theme)}
      <text x="${(rightX + 28).toFixed(1)}" y="${(pad + height * 0.24).toFixed(1)}" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.88).toFixed(1)}" letter-spacing="2" fill="${accent}">JANMA DETAILS</text>
      <text x="${(rightX + 28).toFixed(1)}" y="${(pad + height * 0.30).toFixed(1)}" font-family="'Geist', sans-serif" font-size="${(bodyFont * 0.94).toFixed(1)}" fill="${theme.ink}">Lagna: ${escapeXml(lagnaRashi?.name ?? "")} ${escapeXml(dms(chart.lagna.degreeInSign))}  ·  Sun: ${escapeXml(sunRashi?.name ?? "")}</text>
      <text x="${(rightX + 28).toFixed(1)}" y="${(pad + height * 0.355).toFixed(1)}" font-family="'Geist', sans-serif" font-size="${(bodyFont * 0.94).toFixed(1)}" fill="${theme.inkSoft}">Moon Rāśi: ${escapeXml(moonRashi?.name ?? "")} (${escapeXml(moonRashi?.devanagari ?? "")})  ·  Ayanāṃśa ${chart.ayanamsa.toFixed(2)}°</text>
      <text x="${(rightX + 28).toFixed(1)}" y="${(pad + height * 0.402).toFixed(1)}" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.82).toFixed(1)}" fill="${theme.inkMuted}">${escapeXml(chart.input.date)} · ${escapeXml(chart.input.time)} · ${escapeXml(chart.input.place)}</text>

      ${glassRect(rightX, pad + height * 0.46, rightW, height * 0.30, 26, theme)}
      <text x="${(rightX + 28).toFixed(1)}" y="${(pad + height * 0.505).toFixed(1)}" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.88).toFixed(1)}" letter-spacing="2" fill="${accent}">NAVAGRAHA POSITIONS (SIDEREAL)</text>
      ${renderPlanetStrip(rightX + 12, pad + height * 0.525, rightW - 24, height * 0.215)}

      ${mantra
        ? `${glassRect(rightX, height - pad - height * 0.125, rightW, height * 0.125, 22, theme)}
           <text x="${(rightX + rightW / 2).toFixed(1)}" y="${(height - pad - height * 0.072).toFixed(1)}" text-anchor="middle" font-family="'Noto Sans Devanagari', sans-serif" font-size="${(bodyFont * 1.05).toFixed(1)}" fill="${theme.ink}">${escapeXml(mantra.devanagari)}</text>
           <text x="${(rightX + rightW / 2).toFixed(1)}" y="${(height - pad - height * 0.032).toFixed(1)}" text-anchor="middle" font-family="'Geist', sans-serif" font-size="${(monoFont * 0.85).toFixed(1)}" fill="${theme.inkMuted}">${escapeXml(mantra.roman)}</text>`
        : `<text x="${(rightX + rightW).toFixed(1)}" y="${(height - pad - 10).toFixed(1)}" text-anchor="end" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.8).toFixed(1)}" fill="${theme.inkMuted}">Lāhiri Ayanāṃśa · Whole-sign Houses · Nakshatra Canvas</text>`}
    `;
  } else {
    // Portrait / Square luxury frosted glassmorphism card stack
    const cardX = pad;
    const cardW = width - pad * 2;
    const headerY = isSquare ? pad * 1.15 : height * 0.075;
    const orbCenterX = width / 2;
    const orbR = isSquare ? width * 0.16 : width * 0.215;
    const orbCenterY = isSquare ? height * 0.36 : height * 0.325;
    const heroCardY = orbCenterY - orbR * 1.24;
    const heroCardH = orbR * 3.0;

    const gridCardY = isSquare ? height * 0.625 : height * 0.585;
    const gridCardH = isSquare ? height * 0.125 : height * 0.12;

    const grahaCardY = gridCardY + gridCardH + height * 0.022;
    const grahaCardH = isSquare ? height * 0.15 : height * 0.165;

    const footerY = grahaCardY + grahaCardH + height * 0.022;
    const footerH = Math.max(height * 0.055, height - footerY - pad * 0.85);

    contentMarkup = `
      <text x="${orbCenterX}" y="${headerY.toFixed(1)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.96).toFixed(1)}" letter-spacing="4" fill="${accent}">${escapeXml(sample ? "SAMPLE · JANMA KUNDLI" : "JANMA KUNDLI · GLASS EDITION")}</text>
      <text x="${orbCenterX}" y="${(headerY + titleFont * 1.05).toFixed(1)}" text-anchor="middle" font-family="'Cinzel', serif" font-size="${titleFont}" font-weight="600" letter-spacing="2" fill="${theme.ink}">${escapeXml(displayName)}</text>
      <text x="${orbCenterX}" y="${(headerY + titleFont * 1.56).toFixed(1)}" text-anchor="middle" font-family="'Geist', sans-serif" font-size="${(bodyFont * 0.96).toFixed(1)}" fill="${theme.inkSoft}">${escapeXml(subtitle || `${chart.input.date} · ${chart.input.time} · ${chart.input.place}`)}</text>

      ${glassRect(cardX, heroCardY, cardW, heroCardH, 38, theme, true)}
      ${buildOrbRing(chart, orbCenterX, orbCenterY, orbR, accent, secondary, theme)}
      <circle cx="${orbCenterX}" cy="${orbCenterY}" r="${(orbR * 0.78).toFixed(1)}" fill="${theme.glassFillStrong}" stroke="${theme.glassHighlight}" stroke-width="1.5" />
      <text x="${orbCenterX}" y="${(orbCenterY - orbR * 0.41).toFixed(1)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.76).toFixed(1)}" letter-spacing="3" fill="${accent}">NĀMA AKṢARA</text>
      <text x="${orbCenterX}" y="${(orbCenterY + orbR * 0.14).toFixed(1)}" text-anchor="middle" font-family="'Noto Sans Devanagari', sans-serif" font-size="${(orbR * 0.46).toFixed(1)}" fill="${theme.ink}">${escapeXml(syllableDevanagari)}</text>
      <text x="${orbCenterX}" y="${(orbCenterY + orbR * 0.44).toFixed(1)}" text-anchor="middle" font-family="'Cinzel', serif" font-size="${(bodyFont * 0.94).toFixed(1)}" letter-spacing="2" fill="${theme.inkSoft}">“${escapeXml(syllableRoman)}” · Pada ${pada}</text>
      <text x="${orbCenterX}" y="${(heroCardY + heroCardH - bodyFont * 2.15).toFixed(1)}" text-anchor="middle" font-family="'Cinzel', serif" font-size="${(bodyFont * 1.15).toFixed(1)}" font-weight="600" fill="${theme.ink}">${escapeXml(moonNakshatra.devanagari)} · ${escapeXml(moonNakshatra.name)}</text>
      <text x="${orbCenterX}" y="${(heroCardY + heroCardH - bodyFont * 0.95).toFixed(1)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.80).toFixed(1)}" fill="${theme.inkMuted}">Lord ${escapeXml(moonLord.name)} · Deity ${escapeXml(moonNakshatra.deityRoman)} · ${escapeXml(moonNakshatra.gana)}</text>

      ${glassRect(cardX, gridCardY, cardW, gridCardH, 28, theme)}
      <line x1="${(width / 2).toFixed(1)}" y1="${(gridCardY + 18).toFixed(1)}" x2="${(width / 2).toFixed(1)}" y2="${(gridCardY + gridCardH - 18).toFixed(1)}" stroke="${theme.glassBorder}" stroke-opacity="0.5" stroke-width="1" />
      <text x="${(cardX + cardW * 0.25).toFixed(1)}" y="${(gridCardY + gridCardH * 0.30).toFixed(1)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.78).toFixed(1)}" letter-spacing="2" fill="${accent}">JANMA RĀŚI</text>
      <text x="${(cardX + cardW * 0.25).toFixed(1)}" y="${(gridCardY + gridCardH * 0.62).toFixed(1)}" text-anchor="middle" font-family="'Cinzel', serif" font-size="${(bodyFont * 1.12).toFixed(1)}" fill="${theme.ink}">${escapeXml(moonRashi?.name ?? "")}</text>
      <text x="${(cardX + cardW * 0.25).toFixed(1)}" y="${(gridCardY + gridCardH * 0.84).toFixed(1)}" text-anchor="middle" font-family="'Geist', sans-serif" font-size="${(monoFont * 0.80).toFixed(1)}" fill="${theme.inkMuted}">${escapeXml(moonRashi?.devanagari ?? "")} · Sun ${escapeXml(sunRashi?.name ?? "")}</text>

      <text x="${(cardX + cardW * 0.75).toFixed(1)}" y="${(gridCardY + gridCardH * 0.30).toFixed(1)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.78).toFixed(1)}" letter-spacing="2" fill="${accent}">LAGNA (ASC)</text>
      <text x="${(cardX + cardW * 0.75).toFixed(1)}" y="${(gridCardY + gridCardH * 0.62).toFixed(1)}" text-anchor="middle" font-family="'Cinzel', serif" font-size="${(bodyFont * 1.12).toFixed(1)}" fill="${theme.ink}">${escapeXml(lagnaRashi?.name ?? "")}</text>
      <text x="${(cardX + cardW * 0.75).toFixed(1)}" y="${(gridCardY + gridCardH * 0.84).toFixed(1)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.80).toFixed(1)}" fill="${theme.inkMuted}">${escapeXml(dms(chart.lagna.degreeInSign))} · ${escapeXml(lagnaLord.name)}</text>

      ${glassRect(cardX, grahaCardY, cardW, grahaCardH, 28, theme)}
      <text x="${orbCenterX}" y="${(grahaCardY + grahaCardH * 0.17).toFixed(1)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.78).toFixed(1)}" letter-spacing="2.5" fill="${accent}">NAVAGRAHA · SIDEREAL</text>
      ${renderPlanetStrip(cardX + 18, grahaCardY + grahaCardH * 0.24, cardW - 36, grahaCardH * 0.68)}

      ${mantra
        ? `${glassRect(cardX, footerY, cardW, footerH, 22, theme)}
           <text x="${orbCenterX}" y="${(footerY + footerH * 0.48).toFixed(1)}" text-anchor="middle" font-family="'Noto Sans Devanagari', sans-serif" font-size="${(bodyFont * 0.96).toFixed(1)}" fill="${theme.ink}">${escapeXml(mantra.devanagari)}</text>
           <text x="${orbCenterX}" y="${(footerY + footerH * 0.78).toFixed(1)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.76).toFixed(1)}" fill="${theme.inkMuted}">${escapeXml(mantra.roman)}</text>`
        : `<text x="${orbCenterX}" y="${(footerY + footerH * 0.54).toFixed(1)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${(monoFont * 0.76).toFixed(1)}" letter-spacing="1.8" fill="${theme.inkMuted}">LĀHIRI ${chart.ayanamsa.toFixed(2)}° · WHOLE-SIGN HOUSES · NAKSHATRA CANVAS</text>`}
    `;
  }

  const blurTop = Math.round(Math.min(width, height) * 0.14);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escapeXml(displayName)} Vedic glassmorphism child wallpaper">
  <defs>
    <style>${fontFaceCss}</style>
    <linearGradient id="nc-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${theme.bgStart}" />
      <stop offset="52%" stop-color="${theme.bgMid}" />
      <stop offset="100%" stop-color="${theme.bgEnd}" />
    </linearGradient>
    <linearGradient id="nc-glass-rim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${theme.glassHighlight}" />
      <stop offset="45%" stop-color="${theme.glassBorder}" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.35" />
    </linearGradient>
    <linearGradient id="nc-glass-sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.32" />
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
    </linearGradient>
    <filter id="nc-aurora-blur" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="${blurTop}" />
    </filter>
  </defs>

  <rect width="${width}" height="${height}" fill="url(#nc-bg)" />

  <g filter="url(#nc-aurora-blur)" opacity="${theme.dark ? "0.52" : "0.34"}">
    <circle cx="${(width * 0.22).toFixed(1)}" cy="${(height * 0.20).toFixed(1)}" r="${(Math.min(width, height) * 0.42).toFixed(1)}" fill="${accent}" />
    <circle cx="${(width * 0.84).toFixed(1)}" cy="${(height * 0.44).toFixed(1)}" r="${(Math.min(width, height) * 0.36).toFixed(1)}" fill="${secondary}" />
    <circle cx="${(width * 0.38).toFixed(1)}" cy="${(height * 0.82).toFixed(1)}" r="${(Math.min(width, height) * 0.38).toFixed(1)}" fill="${tertiary}" />
  </g>

  ${starsLayer}
  ${contentMarkup}
</svg>`;
}
