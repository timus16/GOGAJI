import type { Chart } from "~/lib/astro";
import { rashiOf } from "~/lib/astro";
import {
  GRAHAS,
  presetById,
  type Graha,
  type PlanetKey,
} from "~/content/vedic-mapping";
import type { DeityIconId, YantraCell } from "~/content/yantras";
import { selectYantra } from "~/lib/yantra-selection";
import { buildWallpaperSvg } from "~/lib/wallpaper";

export interface YantraArtOptions {
  chart: Chart;
  focusAreas: readonly string[];
  width: number;
  height: number;
  size?: { width: number; height: number };
  motion?: boolean;
  fontFaceCss?: string;
}

const DEV = "'Noto Sans Devanagari', serif";
const DISPLAY = "'Cinzel', serif";
const PRESET_ID = "temple-gold";
const GLYPH_EM = 0.7;

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const preset = presetById(PRESET_ID);

const planetKeys = Object.keys(GRAHAS) as PlanetKey[];

const fitGlyphs = (size: number, s: string, maxWidth: number, perCharExtra = 0): number => {
  const n = Math.max(1, s.length);
  if (n * (GLYPH_EM * size + perCharExtra) <= maxWidth) return size;
  return Math.max(8, (maxWidth / n - perCharExtra) / GLYPH_EM);
};

const grahaForKey = (key: string): Graha | null => {
  const found = planetKeys.find((k) => k === key);
  return found ? GRAHAS[found] : null;
};

const grahaForAccent = (accent: string): Graha | null => {
  const found = planetKeys.find((k) => GRAHAS[k].colour.accent === accent);
  return found ? GRAHAS[found] : null;
};

let sharedMotionCss: string | null = null;

function wallpaperMotionCss(chart: Chart): string {
  if (sharedMotionCss !== null) return sharedMotionCss;
  sharedMotionCss = "";
  try {
    const svg = buildWallpaperSvg({
      chart,
      presetId: PRESET_ID,
      width: 256,
      height: 256,
      motion: true,
    });
    const match = /<style>([\s\S]*?)<\/style>/.exec(svg);
    if (match && match[1].includes("nc-motion")) sharedMotionCss = match[1];
  } catch {
    sharedMotionCss = "";
  }
  return sharedMotionCss;
}

function petals(
  cx: number, cy: number, r0: number, r1: number, n: number, sw: number, colour: string,
): string {
  const mid = (r0 + r1) / 2;
  let out = "";
  for (let i = 0; i < n; i += 1) {
    const a = (i * 360) / n;
    out += `<ellipse cx="${cx.toFixed(2)}" cy="${(cy - mid).toFixed(2)}" rx="${((r1 - r0) / 2.6).toFixed(2)}" ry="${((r1 - r0) / 2).toFixed(2)}" transform="rotate(${a} ${cx.toFixed(2)} ${cy.toFixed(2)})" fill="none" stroke="${colour}" stroke-width="${sw.toFixed(2)}"/>`;
  }
  return out;
}

function bhupura(cx: number, cy: number, half: number, sw: number, colour: string): string {
  const s = half;
  const g = half * 0.15;
  const x = (cx - s).toFixed(2);
  const y = (cy - s).toFixed(2);
  const square = (k: number) =>
    `<rect x="${(cx - s * k).toFixed(2)}" y="${(cy - s * k).toFixed(2)}" width="${(2 * s * k).toFixed(2)}" height="${(2 * s * k).toFixed(2)}" fill="none" stroke="${colour}" stroke-width="${(sw * 0.8).toFixed(2)}" opacity="0.9"/>`;
  const gates = `<path d="M${(cx - g).toFixed(2)} ${y} L${(cx + g).toFixed(2)} ${y} L${(cx + g).toFixed(2)} ${(cy - s * 0.8).toFixed(2)} L${(cx - g).toFixed(2)} ${(cy - s * 0.8).toFixed(2)} Z
             M${(cx - g).toFixed(2)} ${(cy + s * 0.8).toFixed(2)} L${(cx + g).toFixed(2)} ${(cy + s * 0.8).toFixed(2)} L${(cx + g).toFixed(2)} ${(cy + s).toFixed(2)} L${(cx - g).toFixed(2)} ${(cy + s).toFixed(2)} Z
             M${x} ${(cy - g).toFixed(2)} L${x} ${(cy + g).toFixed(2)} L${(cx - s * 0.8).toFixed(2)} ${(cy + g).toFixed(2)} L${(cx - s * 0.8).toFixed(2)} ${(cy - g).toFixed(2)} Z
             M${(cx + s * 0.8).toFixed(2)} ${(cy - g).toFixed(2)} L${(cx + s * 0.8).toFixed(2)} ${(cy + g).toFixed(2)} L${(cx + s).toFixed(2)} ${(cy + g).toFixed(2)} L${(cx + s).toFixed(2)} ${(cy - g).toFixed(2)} Z"
       fill="none" stroke="${colour}" stroke-width="${sw.toFixed(2)}" opacity="0.9"/>`;
  return `<rect x="${x}" y="${y}" width="${(2 * s).toFixed(2)}" height="${(2 * s).toFixed(2)}" fill="none" stroke="${colour}" stroke-width="${(sw * 1.6).toFixed(2)}"/>
    ${square(0.9)}${square(0.8)}${gates}`;
}

