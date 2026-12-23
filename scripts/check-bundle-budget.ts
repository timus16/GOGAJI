import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, extname } from "node:path";
import { gzipSync } from "node:zlib";

const ROOT = process.cwd();
const DIST_CLIENT = join(ROOT, "dist", "client");
const DIST_WORKER = join(ROOT, "dist", "cloudflare-worker");

const KB = 1024;
const MB = KB * KB;

const BUDGETS: Record<string, number> = {
  "main-client-js": 500 * KB,
  css: 100 * KB,
  "worker-js": 300 * KB,
  "worker-entry-js": 750 * KB,
  "total-client-js": 1 * MB,
};

function walkFiles(dir: string): string[] {
  let out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

function baseName(path: string): string {
  return path.split(/[/\\]/).pop()!;
}

function readSize(path: string): number {
  return readFileSync(path).length;
}

function readGzipSize(path: string): number {
  return gzipSync(readFileSync(path)).length;
}

function fmt(bytes: number): string {
  return (bytes / KB).toFixed(2) + " KB";
}

function check(name: string, path: string, budget: number | null): { name: string; bytes: number; gzBytes: number; ok: boolean } {
  const bytes = readSize(path);
  const gzBytes = readGzipSize(path);
  const ok = budget === null || gzBytes <= budget;
  return { name, bytes, gzBytes, ok };
}

export function checkBundleBudget(): boolean {
  let failed = 0;
  const lines: string[] = [];

  if (!existsSync(DIST_CLIENT) || !existsSync(DIST_WORKER)) {
    lines.push("dist/ not built  run `bun run build` first");
    console.log(lines.join("\n"));
    return false;
  }

  const clientJs = walkFiles(DIST_CLIENT).filter((p) => extname(p) === ".js").sort();
  const clientCss = walkFiles(DIST_CLIENT).filter((p) => extname(p) === ".css").sort();
  const workerJs = walkFiles(DIST_WORKER).filter((p) => extname(p) === ".js").sort();

  const mainClientJs = clientJs.filter((p) => /^index[-.]/.test(baseName(p)));

  lines.push("Bundle Budget Check");
  lines.push("===================");
  lines.push("");

  lines.push("CLIENT JS (dist/client)");
  for (const p of clientJs) {
    const r = check(baseName(p), p, null);
    lines.push(`  ${r.name.padEnd(34)} ${fmt(r.bytes).padStart(10)} ${fmt(r.gzBytes)} gz  ${r.ok ? "PASS" : "FAIL"}`);
  }

  const mainBytes = mainClientJs.reduce((sum, p) => sum + readSize(p), 0);
  const mainGzBytes = mainClientJs.reduce((sum, p) => sum + readGzipSize(p), 0);
  const mainOk = mainGzBytes <= BUDGETS["main-client-js"];
  lines.push(`  MAIN CLIENT JS (index)     ${fmt(mainBytes).padStart(10)} (${fmt(mainGzBytes)} gz) budget ${fmt(BUDGETS["main-client-js"])}  ${mainOk ? "PASS" : "FAIL"}`);
  if (!mainOk) failed++;

  lines.push("");
  lines.push("CSS (dist/client)");
  for (const p of clientCss) {
    const r = check(baseName(p), p, BUDGETS.css);
    lines.push(`  ${r.name.padEnd(34)} ${fmt(r.bytes).padStart(10)} ${fmt(r.gzBytes)} gz  ${r.ok ? "PASS" : "FAIL"}`);
    if (!r.ok) failed++;
  }

  lines.push("");
  lines.push("WORKER JS (dist/cloudflare-worker)");
  for (const p of workerJs) {
    const budget = baseName(p) === "worker.js" ? BUDGETS["worker-entry-js"] : BUDGETS["worker-js"];
    const r = check(baseName(p), p, budget);
    lines.push(`  ${r.name.padEnd(34)} ${fmt(r.bytes).padStart(10)} ${fmt(r.gzBytes)} gz  ${r.ok ? "PASS" : "FAIL"}`);
    if (!r.ok) failed++;
  }

  const totalClientBytes = clientJs.reduce((sum, p) => sum + readSize(p), 0);
  const totalClientGzBytes = clientJs.reduce((sum, p) => sum + readGzipSize(p), 0);
  const totalOk = totalClientGzBytes <= BUDGETS["total-client-js"];
  lines.push(`  TOTAL CLIENT JS            ${fmt(totalClientBytes).padStart(10)} (${fmt(totalClientGzBytes)} gz) budget ${fmt(BUDGETS["total-client-js"])}  ${totalOk ? "PASS" : "FAIL"}`);
  if (!totalOk) failed++;

  lines.push("");
  lines.push(failed === 0 ? "Result: ALL BUNDLES WITHIN BUDGET" : `Result: ${failed} bundle(s) over budget`);
  console.log(lines.join("\n"));
  return failed === 0;
}

if (import.meta.main) {
  process.exitCode = checkBundleBudget() ? 0 : 1;
}
