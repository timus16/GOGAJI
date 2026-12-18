import { expect, test, type Locator, type Page, type Request, type Response } from "@playwright/test";
import { join } from "node:path";

const FACE = join(process.cwd(), "tests/fixtures/face-e2e.jpg");
const PALM = join(process.cwd(), "tests/fixtures/palm-e2e.jpg");
const FACE_DISCLAIMER = "Face morphysm is a traditional, interpretive system - for reflection and entertainment, not science, diagnosis or prediction.";
const PALM_DISCLAIMER = "Samudrika is a traditional, interpretive system - for reflection and entertainment, not science, diagnosis or prediction.";
const NARRATIVE_FALLBACK = "The written reading is unavailable right now - the deterministic reading below is complete.";
const READING_TIMEOUT = 180_000;

interface OutboundRequest {
  url: string;
  method: string;
  body: string;
  contentType: string;
}

interface NarrativeResult {
  degraded: boolean;
  narrativeRendered: boolean;
}

let consoleErrors: string[] = [];
let pageErrors: string[] = [];
let networkErrors: string[] = [];
let modelResponses: Response[] = [];
let wasmResponses: Response[] = [];
let outboundRequests: OutboundRequest[] = [];

function bodyOf(request: Request): string {
  try {
    return request.postData() ?? request.postDataBuffer()?.toString("utf8") ?? "";
  } catch {
    return "";
  }
}

function attachListeners(target: Page): void {
  target.on("console", (message) => {
    const text = message.text();
    const benignMediaPipeInfo = /INFO: Created TensorFlow Lite XNNPACK delegate for CPU\./i.test(text);
    if (message.type() === "error" && !benignMediaPipeInfo) consoleErrors.push(text);
  });
  target.on("pageerror", (error) => pageErrors.push(error.message));
  target.on("response", (response) => {
    if (response.status() >= 400) {
      networkErrors.push(`${response.status()} ${response.request().method()} ${response.url()}`);
    }
    if (
      response.url().includes("storage.googleapis.com/mediapipe-models") &&
      response.url().includes(".task")
    ) {
      modelResponses.push(response);
    }
    if (
      response.url().includes("tasks-vision@1.4.0/wasm") &&
      response.url().endsWith(".wasm")
    ) {
      wasmResponses.push(response);
    }
  });
  target.on("requestfailed", (request) => {
    networkErrors.push(`FAILED ${request.method()} ${request.url()} ${request.failure()?.errorText ?? "unknown"}`);
  });
  target.on("request", (request) => {
    outboundRequests.push({
      url: request.url(),
      method: request.method(),
      body: bodyOf(request),
      contentType: request.headers()["content-type"] ?? "",
    });
  });
}

test.beforeEach(async ({ page }) => {
  consoleErrors = [];
  pageErrors = [];
  networkErrors = [];
  modelResponses = [];
  wasmResponses = [];
  outboundRequests = [];
  attachListeners(page);
});

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    await page.screenshot({
      path: testInfo.outputPath("production-face-palm-failure.png"),
      fullPage: true,
    });
  }
  console.log(
    `[production-face-palm] ${testInfo.title}: console=${consoleErrors.length} page=${pageErrors.length} network=${networkErrors.length} outbound=${outboundRequests.length}`,
  );
});

async function assertMediaPipeLoaded(kind: "face" | "palm"): Promise<void> {
  const modelName = kind === "face" ? "face_landmarker.task" : "hand_landmarker.task";
  const model = modelResponses.find((response) => response.url().includes(modelName));
  expect(model, `No response captured for ${modelName}`).toBeDefined();
  expect(model!.status(), model!.url()).toBe(200);
  const modelBody = await model!.body();
  expect(modelBody.byteLength, `${modelName} body bytes`).toBeGreaterThan(100_000);

  const wasm = wasmResponses[wasmResponses.length - 1];
  expect(wasm, "No MediaPipe wasm response captured").toBeDefined();
  expect(wasm!.status(), wasm!.url()).toBe(200);
  const wasmBody = await wasm!.body();
  expect(wasmBody.byteLength, "MediaPipe wasm body bytes").toBeGreaterThan(10_000_000);
  console.log(
    `[production-face-palm] ${kind} MediaPipe loaded: model=${modelBody.byteLength} wasm=${wasmBody.byteLength} wasmUrl=${wasm!.url()}`,
  );
}