function deityIcon(icon: DeityIconId, sw: number): string {
  const st = `fill="none" stroke-width="${sw.toFixed(3)}" stroke-linecap="round" stroke-linejoin="round"`;
  switch (icon) {
    case "sun": {
      let rays = "";
      for (let i = 0; i < 12; i += 1) {
        const a = (i * 30) * Math.PI / 180;
        const c0 = Math.cos(a);
        const s0 = Math.sin(a);
        rays += `<line x1="${(c0 * 0.28).toFixed(3)}" y1="${(s0 * 0.28).toFixed(3)}" x2="${(c0 * 0.44).toFixed(3)}" y2="${(s0 * 0.44).toFixed(3)}" ${st}/>`;
      }
      return `<circle cx="0" cy="0" r="0.21" ${st}/>${rays}`;
    }
    case "crescent":
      return `<path d="M0.10 -0.34 A0.34 0.34 0 1 0 0.10 0.34 A0.26 0.26 0 1 1 0.10 -0.34 Z" ${st}/>`;
    case "mace":
      return `<path d="M0 -0.44 L0 0.46" ${st}/>
        <circle cx="0" cy="-0.24" r="0.15" ${st}/>
        <path d="M-0.17 -0.30 A0.20 0.20 0 0 1 0.17 -0.30" ${st}/>
        <path d="M-0.09 0.28 L0.09 0.28" ${st}/>`;
    case "trident":
      return `<path d="M0 -0.42 L0 0.46" ${st}/>
        <path d="M-0.22 0.06 L-0.22 -0.18 Q-0.22 -0.32 -0.11 -0.37" ${st}/>
        <path d="M0.22 0.06 L0.22 -0.18 Q0.22 -0.32 0.11 -0.37" ${st}/>
        <path d="M-0.22 -0.12 L-0.10 -0.34 L0 -0.42 L0.10 -0.34 L0.22 -0.12" ${st}/>
        <path d="M-0.24 0.06 L0.24 0.06" ${st}/>`;
    case "lotus": {
      let bloom = "";
      for (let i = 0; i < 8; i += 1) {
        const a = (i * 45) * Math.PI / 180;
        const px = (Math.cos(a) * 0.21).toFixed(3);
        const py = (Math.sin(a) * 0.21 - 0.04).toFixed(3);
        bloom += `<ellipse cx="${px}" cy="${py}" rx="0.09" ry="0.19" transform="rotate(${i * 45} ${px} ${py})" ${st}/>`;
      }
      return `${bloom}<circle cx="0" cy="-0.04" r="0.07" fill="currentColor" stroke="none"/>`;
    }
    case "scales":
      return `<path d="M0 -0.40 L0 0.34" ${st}/>
        <path d="M-0.36 -0.26 L0.36 -0.26" ${st}/>
        <path d="M-0.30 -0.26 L-0.38 0.02 L-0.22 0.02 Z" ${st}/>
        <path d="M0.30 -0.26 L0.22 0.02 L0.38 0.02 Z" ${st}/>
        <path d="M-0.15 0.38 L0.15 0.38" ${st}/>`;
    case "spear":
      return `<path d="M0 -0.46 L0.10 -0.25 L0.05 -0.08 L-0.05 -0.08 L-0.10 -0.25 Z" ${st}/>
        <path d="M0 -0.08 L0 0.46" ${st}/>
        <path d="M-0.10 0.06 L0.10 0.06" ${st}/>`;
    case "shield":
      return `<path d="M0 -0.40 L0.32 -0.26 L0.32 0.04 Q0.32 0.30 0 0.42 Q-0.32 0.30 -0.32 0.04 L-0.32 -0.26 Z" ${st}/>`;
    case "none":
    default:
      return "";
  }
}

