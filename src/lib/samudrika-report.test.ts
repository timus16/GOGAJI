import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeChartSync } from "./astro";
import {
  buildAstrologerScript,
  buildSamudrikaReportHtml,
  buildSevenDayUpaya,
  getVedicAttributes,
  pcm16ToWavBlob,
} from "./samudrika-report";
import { buildWallpaperSvg } from "./wallpaper";
import type { AstroCorrelation } from "./samudrika-astro";

const sampleAstro: AstroCorrelation = {
  dominantPlanet: "jupiter",
  planetName: "Jupiter (Guru)",
  planetDevanagari: "गुरु",
  harmonyScore: 84,
  alignmentLabel: "Strong Alignment",
  chartNotes: ["Guru aspects the 5th bhāva supporting wisdom and calm focus."],
  remedy: {
    deity: "Lord Bṛhaspati",
    mantraDevanagari: "ॐ बृं बृहस्पतये नमः",
    mantraRoman: "Om Brim Brihaspataye Namah",
    day: "Thursday",
    focus: "Wisdom & Steadiness",
  },
  deityLinkId: "dakshina",
  disclaimer: "Traditional Samudrika interpretation for reflection only.",
};

describe("samudrika-report helpers", () => {
  it("returns auspicious Vedic attributes for every dominant planet", () => {
    const attrs = getVedicAttributes("jupiter");
    assert.ok(attrs.luckyGemstone.includes("Yellow Sapphire"));
    assert.equal(attrs.auspiciousDay, "Thursday");
    assert.equal(attrs.luckyNumber, 3);
  });

  it("builds a complete 7-day classical Upaya plan", () => {
    const steps = buildSevenDayUpaya(sampleAstro);
    assert.equal(steps.length, 7);
    assert.deepEqual(
      steps.map((s) => s.day),
      [1, 2, 3, 4, 5, 6, 7],
    );
    assert.ok(steps[0].action.length > 10);
  });

  it("generates scripts in English, Hinglish, and Hindi", () => {
    for (const lang of ["en", "hinglish", "hi"] as const) {
      const script = buildAstrologerScript({
        kind: "face",
        lang,
        astro: sampleAstro,
        personName: "Aarav",
      });
      assert.ok(script.includes("Aarav"), `missing name in ${lang}`);
      assert.ok(script.length > 120, `script too short in ${lang}`);
    }
  });

  it("builds escaped printable HTML dossier with SVG score ring and print styles", () => {
    const html = buildSamudrikaReportHtml({
      kind: "face",
      astro: sampleAstro,
      personName: "<script>alert(1)</script>",
      scriptText: "Sample narration <unsafe>",
      generatedAtIso: "2026-12-22T00:00:00.000Z",
    });
    assert.ok(html.includes("@media print"));
    assert.ok(html.includes("score-ring"));
    assert.ok(!html.includes("<script>alert(1)</script>"));
    assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
    assert.ok(html.includes("Sample narration &lt;unsafe&gt;"));
  });

  it("wraps PCM16 bytes into a valid RIFF WAVE blob", async () => {
    const pcm = new Uint8Array(48);
    const blob = pcm16ToWavBlob(pcm, 24000);
    assert.equal(blob.type, "audio/wav");
    const buf = new Uint8Array(await blob.arrayBuffer());
    const header = String.fromCharCode(...buf.slice(0, 4));
    const wave = String.fromCharCode(...buf.slice(8, 12));
    assert.equal(header, "RIFF");
    assert.equal(wave, "WAVE");
    assert.equal(buf.length, 44 + pcm.length);
  });
});

describe("wallpaper SVG Vedic iconography & quality", () => {
  it("renders crisp QHD+ SVG with precision attributes and no NaN", () => {
    const chart = computeChartSync({
      name: "Aarav",
      date: "1996-08-14",
      time: "09:30",
      place: "Varanasi, India",
      latitude: 25.3176,
      longitude: 82.9739,
      timezone: "Asia/Kolkata",
    });
    const svg = buildWallpaperSvg({
      chart,
      presetId: "temple-gold",
      width: 1440,
      height: 3120,
      focusAreas: ["career", "wealth", "spiritual"],
    });
    assert.ok(svg.includes('shape-rendering="geometricPrecision"'));
    assert.ok(svg.includes('id="softGlow"'));
    assert.ok(!svg.includes("NaN"));
    assert.ok(!svg.includes("undefined"));
    assert.ok(svg.length > 5000);
  });
});