async function writeNarrative(
  page: Page,
  scope: "face" | "palm",
  deterministicReading: Locator,
): Promise<NarrativeResult> {
  const responsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/interpret",
    { timeout: 120_000 },
  );
  await page.getByRole("button", { name: "Write my reading", exact: true }).click();
  const response = await responsePromise;
  expect(response.status(), `${scope} interpret status`).toBe(200);
  const requestPayload = response.request().postDataJSON() as { scope?: unknown };
  expect(requestPayload.scope).toBe(scope);
  const payload = (await response.json()) as { text?: unknown; degraded?: unknown };
  expect(typeof payload.text, `${scope} narrative text`).toBe("string");
  expect(typeof payload.degraded).toBe("boolean");

  if (payload.degraded === true) {
    await expect(deterministicReading).toBeVisible();
    await expect(page.getByText(NARRATIVE_FALLBACK, { exact: true })).toBeVisible();
    console.log(`[production-face-palm] ${scope} narrative degraded; amber fallback rendered`);
    return { degraded: true, narrativeRendered: false };
  }

  const narrative = page
    .locator("div.panel")
    .filter({ hasText: "Written reading" })
    .locator("div.whitespace-pre-line");
  await expect(narrative).toBeVisible({ timeout: 30_000 });
  await expect(narrative).not.toBeEmpty();
  console.log(`[production-face-palm] ${scope} narrative rendered`);
  return { degraded: false, narrativeRendered: true };
}

async function faceFlow(page: Page, includeNarrative = true): Promise<NarrativeResult | null> {
  await page.goto("/face-reading", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /face reading/i }).first()).toBeVisible();
  await page.getByRole("checkbox").first().check();
  await page.locator('input[type="file"]').first().setInputFiles(FACE);

  const closestMatch = page.getByText("Closest match", { exact: true });
  const failure = page.getByText(
    /No face was detected|The face model could not be loaded|That image could not be read/,
  );
  await expect(closestMatch.or(failure)).toBeVisible({ timeout: READING_TIMEOUT });
  if (await failure.isVisible()) {
    throw new Error(`[face flow] ${await failure.innerText()}`);
  }

  const signAndZone = page
    .locator("div.panel")
    .filter({ hasText: "Closest match" })
    .locator("p")
    .filter({ hasText: /^[A-Za-z]+ - .+/ })
    .first();
  await expect(signAndZone).toBeVisible();
  expect((await signAndZone.innerText()).trim()).toMatch(/^[A-Za-z]+ - .+/);

  const featureRows = page
    .locator("div.panel")
    .filter({ hasText: "Feature readings" })
    .locator("tbody tr");
  expect(await featureRows.count()).toBeGreaterThan(0);
  await expect(featureRows.first()).toBeVisible();
  await expect(page.getByText(FACE_DISCLAIMER, { exact: true })).toBeVisible();
  await assertMediaPipeLoaded("face");

  return includeNarrative ? writeNarrative(page, "face", closestMatch) : null;
}