function magicSquarePlate(
  g: Graha,
  cx: number, cy: number, side: number, sw: number,
  accent: string, ink: string, soft: string, glow: string,
): string {
  const square = g.yantra?.square;
  if (!square) return "";
  const n = square.length;
  const x = cx - side / 2;
  const y = cy - side / 2;
  const cell = side / n;
  const fs = Math.max(3, (cell * 0.72) / 1.25);
  let out = `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${side.toFixed(2)}" height="${side.toFixed(2)}" fill="none" stroke="${accent}" stroke-width="${(sw * 0.9).toFixed(2)}"/>`;
  for (let i = 1; i < n; i += 1) {
    out += `<line x1="${(x + i * cell).toFixed(2)}" y1="${y.toFixed(2)}" x2="${(x + i * cell).toFixed(2)}" y2="${(y + side).toFixed(2)}" stroke="${soft}" stroke-width="${(sw * 0.3).toFixed(2)}" opacity="0.5"/>`;
    out += `<line x1="${x.toFixed(2)}" y1="${(y + i * cell).toFixed(2)}" x2="${(x + side).toFixed(2)}" y2="${(y + i * cell).toFixed(2)}" stroke="${soft}" stroke-width="${(sw * 0.3).toFixed(2)}" opacity="0.5"/>`;
  }
  for (let r = 0; r < n; r += 1) {
    for (let ci = 0; ci < n; ci += 1) {
      const value = square[r]?.[ci];
      if (value === undefined) continue;
      out += `<text x="${(x + (ci + 0.5) * cell).toFixed(2)}" y="${(y + (r + 0.68) * cell).toFixed(2)}" fill="${r === ci ? glow : ink}" font-size="${fs.toFixed(2)}" text-anchor="middle" font-family="${DISPLAY}" style="font-optical-sizing: auto" opacity="${r === ci ? 1 : 0.85}">${value}</text>`;
    }
  }
  return out;
}

function nadaBindu(
  cx: number, cy: number, size: number, sw: number, accent: string, glow: string,
): string {
  return `<path d="M${(cx - size * 0.36).toFixed(2)} ${(cy + size * 0.14).toFixed(2)} Q${cx.toFixed(2)} ${(cy - size * 0.4).toFixed(2)} ${(cx + size * 0.36).toFixed(2)} ${(cy + size * 0.14).toFixed(2)}" fill="none" stroke="${accent}" stroke-width="${(sw * 1.1).toFixed(2)}"/>
    <circle cx="${cx.toFixed(2)}" cy="${(cy - size * 0.02).toFixed(2)}" r="${(size * 0.12).toFixed(2)}" fill="${glow}"/>`;
}

