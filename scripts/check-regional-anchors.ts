import { REGIONAL_SYSTEMS, type RegionalSystem, computeRegionalPanchanga } from "~/lib/regional-calculations";
import { INDIAN_STATES } from "~/content/regional";

type Check = { name: string; ok: boolean; detail?: string };

interface RegionResult {
  id: string;
  ok: boolean;
  checks: Check[];
}

const EXPECTED_REGION_COUNT = 36;

const ANCHOR = {
  name: "Anchor",
  date: "1992-08-14",
  time: "05:45",
  place: "New Delhi, India",
  latitude: 28.6139,
  longitude: 77.209,
  timezone: "Asia/Kolkata",
};

const RECKONING_VALUES = new Set(INDIAN_STATES.map((t) => t.reckoning));

function fieldCheck(name: string, value: unknown, detail?: string): Check {
  return { name, ok: value !== undefined && value !== null && value !== "", detail };
}

function checkRegion(t: (typeof INDIAN_STATES)[number]): RegionResult {
  const rashisOk = Array.isArray(t.rashis) && t.rashis.length === 12 && t.rashis.every((x) => typeof x === "string" && x.length > 0);
  const nakshOk = Array.isArray(t.nakshatras) && t.nakshatras.length === 27 && t.nakshatras.every((x) => typeof x === "string" && x.length > 0);
  const reckoningOk = RECKONING_VALUES.size <= 2 && RECKONING_VALUES.has(t.reckoning);
  const checks: Check[] = [
    fieldCheck("id (state)", t.state, t.state),
    fieldCheck("newYear", t.newYear, t.newYear),
    { name: "rashiNames (12)", ok: rashisOk, detail: `${t.rashis?.length ?? 0}` },
    { name: "nakshatraNames (27)", ok: nakshOk, detail: `${t.nakshatras?.length ?? 0}` },
    { name: "reckoning amanta/pur?imanta", ok: reckoningOk, detail: t.reckoning },
  ];
  return { id: t.state, ok: checks.every((c) => c.ok), checks };
}

function checkAnchor(sysId: string): Check {
  try {
    const pan = computeRegionalPanchanga(ANCHOR, sysId as RegionalSystem);
    const monthOk =
      typeof pan.month.amantaName === "string" && pan.month.amantaName.length > 0
      && typeof pan.month.purnimantaName === "string" && pan.month.purnimantaName.length > 0
      && (pan.month.name === pan.month.amantaName || pan.month.name === pan.month.purnimantaName);
    const nativeOk =
      typeof pan.nativeRashiName === "string" && pan.nativeRashiName.length > 0
      && typeof pan.nativeNakshatraName === "string" && pan.nativeNakshatraName.length > 0;
    return { name: "anchor compute", ok: monthOk && nativeOk, detail: `month=${pan.month.name} reckoning=${pan.month.reckoning}` };
  } catch (e) {
    return { name: "anchor compute", ok: false, detail: String(e) };
  }
}

export function checkRegionalAnchors(): boolean {
  let failed = 0;
  const lines: string[] = [];

  lines.push("Regional Anchors Validator");
  lines.push("==========================");
  lines.push("");

  lines.push(`REGIONAL SYSTEMS (${REGIONAL_SYSTEMS.length})`);
  for (const sys of REGIONAL_SYSTEMS) {
    const ok = Boolean(sys.id && sys.id.trim()) && Boolean(sys.name && sys.name.trim());
    lines.push(`  ${sys.id.padEnd(16)} ${sys.name}  ${ok ? "PASS" : "FAIL"}`);
    if (!ok) failed++;
  }

  lines.push("");
  lines.push(`STATE / UT ENTRIES (${INDIAN_STATES.length} expected ${EXPECTED_REGION_COUNT})`);
  if (INDIAN_STATES.length !== EXPECTED_REGION_COUNT) {
    lines.push(`  ENTRY COUNT: ${INDIAN_STATES.length} expected ${EXPECTED_REGION_COUNT}  FAIL`);
    failed++;
  }
  for (const t of INDIAN_STATES) {
    const r = checkRegion(t);
    lines.push(`  ${t.state.padEnd(30)} ${r.ok ? "PASS" : "FAIL"}`);
    for (const c of r.checks) {
      if (!c.ok) lines.push(`     - ${c.name}: ${c.detail ?? "missing"}  FAIL`);
    }
    if (!r.ok) failed++;
  }

  lines.push("");
  lines.push("ANCHOR CROSS-CHECK (1992-08-14 New Delhi, all systems)");
  for (const sys of REGIONAL_SYSTEMS) {
    const c = checkAnchor(sys.id);
    lines.push(`  ${sys.id.padEnd(16)} ${c.ok ? "PASS" : "FAIL"}  ${c.detail ?? ""}`);
    if (!c.ok) failed++;
  }

  lines.push("");
  lines.push(failed === 0 ? "Result: ALL REGIONS PASS" : `Result: ${failed} check(s) failed`);
  console.log(lines.join("\n"));
  return failed === 0;
}

if (import.meta.main) {
  process.exitCode = checkRegionalAnchors() ? 0 : 1;
}
