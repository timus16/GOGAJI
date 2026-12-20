import { execFileSync } from "node:child_process";
import { join } from "node:path";

const ROOT = join(process.cwd());

const GATES: Array<{ label: string; script: string }> = [
  { label: "Bundle budget check", script: "scripts/check-bundle-budget.ts" },
  { label: "Regional anchors validation", script: "scripts/check-regional-anchors.ts" },
  { label: "Chart engine validation", script: "scripts/validate-chart.ts" },
  { label: "Probe test", script: "scripts/probe.ts" },
];

function runGate(script: string): boolean {
  try {
    execFileSync("bun", ["run", script], { cwd: ROOT, stdio: "inherit" });
    return true;
  } catch {
    return false;
  }
}

export function runReleaseGate(): boolean {
  const results: Array<{ label: string; ok: boolean }> = [];
  for (const gate of GATES) {
    const ok = runGate(gate.script);
    results.push({ label: gate.label, ok });
  }

  let failed = 0;
  console.log("");
  console.log("Release Gate Summary");
  console.log("====================");
  for (const r of results) {
    console.log(`  ${r.ok ? "PASS" : "FAIL"}  ${r.label}`);
    if (!r.ok) failed++;
  }
  console.log("");
  console.log(`Gates: ${results.length - failed}/${results.length} passed`);
  console.log(results.every((r) => r.ok) ? "Result: RELEASE GATE PASSED" : "Result: RELEASE GATE FAILED");
  return results.every((r) => r.ok);
}

if (import.meta.main) {
  process.exitCode = runReleaseGate() ? 0 : 1;
}