function navagrahaPlate(
  cells: YantraCell[],
  highlighted: { row: number; col: number } | null,
  pada: number,
  cx: number, cy: number, side: number, sw: number,
  accent: string, ink: string, soft: string, glow: string,
): string {
  const cell = side / 3;
  const x0 = cx - side / 2;
  const y0 = cy - side / 2;
  let out = `<rect x="${x0.toFixed(2)}" y="${y0.toFixed(2)}" width="${side.toFixed(2)}" height="${side.toFixed(2)}" fill="none" stroke="${accent}" stroke-width="${(sw * 1.6).toFixed(2)}"/>`;
  for (const c of cells) {
    const px = x0 + c.col * cell;
    const py = y0 + c.row * cell;
    const g = grahaForKey(c.graha);
    const isHi = highlighted !== null && highlighted.row === c.row && highlighted.col === c.col;
    out += `<rect x="${(px + sw).toFixed(2)}" y="${(py + sw).toFixed(2)}" width="${(cell - sw * 2).toFixed(2)}" height="${(cell - sw * 2).toFixed(2)}" fill="none" stroke="${isHi ? glow : soft}" stroke-width="${(sw * (isHi ? 1.4 : 0.55)).toFixed(2)}" opacity="${isHi ? 1 : 0.65}"/>`;
    if (g && g.yantra) {
      out += magicSquarePlate(g, px + cell / 2, py + cell / 2, cell * 0.72, sw * 0.8, accent, ink, soft, glow);
    } else {
      out += nadaBindu(px + cell / 2, py + cell / 2, cell * 0.42, sw, accent, glow);
    }
    if (g) {
      out += `<text x="${(px + cell * 0.06).toFixed(2)}" y="${(py + cell * 0.17).toFixed(2)}" fill="${isHi ? glow : soft}" font-size="${(cell * 0.13).toFixed(2)}" text-anchor="start" font-family="${DEV}" style="font-optical-sizing: auto" opacity="0.9">${esc(g.devanagari)}</text>`;
    }
    if (isHi) {
      const tx = px + cell * ((pada - 0.5) / 4);
      out += `<path d="M${tx.toFixed(2)} ${(py + cell * 0.94).toFixed(2)} l${(cell * 0.05).toFixed(2)} ${(-cell * 0.09).toFixed(2)} l${(-cell * 0.05).toFixed(2)} ${(-cell * 0.09).toFixed(2)} Z" fill="${glow}"/>`;
    }
  }
  return out;
}

function sriYantra(
  cx: number, cy: number, side: number, sw: number, accent: string, soft: string, glow: string,
): string {
  const up: [number, number, number][] = [
    [-0.50, 0.32, 0.50],
    [-0.36, 0.18, 0.36],
    [-0.22, 0.06, 0.22],
    [-0.09, -0.02, 0.09],
  ];
  const down: [number, number, number][] = [
    [-0.32, 0.50, 0.50],
    [-0.18, 0.36, 0.36],
    [-0.06, 0.24, 0.22],
    [0.02, 0.14, 0.13],
    [0.09, 0.12, 0.06],
  ];
  let out = "";
  for (const [apex, base, half] of up) {
    out += `<path d="M${cx.toFixed(2)} ${(cy + apex * side).toFixed(2)} L${(cx + half * side).toFixed(2)} ${(cy + base * side).toFixed(2)} L${(cx - half * side).toFixed(2)} ${(cy + base * side).toFixed(2)} Z" fill="none" stroke="${accent}" stroke-width="${(sw * 0.9).toFixed(2)}" opacity="0.92"/>`;
  }
  for (const [base, apex, half] of down) {
    out += `<path d="M${(cx - half * side).toFixed(2)} ${(cy + base * side).toFixed(2)} L${(cx + half * side).toFixed(2)} ${(cy + base * side).toFixed(2)} L${cx.toFixed(2)} ${(cy + apex * side).toFixed(2)} Z" fill="none" stroke="${soft}" stroke-width="${(sw * 0.8).toFixed(2)}" opacity="0.88"/>`;
  }
  out += `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(side * 0.022).toFixed(2)}" fill="${glow}"/>`;
  return out;
}