async function palmFlow(page: Page, includeNarrative = true): Promise<NarrativeResult | null> {
  await page.goto("/palm-reading", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /palm reading/i }).first()).toBeVisible();
  await page.locator('input[type="file"]').first().setInputFiles(PALM);

  const handTypeHeading = page.getByText("Hand type", { exact: true });
  const failure = page.getByText(
    /No palm was detected|The hand model could not be loaded|That image could not be read/,
  );
  await expect(handTypeHeading.or(failure)).toBeVisible({ timeout: READING_TIMEOUT });
  if (await failure.isVisible()) {
    throw new Error(`[palm flow] ${await failure.innerText()}`);
  }

  const handType = page.locator("div.panel").filter({ hasText: "Hand type" }).locator("h2");
  await expect(handType).toBeVisible();
  const handTypeText = (await handType.innerText()).trim();
  expect(handTypeText.length).toBeGreaterThan(0);
  expect(handTypeText).toMatch(/hand/i);
  console.log(`[production-face-palm] palm hand type: ${handTypeText}`);

  const lineRows = page
    .locator("div.panel")
    .filter({ hasText: "Palm lines" })
    .locator("tbody tr");
  const mountRows = page
    .locator("div.panel")
    .filter({ hasText: "Mounts" })
    .locator("tbody tr");
  expect(await lineRows.count()).toBeGreaterThan(0);
  expect(await mountRows.count()).toBeGreaterThan(0);
  await expect(lineRows.first()).toBeVisible();
  await expect(mountRows.first()).toBeVisible();
  await expect(page.getByText(PALM_DISCLAIMER, { exact: true })).toBeVisible();
  await assertMediaPipeLoaded("palm");

  return includeNarrative ? writeNarrative(page, "palm", handTypeHeading) : null;
}

function expectNoRuntimeErrors(): void {
  expect(consoleErrors, consoleErrors.join("\n")).toEqual([]);
  expect(pageErrors, pageErrors.join("\n")).toEqual([]);
  expect(networkErrors, networkErrors.join("\n")).toEqual([]);
}

test.describe("production face and palm analysis", () => {
  test("A face photo produces a deterministic reading and written narrative", async ({ page }, testInfo) => {
    const result = await faceFlow(page);
    await page.screenshot({
      path: testInfo.outputPath("face-reading-success.png"),
      fullPage: true,
    });
    expectNoRuntimeErrors();
    console.log(`[production-face-palm] A outcome=${JSON.stringify(result)}`);
  });

  test("B palm photo produces a deterministic samudrika reading and written narrative", async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const result = await palmFlow(page);
    await page.screenshot({
      path: testInfo.outputPath("palm-reading-success.png"),
      fullPage: true,
    });
    expectNoRuntimeErrors();
    console.log(`[production-face-palm] B outcome=${JSON.stringify(result)}`);
  });

  test("C face and palm flows never upload images or call wallpaper generation", async ({ page }) => {
    test.setTimeout(180_000);
    await faceFlow(page, false);
    const palmPage = await page.context().newPage();
    attachListeners(palmPage);
    try {
      await palmFlow(palmPage, false);
    } finally {
      await palmPage.close();
    }

    const outboundUrls = [...new Set(outboundRequests.map((request) => `${request.method} ${request.url}`))];
    console.log(`[production-face-palm] outbound URLs (${outboundUrls.length}):\n${outboundUrls.join("\n")}`);

    const mutating = outboundRequests.filter((request) => request.method !== "GET" && request.method !== "HEAD");
    const imageBodies = mutating.filter((request) => request.body.toLowerCase().includes("data:image"));
    expect(imageBodies.map((request) => `${request.method} ${request.url}`), imageBodies.map((request) => request.body)).toEqual([]);
    const binaryUploads = mutating.filter((request) => /multipart\/form-data|application\/octet-stream/i.test(request.contentType));
    expect(binaryUploads.map((request) => `${request.method} ${request.url} ${request.contentType}`)).toEqual([]);
    const generationCalls = outboundRequests.filter((request) => request.url.includes("/api/generate"));
    expect(generationCalls.map((request) => `${request.method} ${request.url}`)).toEqual([]);
    for (const request of mutating) {
      expect(new URL(request.url).pathname, `${request.method} ${request.url}`).toBe("/api/interpret");
      const payload = JSON.parse(request.body) as { scope?: unknown };
      expect(["face", "palm"], `${request.method} ${request.url}`).toContain(payload.scope);
    }
    expectNoRuntimeErrors();
  });
});
