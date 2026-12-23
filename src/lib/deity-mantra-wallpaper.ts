import type { DeityProfile, DeityRecommendation } from "~/lib/deity-mantra-engine";

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function renderEmblemSvg(deity: DeityProfile, cx: number, cy: number, scale: number): string {
  const { haloCore, goldLight, goldMid, accent } = deity.palette;
  switch (deity.emblem) {
    case "conch":
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          <path d="M0,-125 C46,-102 68,-44 56,24 C45,82 14,116 -10,124 C-32,112 -52,82 -56,36 C-62,-28 -36,-98 0,-125 Z" fill="url(#emblemGold)" stroke="${haloCore}" stroke-width="4"/>
          <path d="M-24,-10 C-6,-38 22,-42 36,-18 C48,4 38,38 14,48 C-10,58 -26,38 -20,16 C-16,2 -2,-2 6,10" fill="none" stroke="${goldMid}" stroke-width="5" stroke-linecap="round"/>
          <circle cx="0" cy="-148" r="14" fill="${haloCore}" opacity="0.9"/>
        </g>`;
    case "sunwheel":
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          ${Array.from({ length: 16 }, (_, i) => {
            const angle = i * 22.5;
            return `<path d="M0,-152 L11,-112 L-11,-112 Z" fill="url(#emblemGold)" transform="rotate(${angle})"/>`;
          }).join("")}
          <circle r="102" fill="url(#emblemGold)" stroke="${haloCore}" stroke-width="4"/>
          <circle r="76" fill="${deity.palette.skyTop}" opacity="0.35"/>
          <circle r="34" fill="${haloCore}"/>
        </g>`;
    case "crescent":
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          <path d="M22,-120 A120,120 0 1,0 112,62 A92,92 0 1,1 22,-120 Z" fill="url(#emblemGold)" stroke="${haloCore}" stroke-width="3"/>
          <circle cx="62" cy="-58" r="14" fill="${haloCore}"/>
          <circle cx="28" cy="-18" r="7" fill="${accent}"/>
        </g>`;
    case "trident":
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          <line x1="0" y1="-155" x2="0" y2="145" stroke="url(#emblemGold)" stroke-width="14" stroke-linecap="round"/>
          <path d="M-76,-122 C-82,-52 -42,-16 0,-16 C42,-16 82,-52 76,-122 C66,-76 34,-46 0,-46 C-34,-46 -66,-76 -76,-122 Z" fill="url(#emblemGold)" stroke="${haloCore}" stroke-width="3"/>
          <circle cx="0" cy="-28" r="16" fill="${haloCore}"/>
          <path d="M-28,36 C-12,24 12,24 28,36 C28,58 12,66 0,66 C-12,66 -28,58 -28,36 Z" fill="${deity.palette.accent}" opacity="0.85"/>
        </g>`;
    case "lotus_lakshmi":
    case "lotus_ganesha":
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          ${[-58, -32, 0, 32, 58]
            .map(
              (deg) =>
                `<path d="M0,-138 C32,-88 32,-18 0,32 C-32,-18 -32,-88 0,-138 Z" fill="url(#emblemGold)" opacity="0.92" stroke="${haloCore}" stroke-width="2.5" transform="rotate(${deg} 0 42)"/>`,
            )
            .join("")}
          <ellipse cx="0" cy="48" rx="92" ry="28" fill="${accent}" opacity="0.5"/>
          <circle cx="0" cy="-16" r="24" fill="${haloCore}"/>
          <circle cx="0" cy="-16" r="12" fill="${goldMid}"/>
        </g>`;
    case "chakra":
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          <circle r="118" fill="none" stroke="url(#emblemGold)" stroke-width="18"/>
          ${Array.from({ length: 12 }, (_, i) => {
            const angle = i * 30;
            return `<path d="M0,-148 L12,-112 L-12,-112 Z" fill="${goldLight}" transform="rotate(${angle})"/>`;
          }).join("")}
          ${Array.from({ length: 8 }, (_, i) => {
            const angle = i * 45;
            return `<line x1="0" y1="0" x2="0" y2="-110" stroke="url(#emblemGold)" stroke-width="8" transform="rotate(${angle})"/>`;
          }).join("")}
          <circle r="30" fill="${haloCore}"/>
        </g>`;
    default:
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          <polygon points="0,-135 116,78 -116,78" fill="none" stroke="url(#emblemGold)" stroke-width="10"/>
          <polygon points="0,135 116,-78 -116,-78" fill="none" stroke="${haloCore}" stroke-width="8"/>
          <circle r="44" fill="url(#emblemGold)" opacity="0.95"/>
          <circle r="20" fill="${deity.palette.plaqueBg}"/>
        </g>`;
  }
}

export interface DeityWallpaperOptions {
  width?: number;
  height?: number;
  rec: DeityRecommendation;
  devoteeName?: string;
  regionalLabel?: string;
  watermarked?: boolean;
  /** Optional base64 data URI of painted artwork plate so SVG PNG export works self-contained. */
  artDataUri?: string;
}

export function buildDeityMantraWallpaperSvg(opts: DeityWallpaperOptions): string {
  const W = opts.width ?? 1080;
  const H = opts.height ?? 1440;
  const { rec } = opts;
  const { deity } = rec;
  const p = deity.palette;
  const cx = W / 2;

  const outerPad = Math.round(W * 0.048);
  const frameThick = Math.round(W * 0.056);
  const innerX = outerPad + frameThick;
  const innerY = outerPad + frameThick;
  const innerW = W - (outerPad + frameThick) * 2;
  const innerH = H - (outerPad + frameThick) * 2;

  const archPeakY = innerY + Math.round(innerH * 0.04);
  const archSpringY = innerY + Math.round(innerH * 0.24);
  const plaqueW = Math.round(innerW * 0.9);
  const plaqueH = Math.round(innerH * 0.2);
  const plaqueX = cx - plaqueW / 2;
  const plaqueY = innerY + innerH - plaqueH - Math.round(innerH * 0.04);

  const haloY = innerY + Math.round(innerH * 0.36);
  const haloR = Math.round(innerW * 0.31);
  const emblemScale = (innerW / 900) * 0.92;

  const safeMantraDevanagari = esc(deity.mantraDevanagari);
  const safeMantraLabel = esc(deity.mantraLabelDevanagari);
  const safeMantraRoman = esc(deity.mantraRoman);
  const safeDevotee = opts.devoteeName?.trim() ? esc(opts.devoteeName.trim()) : "";
  const safeMeta = esc(
    [
      rec.chartSnapshot.lagnaName + " Lagna",
      rec.chartSnapshot.moonNakshatra,
      rec.chartSnapshot.activeMahadasha + " Daśā",
      opts.regionalLabel || "",
    ]
      .filter(Boolean)
      .join(" · "),
  );

  const mantraFontSize =
    deity.mantraDevanagari.length > 26
      ? Math.round(W * 0.044)
      : deity.mantraDevanagari.length > 18
        ? Math.round(W * 0.056)
        : Math.round(W * 0.068);

  const labelFontSize = Math.round(W * 0.03);
  const romanFontSize = Math.round(W * 0.025);
  const metaFontSize = Math.round(W * 0.02);

  const rayCount = 36;
  const rays = Array.from({ length: rayCount }, (_, i) => {
    const a1 = (i * 360) / rayCount;
    const a2 = a1 + 4.5;
    const rad1 = (a1 * Math.PI) / 180;
    const rad2 = (a2 * Math.PI) / 180;
    const len = innerW * 0.9;
    return `<polygon points="${cx},${haloY} ${cx + Math.cos(rad1) * len},${haloY + Math.sin(rad1) * len} ${cx + Math.cos(rad2) * len},${haloY + Math.sin(rad2) * len}" fill="${p.haloCore}" opacity="0.1"/>`;
  }).join("");

  const waves = Array.from({ length: 5 }, (_, idx) => {
    const y = innerY + innerH * (0.64 + idx * 0.07);
    const amp = 18 + idx * 4;
    const opacity = (0.28 + idx * 0.1).toFixed(2);
    return `<path d="M${innerX},${y} Q${innerX + innerW * 0.25},${y - amp} ${cx},${y} T${innerX + innerW},${y} L${innerX + innerW},${innerY + innerH} L${innerX},${innerY + innerH} Z" fill="${p.waterOrBase}" opacity="${opacity}"/>`;
  }).join("");

  const artHref = opts.artDataUri || deity.artImagePath || "";
  const bleedPad = deity.id === "vishnu" ? Math.round(innerW * 0.065) : 0;
  const artLayer = artHref
    ? `<image href="${esc(artHref)}" x="${innerX - bleedPad}" y="${innerY - bleedPad}" width="${innerW + bleedPad * 2}" height="${innerH + bleedPad * 2}" preserveAspectRatio="xMidYMid slice"/>
       <rect x="${innerX}" y="${plaqueY - innerH * 0.18}" width="${innerW}" height="${innerH * 0.48}" fill="url(#bottomFade)"/>`
    : `${rays}
       <circle cx="${cx}" cy="${haloY}" r="${haloR * 1.38}" fill="url(#haloGlow)"/>
       <circle cx="${cx}" cy="${haloY}" r="${haloR}" fill="none" stroke="${p.haloCore}" stroke-width="2.5" opacity="0.65"/>
       <circle cx="${cx}" cy="${haloY}" r="${haloR * 0.88}" fill="none" stroke="${p.goldLight}" stroke-width="4" stroke-dasharray="10 8" opacity="0.72"/>
       ${waves}
       ${renderEmblemSvg(deity, cx, haloY, emblemScale)}
       <text x="${cx}" y="${haloY + haloR * 1.18}" text-anchor="middle" font-family="'Noto Sans Devanagari', Georgia, serif" font-size="${Math.round(W * 0.044)}" font-weight="600" fill="${p.haloCore}" opacity="0.96">${esc(deity.titleDevanagari)}</text>`;

  const cornerDots = [
    [outerPad + frameThick * 0.5, outerPad + frameThick * 0.5],
    [W - outerPad - frameThick * 0.5, outerPad + frameThick * 0.5],
    [outerPad + frameThick * 0.5, H - outerPad - frameThick * 0.5],
    [W - outerPad - frameThick * 0.5, H - outerPad - frameThick * 0.5],
  ]
    .map(
      ([x, y]) =>
        `<circle cx="${x}" cy="${y}" r="${Math.round(frameThick * 0.28)}" fill="${p.goldLight}" stroke="${p.goldDark}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${Math.round(frameThick * 0.12)}" fill="${p.gem}"/>`,
    )
    .join("");

  const watermarkLayer = opts.watermarked
    ? `<defs>
         <pattern id="ncDeityWm" width="${Math.round(W * 0.34)}" height="${Math.round(H * 0.14)}" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
           <text x="${Math.round(W * 0.17)}" y="${Math.round(H * 0.048)}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${Math.round(W * 0.025)}" font-weight="700" letter-spacing="3.5" fill="#fff7e6">NAKSHATRA CANVAS</text>
           <text x="${Math.round(W * 0.17)}" y="${Math.round(H * 0.072)}" text-anchor="middle" font-family="monospace" font-size="${Math.round(W * 0.017)}" font-weight="600" letter-spacing="3.5" fill="#f6db85">PREVIEW · UNLOCK HD ₹199</text>
           <text x="0" y="${Math.round(H * 0.118)}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${Math.round(W * 0.024)}" font-weight="700" letter-spacing="3.2" fill="#fff7e6">NAKSHATRA CANVAS</text>
           <text x="${Math.round(W * 0.34)}" y="${Math.round(H * 0.118)}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${Math.round(W * 0.024)}" font-weight="700" letter-spacing="3.2" fill="#fff7e6">NAKSHATRA CANVAS</text>
         </pattern>
       </defs>
       <rect x="${innerX}" y="${innerY}" width="${innerW}" height="${innerH}" fill="url(#ncDeityWm)" opacity="0.26"/>
       <g opacity="0.34" transform="rotate(-24 ${cx} ${H * 0.45})">
         <text x="${cx}" y="${H * 0.39}" text-anchor="middle" font-family="Georgia, serif" font-size="${Math.round(W * 0.056)}" font-weight="700" letter-spacing="7" fill="#ffffff">NAKSHATRA CANVAS</text>
         <text x="${cx}" y="${H * 0.455}" text-anchor="middle" font-family="Georgia, serif" font-size="${Math.round(W * 0.036)}" font-weight="600" letter-spacing="4" fill="#f6db85">PREVIEW · UNLOCK HD ₹199</text>
       </g>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
  <defs>
    <linearGradient id="frameGoldOuter" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${p.goldLight}"/>
      <stop offset="28%" stop-color="${p.goldMid}"/>
      <stop offset="55%" stop-color="${p.goldLight}"/>
      <stop offset="82%" stop-color="${p.goldDark}"/>
      <stop offset="100%" stop-color="${p.goldMid}"/>
    </linearGradient>
    <linearGradient id="frameGoldInner" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${p.goldDark}"/>
      <stop offset="50%" stop-color="${p.goldLight}"/>
      <stop offset="100%" stop-color="${p.goldDark}"/>
    </linearGradient>
    <linearGradient id="skyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${p.skyTop}"/>
      <stop offset="50%" stop-color="${p.skyMid}"/>
      <stop offset="100%" stop-color="${p.skyBottom}"/>
    </linearGradient>
    <radialGradient id="haloGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${p.haloCore}" stop-opacity="0.95"/>
      <stop offset="45%" stop-color="${p.haloOuter}" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="${p.skyMid}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="emblemGold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${p.haloCore}"/>
      <stop offset="50%" stop-color="${p.goldLight}"/>
      <stop offset="100%" stop-color="${p.goldMid}"/>
    </linearGradient>
    <linearGradient id="bottomFade" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${p.plaqueBg}" stop-opacity="0"/>
      <stop offset="55%" stop-color="${p.plaqueBg}" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="${p.plaqueBg}" stop-opacity="0.96"/>
    </linearGradient>
    <clipPath id="innerClip">
      <rect x="${innerX}" y="${innerY}" width="${innerW}" height="${innerH}" rx="12"/>
    </clipPath>
    <filter id="dropShadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#000000" flood-opacity="0.6"/>
    </filter>
  </defs>

  <!-- Rich obsidian mat behind gilded frame -->
  <rect width="${W}" height="${H}" fill="#0a0a0f"/>

  <!-- Outer carved gilded temple frame -->
  <rect x="${outerPad}" y="${outerPad}" width="${W - outerPad * 2}" height="${H - outerPad * 2}" rx="18" fill="url(#frameGoldOuter)" filter="url(#dropShadow)"/>
  <rect x="${outerPad + Math.round(frameThick * 0.28)}" y="${outerPad + Math.round(frameThick * 0.28)}" width="${W - (outerPad + Math.round(frameThick * 0.28)) * 2}" height="${H - (outerPad + Math.round(frameThick * 0.28)) * 2}" rx="12" fill="none" stroke="${p.goldDark}" stroke-width="5" opacity="0.65"/>
  <rect x="${innerX - 10}" y="${innerY - 10}" width="${innerW + 20}" height="${innerH + 20}" rx="14" fill="url(#frameGoldInner)"/>
  ${cornerDots}

  <!-- Sanctuary Artwork Canvas -->
  <g clip-path="url(#innerClip)">
    <rect x="${innerX}" y="${innerY}" width="${innerW}" height="${innerH}" fill="url(#skyGrad)"/>
    ${artLayer}

    <!-- Inner Carved Golden Torana Arch -->
    <path d="M${innerX + 18},${innerY + innerH - 18} L${innerX + 18},${archSpringY} Q${innerX + 18},${archPeakY} ${cx},${archPeakY} Q${innerX + innerW - 18},${archPeakY} ${innerX + innerW - 18},${archSpringY} L${innerX + innerW - 18},${innerY + innerH - 18}" fill="none" stroke="url(#frameGoldOuter)" stroke-width="11"/>
    <path d="M${innerX + 34},${innerY + innerH - 34} L${innerX + 34},${archSpringY + 8} Q${innerX + 34},${archPeakY + 18} ${cx},${archPeakY + 18} Q${innerX + innerW - 34},${archPeakY + 18} ${innerX + innerW - 34},${archSpringY + 8} L${innerX + innerW - 34},${innerY + innerH - 34}" fill="none" stroke="${p.goldLight}" stroke-width="2.5" opacity="0.85"/>

    <!-- Top Crown Gem -->
    <ellipse cx="${cx}" cy="${archPeakY + 8}" rx="${Math.round(W * 0.055)}" ry="${Math.round(W * 0.028)}" fill="url(#frameGoldOuter)" stroke="${p.goldDark}" stroke-width="2.5"/>
    <circle cx="${cx}" cy="${archPeakY + 8}" r="${Math.round(W * 0.018)}" fill="${p.gem}" stroke="${p.haloCore}" stroke-width="2"/>

    <!-- Ornate Navy/Gold Bīja Mantra Plaque -->
    <rect x="${plaqueX}" y="${plaqueY}" width="${plaqueW}" height="${plaqueH}" rx="28" fill="${p.plaqueBg}" fill-opacity="0.94" stroke="url(#frameGoldOuter)" stroke-width="7" filter="url(#dropShadow)"/>
    <rect x="${plaqueX + 12}" y="${plaqueY + 12}" width="${plaqueW - 24}" height="${plaqueH - 24}" rx="20" fill="none" stroke="${p.goldLight}" stroke-width="1.8" opacity="0.72"/>

    <!-- Top Label Divider -->
    <text x="${cx}" y="${plaqueY + Math.round(plaqueH * 0.24)}" text-anchor="middle" font-family="'Noto Sans Devanagari', Georgia, serif" font-size="${labelFontSize}" font-weight="600" fill="${p.goldLight}" letter-spacing="1">${safeMantraLabel}</text>
    <line x1="${plaqueX + plaqueW * 0.14}" y1="${plaqueY + plaqueH * 0.21}" x2="${plaqueX + plaqueW * 0.28}" y2="${plaqueY + plaqueH * 0.21}" stroke="${p.goldMid}" stroke-width="2"/>
    <line x1="${plaqueX + plaqueW * 0.72}" y1="${plaqueY + plaqueH * 0.21}" x2="${plaqueX + plaqueW * 0.86}" y2="${plaqueY + plaqueH * 0.21}" stroke="${p.goldMid}" stroke-width="2"/>

    <!-- Primary Devanagari Bīja Mantra -->
    <text x="${cx}" y="${plaqueY + Math.round(plaqueH * 0.57)}" text-anchor="middle" font-family="'Noto Sans Devanagari', Georgia, serif" font-size="${mantraFontSize}" font-weight="700" fill="${p.haloCore}">${safeMantraDevanagari}</text>

    <!-- Roman Transliteration -->
    <text x="${cx}" y="${plaqueY + Math.round(plaqueH * 0.77)}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${romanFontSize}" font-weight="600" letter-spacing="2.2" fill="${p.goldLight}">${safeMantraRoman}</text>

    <!-- Subtle Chart Provenance Line -->
    <text x="${cx}" y="${plaqueY + Math.round(plaqueH * 0.91)}" text-anchor="middle" font-family="Georgia, serif" font-size="${metaFontSize}" fill="#d6d8e0" opacity="0.78">${safeDevotee ? `${safeDevotee} · ` : ""}${safeMeta}</text>

    ${watermarkLayer}
  </g>
</svg>`;
}