export function buildYantraWallpaperSvg(o: YantraArtOptions): string {
  const { chart: ch, width: w, height: h } = o;
  const sel = selectYantra(ch, o.focusAreas);
  const y = sel.yantra;
  const accent = y.accent;
  const c = GRAHAS[ch.rulingPlanet].colour;
  const ink = preset.ink(c);
  const soft = preset.inkSoft(c);
  const glow = c.glow;
  const portrait = h >= w;
  const sw = (Math.min(w, h) / 900) * preset.lineWeight;
  const ls = preset.letterSpacing * (w / 1170);
  const fz = (f: number) => (f * w) / 1170;
  const pad = w * (portrait ? 0.055 : 0.035);

  const cx = portrait ? w / 2 : w * 0.30;
  const cy = portrait ? h * 0.36 : h * 0.50;
  const half = portrait ? Math.min(w * 0.42, h * 0.19) : Math.min(h * 0.34, w * 0.15);
  const medR = Math.min(w, h) * (portrait ? 0.075 : 0.078);
  const medY = portrait ? h * 0.105 : cy - half - medR - h * 0.02;

  const stars = (() => {
    let seed = 20260814;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    let out = "";
    for (let i = 0; i < preset.starField; i += 1) {
      const sx = rnd() * w;
      const sy = rnd() * h;
      const sr = rnd() * sw * 1.4 + sw * 0.3;
      out += `<circle cx="${sx.toFixed(0)}" cy="${sy.toFixed(0)}" r="${sr.toFixed(2)}" fill="${glow}" opacity="${(0.1 + rnd() * 0.28).toFixed(2)}"/>`;
    }
    return out;
  })();

  const rings = `<g opacity="0.85">${petals(cx, cy, half * 0.84, half * 0.96, 16, sw * 0.7, soft)}</g>
    <g opacity="0.6">${petals(cx, cy, half * 0.70, half * 0.82, 8, sw * 0.9, accent)}</g>`;

  const plateSide = half * 0.92;
  let geometry = "";
  if (y.id === "sri-yantra") {
    geometry = sriYantra(cx, cy, plateSide, sw, accent, soft, glow);
  } else if (y.id === "navagraha") {
    geometry = navagrahaPlate(y.cells, sel.highlightedCell, sel.pada, cx, cy, plateSide, sw, accent, ink, soft, glow);
  } else {
    const g = grahaForAccent(accent);
    geometry = g && g.yantra
      ? magicSquarePlate(g, cx, cy, plateSide * 0.7, sw, accent, ink, soft, glow)
      : nadaBindu(cx, cy, plateSide * 0.42, sw, accent, glow);
  }

  const medallion = y.deity.icon === "none"
    ? ""
    : `<g transform="translate(${cx.toFixed(1)} ${medY.toFixed(1)})">
    <circle cx="0" cy="0" r="${medR.toFixed(1)}" fill="${c.deep}" fill-opacity="0.45" stroke="${accent}" stroke-width="${(sw * 1.3).toFixed(2)}"/>
    <circle cx="0" cy="0" r="${(medR * 0.86).toFixed(1)}" fill="none" stroke="${soft}" stroke-width="${(sw * 0.5).toFixed(2)}" opacity="0.7"/>
    <g transform="scale(${(medR * 1.25).toFixed(2)})" color="${glow}" stroke="${glow}">${deityIcon(y.deity.icon, (sw * 1.6) / (medR * 1.25))}</g>
    <text x="0" y="${(medR + fz(22)).toFixed(1)}" fill="${soft}" font-size="${fz(18).toFixed(1)}" text-anchor="middle" font-family="${DEV}" style="font-optical-sizing: auto" opacity="0.85">${esc(y.deity.name)}</text>
  </g>`;

  const tx = portrait ? w / 2 : w * 0.56;
  const fw = portrait ? w - pad * 2 : w - w * 0.56 - pad;
  const ruleX0 = portrait ? tx - fw / 2 : tx;
  const anchor = portrait ? "middle" : "start";
  const textTop = portrait ? cy + half + fz(40) : h * 0.26;
  const sanskritY = textTop + fz(30);
  const mantraY = sanskritY + fz(48);
  const titleY = mantraY + fz(34);
  const romanY = titleY + fz(26);
  const ruleBottom = romanY + fz(20);
  const factsY = ruleBottom + fz(32);

  const mantra = y.mantraDevanagari;
  const roman = y.mantraRoman;
  const title = y.title.toUpperCase();
  const facts = `LAGNA ${rashiOf(ch.lagna.signIndex).name} · MOON IN ${ch.moonNakshatra.name} · PADA ${sel.pada}`;

  const text = `<text x="${tx.toFixed(1)}" y="${sanskritY.toFixed(1)}" fill="${accent}" font-size="${fitGlyphs(fz(22), y.sanskritTitle, fw).toFixed(1)}" text-anchor="${anchor}" font-family="${DEV}" style="font-optical-sizing: auto" opacity="0.9">${esc(y.sanskritTitle)}</text>
    <text x="${tx.toFixed(1)}" y="${mantraY.toFixed(1)}" fill="${glow}" font-size="${fitGlyphs(fz(34), mantra, fw).toFixed(1)}" text-anchor="${anchor}" font-family="${DEV}" style="font-optical-sizing: auto">${esc(mantra)}</text>
    <text x="${tx.toFixed(1)}" y="${titleY.toFixed(1)}" fill="${accent}" font-size="${fitGlyphs(fz(20), title, fw, ls * 0.6).toFixed(1)}" text-anchor="${anchor}" font-family="${DISPLAY}" style="font-optical-sizing: auto" letter-spacing="${(ls * 0.6).toFixed(2)}">${esc(title)}</text>
    <text x="${tx.toFixed(1)}" y="${romanY.toFixed(1)}" fill="${soft}" font-size="${fitGlyphs(fz(14), roman, fw, ls * 0.3).toFixed(1)}" text-anchor="${anchor}" font-family="${DISPLAY}" style="font-optical-sizing: auto" letter-spacing="${(ls * 0.3).toFixed(2)}" opacity="0.85">${esc(roman)}</text>
    <line x1="${ruleX0.toFixed(1)}" y1="${textTop.toFixed(1)}" x2="${(ruleX0 + fw).toFixed(1)}" y2="${textTop.toFixed(1)}" stroke="${accent}" stroke-width="${(sw * 0.7).toFixed(2)}" opacity="0.7"/>
    <line x1="${ruleX0.toFixed(1)}" y1="${ruleBottom.toFixed(1)}" x2="${(ruleX0 + fw).toFixed(1)}" y2="${ruleBottom.toFixed(1)}" stroke="${accent}" stroke-width="${(sw * 0.7).toFixed(2)}" opacity="0.7"/>
    <text x="${tx.toFixed(1)}" y="${factsY.toFixed(1)}" fill="${soft}" font-size="${fitGlyphs(fz(14), facts, fw, ls * 0.3).toFixed(1)}" text-anchor="${anchor}" font-family="${DISPLAY}" style="font-optical-sizing: auto" letter-spacing="${(ls * 0.3).toFixed(2)}" opacity="0.8">${esc(facts)}</text>`;

  const outW = o.size ? o.size.width : w;
  const outH = o.size ? o.size.height : h;
  const viewBox = o.size ? (() => {
    const a = outW / outH;
    const vw = a * h >= w ? h * a : w;
    const vh = a * h >= w ? h : w / a;
    const n = (x: number) => String(Number(x.toFixed(3)));
    return `${n((w - vw) / 2)} ${n((h - vh) / 2)} ${n(vw)} ${n(vh)}`;
  })() : `0 0 ${w} ${h}`;

  const motionCss = o.motion ? wallpaperMotionCss(ch) : "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="${viewBox}">
  <defs>
    <style>${o.fontFaceCss ?? ""}${motionCss}</style>
    <linearGradient id="y-bg" gradientTransform="rotate(${preset.bg.angle - 90} 0.5 0.5)">
      <stop offset="0%" stop-color="${preset.bg.from}"/>
      <stop offset="45%" stop-color="${preset.bg.via}"/>
      <stop offset="100%" stop-color="${preset.bg.to}"/>
    </linearGradient>
    <radialGradient id="y-aurora" cx="28%" cy="16%" r="86%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.24"/>
      <stop offset="46%" stop-color="${accent}" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="y-glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${glow}" stop-opacity="0.22"/>
      <stop offset="60%" stop-color="${glow}" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="y-vig" cx="50%" cy="45%" r="78%">
      <stop offset="58%" stop-color="${preset.bg.vignette}" stop-opacity="0"/>
      <stop offset="100%" stop-color="${preset.bg.vignette}" stop-opacity="0.6"/>
    </radialGradient>
    <filter id="y-grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#y-bg)"/>
  <rect width="${w}" height="${h}" fill="url(#y-aurora)"/>
  <rect width="${w}" height="${h}" fill="url(#y-glow)"${o.motion ? ` class="nc-motion-pulse"` : ""}/>
  ${o.motion ? `<g class="nc-motion-drift">${stars}</g>` : stars}
  ${preset.texture === "grain" ? `<rect width="${w}" height="${h}" filter="url(#y-grain)" opacity="0.2"/>` : ""}
  ${bhupura(cx, cy, half, sw, soft)}
  ${o.motion ? `<g class="nc-motion-spin">${rings}</g>` : rings}
  ${geometry}
  ${medallion}
  ${text}
  <rect width="${w}" height="${h}" fill="url(#y-vig)"/>
</svg>`;
  return svg;
}
