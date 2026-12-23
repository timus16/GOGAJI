import type { FaceReading } from "~/lib/face-analysis";
import type { PalmReading } from "~/lib/palm-analysis";
import type { AstroCorrelation, HandSide } from "~/lib/samudrika-astro";
import type { PlanetKey } from "~/content/vedic-mapping";

export type SamudrikaKind = "face" | "palm";
export type VoiceLang = "en" | "hinglish" | "hi";

export interface VedicAttributes {
  luckyGemstone: string;
  luckyColor: string;
  luckyColorHex: string;
  luckyMetal: string;
  luckyDirection: string;
  luckyNumber: number;
  auspiciousDay: string;
}

export interface UpayaStep {
  day: number;
  title: string;
  action: string;
}

const PLANET_ATTRIBUTES: Record<PlanetKey, VedicAttributes> = {
  sun: { luckyGemstone: "Ruby (Māṇikya)", luckyColor: "Saffron Gold", luckyColorHex: "#e09f3e", luckyMetal: "Gold / Copper", luckyDirection: "East", luckyNumber: 1, auspiciousDay: "Sunday" },
  moon: { luckyGemstone: "Pearl (Motī)", luckyColor: "Moonlight Silver", luckyColorHex: "#cbd5e1", luckyMetal: "Silver", luckyDirection: "North-West", luckyNumber: 2, auspiciousDay: "Monday" },
  mars: { luckyGemstone: "Red Coral (Mūṅgā)", luckyColor: "Vermilion Red", luckyColorHex: "#dc5a4c", luckyMetal: "Copper", luckyDirection: "South", luckyNumber: 9, auspiciousDay: "Tuesday" },
  mercury: { luckyGemstone: "Emerald (Pannā)", luckyColor: "Forest Emerald", luckyColorHex: "#3aa17e", luckyMetal: "Bronze", luckyDirection: "North", luckyNumber: 5, auspiciousDay: "Wednesday" },
  jupiter: { luckyGemstone: "Yellow Sapphire (Pukhrāj)", luckyColor: "Turmeric Yellow", luckyColorHex: "#e8c06a", luckyMetal: "Gold", luckyDirection: "North-East", luckyNumber: 3, auspiciousDay: "Thursday" },
  venus: { luckyGemstone: "Diamond / White Opal", luckyColor: "Ivory & Rose", luckyColorHex: "#e8b4bc", luckyMetal: "Silver / Platinum", luckyDirection: "South-East", luckyNumber: 6, auspiciousDay: "Friday" },
  saturn: { luckyGemstone: "Blue Sapphire / Amethyst", luckyColor: "Deep Indigo", luckyColorHex: "#5c6bc0", luckyMetal: "Iron / Panchdhātu", luckyDirection: "West", luckyNumber: 8, auspiciousDay: "Saturday" },
  rahu: { luckyGemstone: "Hessonite (Gomed)", luckyColor: "Smoky Slate", luckyColorHex: "#8d99ae", luckyMetal: "Lead / Silver", luckyDirection: "South-West", luckyNumber: 4, auspiciousDay: "Saturday" },
  ketu: { luckyGemstone: "Cat's Eye (Lahasuniā)", luckyColor: "Earthy Ochre", luckyColorHex: "#b08968", luckyMetal: "Panchdhātu", luckyDirection: "North-East", luckyNumber: 7, auspiciousDay: "Tuesday" },
};

export function getVedicAttributes(planet: PlanetKey): VedicAttributes {
  return PLANET_ATTRIBUTES[planet] ?? PLANET_ATTRIBUTES.jupiter;
}

