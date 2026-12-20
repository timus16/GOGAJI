import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const PORT = 3000;
const BASE = `http://localhost:${PORT}`;
const E2E_DIR = path.join(ROOT, "tests", "e2e");

function findSpecs(dir: string): string[] {
  const specs: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      specs.push(...findSpecs(full));
    } else if (entry.name.endsWith(".spec.ts")) {
      specs.push(full);
    }
  }
  return specs.sort();
}

function isServerUp(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(`${BASE}/`, (res) => resolve(res.statusCode === 200 || res.statusCode === 304));
    req.on("error", () => resolve(false));
    req.setTimeout(1000, () => { req.destroy(); resolve(false); });
  });
}

async function waitForServer(timeoutMs = 180000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isServerUp()) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("Dev server did not become ready on port " + PORT);
}

async function runSpec(spec: string): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn("bunx", ["playwright", "test", spec, "--reporter=list"], {
      cwd: ROOT,
      stdio: "inherit",
      env: process.env,
    });
    child.on("close", (code) => resolve(code ?? 1));
  });
}

async function main(): Promise<void> {
  const specs = findSpecs(E2E_DIR);
  if (specs.length === 0) {
    console.error("No E2E spec files found in " + E2E_DIR);
    process.exit(1);
  }

  const dev = spawn("bun", ["run", "dev"], { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], env: process.env });
  let devLog = "";
  dev.stdout.on("data", (d) => { devLog += d.toString(); });
  dev.stderr.on("data", (d) => { devLog += d.toString(); });

  let failed = false;
  try {
    await waitForServer();
    console.log("Dev server ready on " + BASE);

    for (const spec of specs) {
      const rel = path.relative(ROOT, spec);
      process.stdout.write(`\n=== Running: ${rel} === \n`);
      const code = await runSpec(spec);
      if (code === 0) {
        console.log(`PASS: ${rel}`);
      } else {
        console.log(`FAIL: ${rel} (exit code ${code})`);
        failed = true;
      }
    }
  } finally {
    dev.kill("SIGTERM");
  }

  if (failed) {
    console.error("\nOne or more E2E tests FAILED.");
    process.exit(1);
  }
  console.log(`\nAll ${specs.length} E2E test file(s) PASSED.`);
}

main().catch((err) => {
  console.error("e2e-verify error:", err);
  try { process.exit(1); } catch {}
});