export function buildSevenDayUpaya(astro: AstroCorrelation): UpayaStep[] {
  const attrs = getVedicAttributes(astro.dominantPlanet);
  return [
    { day: 1, title: `Saṅkalpa (${astro.remedy.day} Prep)`, action: `Light a small diya facing ${attrs.luckyDirection} and chant ${astro.remedy.mantraRoman} 11 times with calm breath.` },
    { day: 2, title: "Prāṇa & Color Alignment", action: `Wear or carry a touch of ${attrs.luckyColor} to resonate with ${astro.planetName} (${astro.planetDevanagari}).` },
    { day: 3, title: "Service (Dāna)", action: `Offer water, grain, or kindness to someone in need in honor of ${astro.remedy.deity}.` },
    { day: 4, title: "Mantra Deepening", action: `Complete 27 repetitions of "${astro.remedy.mantraDevanagari}" during sunrise or twilight.` },
    { day: 5, title: "Journaling Reflection", action: `Note one pattern around ${astro.remedy.focus.toLowerCase()} and choose one steady adjustment.` },
    { day: 6, title: "Silence & Gratitude", action: `Pause 10 minutes before sleep without screens; listen to your spoken astrologer reading once.` },
    { day: 7, title: `Full ${astro.remedy.day} Closure`, action: `Repeat the 11-count japa, express gratitude to ${astro.remedy.deity}, and set your next week's intention.` },
  ];
}

export interface SamudrikaScriptInput {
  kind: SamudrikaKind;
  lang: VoiceLang;
  face?: FaceReading | null;
  palm?: PalmReading | null;
  astro: AstroCorrelation;
  handSide?: HandSide;
  personName?: string;
}

export function buildAstrologerScript(input: SamudrikaScriptInput): string {
  const attrs = getVedicAttributes(input.astro.dominantPlanet);
  const name = input.personName?.trim() || "Friend";
  const subject =
    input.kind === "face" && input.face
      ? `${input.face.dominant.sign.charAt(0).toUpperCase() + input.face.dominant.sign.slice(1)} (${input.face.dominant.zone})`
      : input.palm
        ? `${input.palm.handTypeLabel}`
        : "Classical Samudrika";

  const coreTraits =
    input.kind === "face" && input.face
      ? input.face.dominant.traits.slice(0, 3).join(", ")
      : input.palm
        ? input.palm.handTypeTraits.slice(0, 3).join(", ")
        : "balanced presence";

  if (input.lang === "hi") {
    return [
      `नमस्ते ${name}। नक्षत्र कैनवास की आपकी सामुद्रिक शास्त्र रिपोर्ट में आपका स्वागत है।`,
      input.kind === "face"
        ? `आपके मुख सामुद्रिक विश्लेषण का मुख्य योग ${subject} है। प्रमुख गुण: ${coreTraits}।`
        : `आपके हस्त सामुद्रिक विश्लेषण (${input.handSide === "left" ? "बायां हाथ - प्रारब्ध" : "दायां हाथ - कर्म"}) में ${subject} प्रमुख है। विशेषताएं: ${coreTraits}।`,
      `आपका प्रमुख ग्रह ${input.astro.planetDevanagari} (${input.astro.planetName}) है और जन्म कुंडली के साथ समन्वय स्कोर 100 में से ${input.astro.harmonyScore} है — ${input.astro.alignmentLabel}।`,
      input.astro.chartNotes.join(" "),
      `शुभ रंग ${attrs.luckyColor}, शुभ दिशा ${attrs.luckyDirection}, शुभ अंक ${attrs.luckyNumber}, और शुभ दिन ${attrs.auspiciousDay} है।`,
      `दैनिक उपाय: ${input.astro.remedy.deity} की उपासना करें और ${input.astro.remedy.mantraDevanagari} का 11 बार शांत मन से जप करें। शुभमस्तु।`,
    ].join(" ");
  }

  if (input.lang === "hinglish") {
    return [
      `Namaste ${name}! Nakshatra Canvas ki aapki Samudrika Shastra voice reading mein swagat hai.`,
      input.kind === "face"
        ? `Aapke Mukha Samudrika scan ka primary archetype hai ${subject}. Key traits hain: ${coreTraits}.`
        : `Aapke Hasta Samudrika (${input.handSide === "left" ? "Left hand - Prarabdha" : "Right hand - Karma"}) reading mein ${subject} sabse prominent hai. Key traits: ${coreTraits}.`,
      `Aapke chart ke saath dominant graha ${input.astro.planetName} ka Planetary Harmony Score hai ${input.astro.harmonyScore} out of 100 — yaani ${input.astro.alignmentLabel}.`,
      input.astro.chartNotes.join(" "),
      `Aapka lucky gemstone hai ${attrs.luckyGemstone}, lucky color ${attrs.luckyColor}, lucky direction ${attrs.luckyDirection}, aur auspicious day hai ${attrs.auspiciousDay}.`,
      `Classical Upaya: ${input.astro.remedy.day} ko ${input.astro.remedy.deity} ko yaad karke "${input.astro.remedy.mantraRoman}" 11 baar chant karein. Focus area: ${input.astro.remedy.focus}.`,
    ].join(" ");
  }

  return [
    `Namaste ${name}. Welcome to your personalized Nakshatra Canvas Samudrika Shastra voice reading.`,
    input.kind === "face"
      ? `Your Mukha Samudrika reading aligns primarily with ${subject}. Notable qualities include ${coreTraits}.`
      : `Your Hasta Samudrika reading of the ${input.handSide === "left" ? "left hand, reflecting Prarabdha," : "right hand, reflecting Karma,"} reveals a ${subject}. Key traits include ${coreTraits}.`,
    `Cross-checked against your Vedic planetary blueprint, your dominant graha is ${input.astro.planetName}, with a Planetary Harmony Score of ${input.astro.harmonyScore} out of 100, indicating ${input.astro.alignmentLabel}.`,
    input.astro.chartNotes.join(" "),
    `Your auspicious attributes are ${attrs.luckyGemstone}, color ${attrs.luckyColor}, metal ${attrs.luckyMetal}, direction ${attrs.luckyDirection}, and lucky number ${attrs.luckyNumber}.`,
    `For your daily Upaya, honor ${input.astro.remedy.deity} on ${input.astro.remedy.day} and softly chant ${input.astro.remedy.mantraRoman} eleven times to cultivate ${input.astro.remedy.focus.toLowerCase()}.`,
  ].join(" ");
}

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildSamudrikaReportHtml(params: {
  kind: SamudrikaKind;
  face?: FaceReading | null;
  palm?: PalmReading | null;
  astro: AstroCorrelation;
  handSide?: HandSide;
  personName?: string;
  scriptText: string;
  generatedAtIso?: string;
}): string {
  const { kind, face, palm, astro, handSide, scriptText } = params;
  const attrs = getVedicAttributes(astro.dominantPlanet);
  const steps = buildSevenDayUpaya(astro);
  const title = kind === "face" ? "Mukha Sāmudrika (Face Reading) Dossier" : "Hasta Sāmudrika (Palm Reading) Dossier";
  const subtitle =
    kind === "face" && face
      ? `${face.dominant.sign.charAt(0).toUpperCase() + face.dominant.sign.slice(1)} — ${face.dominant.zone}`
      : palm
        ? `${palm.handTypeLabel} · ${handSide === "left" ? "Left (Prārabdha)" : "Right (Karma)"}`
        : "Classical Reading";
  const issuedDate = (params.generatedAtIso ?? new Date().toISOString()).slice(0, 10);
  const circ = 2 * Math.PI * 44;
  const dash = ((Math.max(0, Math.min(100, astro.harmonyScore)) / 100) * circ).toFixed(1);

  const featureRows =
    kind === "face" && face
      ? face.features
          .map(
            (f) => `<tr><td>${esc(f.label)}</td><td>${esc(f.reading)}</td><td>${f.value.toFixed(2)}</td><td>${esc(f.description ?? "")}</td></tr>`,
          )
          .join("")
      : palm
        ? [
            ...palm.lines.map(
              (l) => `<tr><td>${esc(l.key.toUpperCase())} Rekhā</td><td>${esc(l.short)}</td><td>${Math.round(l.clarity * 100)}%</td><td>${esc(l.meaning)}</td></tr>`,
            ),
            ...palm.mounts.map(
              (m) => `<tr><td>${esc(m.label)} Parvata</td><td>Mount</td><td>${Math.round(m.prominence * 100)}%</td><td>${esc(m.meaning)}</td></tr>`,
            ),
          ].join("")
        : "";

  const upayaHtml = steps
    .map(
      (s) => `<div class="step"><div class="day">Day ${s.day}</div><div><strong>${esc(s.title)}</strong><p>${esc(s.action)}</p></div></div>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(title)} — Nakshatra Canvas</title>
<style>
  @page { size: A4; margin: 16mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Georgia, 'Noto Sans Devanagari', serif; color: #1f1912; background: #fbf8f1; line-height: 1.55; }
  .sheet { max-width: 820px; margin: 0 auto; padding: 32px; background: #fffdf8; border: 1px solid #dfd2b5; }
  .no-print { display: flex; gap: 10px; justify-content: flex-end; margin-bottom: 18px; }
  .btn { background: #1c1610; color: #f4d88c; border: 1px solid #b98a3c; padding: 9px 16px; border-radius: 8px; cursor: pointer; font-family: system-ui, sans-serif; font-size: 13px; font-weight: 600; }
  header { border-bottom: 2px solid #b98a3c; padding-bottom: 16px; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
  .brand { font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; color: #8c6320; font-family: system-ui, sans-serif; font-weight: 700; }
  h1 { margin: 6px 0 4px; font-size: 26px; color: #1c1610; }
  .sub { margin: 0; color: #5f4f38; font-size: 14px; }
  .meta { font-family: system-ui, sans-serif; font-size: 11px; color: #6e5c44; text-align: right; }
  .hero { display: grid; grid-template-columns: 120px 1fr; gap: 20px; align-items: center; background: #f8f1e0; border: 1px solid #e4d4ad; border-radius: 14px; padding: 18px; margin-bottom: 22px; }
  .score-ring { width: 108px; height: 108px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 22px; }
  .card { border: 1px solid #e6dac1; border-radius: 10px; padding: 11px 12px; background: #fffbf2; }
  .card label { display: block; font-family: system-ui, sans-serif; font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: #8c6320; }
  .card span { font-size: 13px; font-weight: 600; color: #1c1610; }
  h2 { font-size: 16px; margin: 22px 0 10px; border-left: 3px solid #b98a3c; padding-left: 10px; color: #1c1610; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 18px; font-family: system-ui, sans-serif; }
  th, td { text-align: left; border-bottom: 1px solid #ece1c9; padding: 8px 6px; vertical-align: top; }
  th { font-size: 10px; text-transform: uppercase; letter-spacing: 0.12em; color: #7a5c28; }
  .mantra { text-align: center; background: #1c1610; color: #f6e6c8; border-radius: 14px; padding: 20px; margin: 20px 0; border: 1px solid #b98a3c; }
  .mantra .dev { font-size: 22px; color: #f3d27a; margin: 6px 0; }
  .step { display: grid; grid-template-columns: 64px 1fr; gap: 12px; padding: 10px 0; border-bottom: 1px dashed #e2d5bc; font-family: system-ui, sans-serif; font-size: 12.5px; }
  .step .day { font-weight: 700; color: #8c6320; text-transform: uppercase; font-size: 11px; padding-top: 2px; }
  .step p { margin: 2px 0 0; color: #4a3f30; }
  .script { font-size: 13px; color: #3d3326; background: #faf5e8; border: 1px solid #e7dac0; border-radius: 10px; padding: 14px; }
  footer { margin-top: 26px; padding-top: 12px; border-top: 1px solid #e4d4ad; font-family: system-ui, sans-serif; font-size: 10.5px; color: #7a6b55; text-align: center; }
  @media print { body { background: #fff; } .sheet { border: none; padding: 0; } .no-print { display: none; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="no-print">
      <button class="btn" onclick="window.print()">Print / Save as PDF</button>
    </div>
    <header>
      <div>
        <div class="brand">Nakshatra Canvas · Classical Vedic Studio</div>
        <h1>${esc(title)}</h1>
        <p class="sub">${esc(subtitle)}</p>
      </div>
      <div class="meta">
        ${params.personName?.trim() ? `<div><strong>${esc(params.personName.trim())}</strong></div>` : ""}
        <div>Issued: ${esc(issuedDate)}</div>
        <div>Edition: ₹99 Full Dossier</div>
      </div>
    </header>

    <section class="hero">
      <svg class="score-ring" viewBox="0 0 110 110" aria-label="Harmony Score ${astro.harmonyScore}">
        <circle cx="55" cy="55" r="44" fill="none" stroke="#e3d2ae" stroke-width="10" />
        <circle cx="55" cy="55" r="44" fill="none" stroke="#b98a3c" stroke-width="10" stroke-linecap="round"
          stroke-dasharray="${dash} ${circ.toFixed(1)}" transform="rotate(-90 55 55)" />
        <text x="55" y="54" text-anchor="middle" font-size="22" font-weight="700" fill="#1c1610">${astro.harmonyScore}</text>
        <text x="55" y="70" text-anchor="middle" font-size="9" fill="#7a5c28" font-family="system-ui">/ 100</text>
      </svg>
      <div>
        <div class="brand">Planetary Harmony · ${esc(astro.planetName)} (${esc(astro.planetDevanagari)})</div>
        <h2 style="border:none;padding:0;margin:4px 0 8px;">${esc(astro.alignmentLabel)}</h2>
        ${astro.chartNotes.map((n) => `<div style="font-size:12.5px;font-family:system-ui;margin-bottom:4px;">• ${esc(n)}</div>`).join("")}
      </div>
    </section>

    <section class="grid">
      <div class="card"><label>Lucky Gemstone</label><span>${esc(attrs.luckyGemstone)}</span></div>
      <div class="card"><label>Auspicious Color</label><span>${esc(attrs.luckyColor)}</span></div>
      <div class="card"><label>Metal</label><span>${esc(attrs.luckyMetal)}</span></div>
      <div class="card"><label>Direction</label><span>${esc(attrs.luckyDirection)}</span></div>
      <div class="card"><label>Lucky Number</label><span>${attrs.luckyNumber}</span></div>
      <div class="card"><label>Upāya Day</label><span>${esc(attrs.auspiciousDay)}</span></div>
    </section>

    <section class="mantra">
      <div style="font-family:system-ui;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#d6b779;">Presiding Deity · ${esc(astro.remedy.deity)}</div>
      <div class="dev">${esc(astro.remedy.mantraDevanagari)}</div>
      <div style="font-style:italic;font-size:13px;color:#ead9b7;">${esc(astro.remedy.mantraRoman)}</div>
      <div style="font-family:system-ui;font-size:11px;color:#cbb08a;margin-top:6px;">${esc(astro.remedy.focus)}</div>
    </section>

    <h2>Detailed Sāmudrika Measurements</h2>
    <table>
      <thead><tr><th>Feature / Mount</th><th>Classification</th><th>Score</th><th>Traditional Interpretation</th></tr></thead>
      <tbody>${featureRows}</tbody>
    </table>

    <h2>7-Day Classical Upāya Plan</h2>
    ${upayaHtml}

    <h2>Astrologer Voice Script</h2>
    <div class="script">${esc(scriptText)}</div>

    <footer>
      ${esc(astro.disclaimer)} · Generated by Nakshatra Canvas (deterministic Lāhiri sidereal engine).
    </footer>
  </div>
</body>
</html>`;
}

/**
 * Wrap raw 24kHz mono 16-bit PCM bytes (returned by Gemini TTS) in a standard RIFF WAV container.
 */
export function pcm16ToWavBlob(pcmBytes: Uint8Array, sampleRate = 24000): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const buffer = new ArrayBuffer(44 + pcmBytes.length);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcmBytes.length, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, "data");
  view.setUint32(40, pcmBytes.length, true);
  new Uint8Array(buffer, 44).set(pcmBytes);

  return new Blob([buffer], { type: "audio/wav" });
}
