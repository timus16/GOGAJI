import { expect, test } from "@playwright/test";

let consoleErrors: string[] = [];
let pageErrors: string[] = [];
let networkErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  consoleErrors = [];
  pageErrors = [];
  networkErrors = [];

  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) {
      networkErrors.push(`${response.status()} ${response.request().method()} ${response.url()}`);
    }
  });
});

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    await page.screenshot({
      path: testInfo.outputPath("production-ai-features-failure.png"),
      fullPage: true,
    });
  }
  console.log(
    `[production-ai-features] ${testInfo.title}: console=${consoleErrors.length} page=${pageErrors.length} network=${networkErrors.length}`,
  );
});

test.describe("production ai features", () => {
  test("face reading keeps the 18+ gate and on-device privacy", async ({ page }) => {
    await page.goto("/face-reading", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /face reading/i }).first()).toBeVisible();
    await expect(page.getByText(/never uploaded/i).first()).toBeVisible();
    const gate = page.getByRole("checkbox").first();
    await expect(gate).toBeVisible();
    const camera = page.getByRole("button", { name: /use camera/i }).first();
    await expect(camera).toBeDisabled();
    await gate.check();
    await expect(camera).toBeEnabled();
    expect(consoleErrors, consoleErrors.join("\n")).toEqual([]);
    expect(pageErrors, pageErrors.join("\n")).toEqual([]);
    expect(networkErrors, networkErrors.join("\n")).toEqual([]);
  });

  test("palm reading exposes the on-device capture controls", async ({ page }) => {
    await page.goto("/palm-reading", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /palm reading/i }).first()).toBeVisible();
    await expect(page.getByText(/never uploaded/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /use camera/i }).first()).toBeVisible();
    await expect(page.locator('input[type="file"]').first()).toBeAttached();
    expect(consoleErrors, consoleErrors.join("\n")).toEqual([]);
    expect(pageErrors, pageErrors.join("\n")).toEqual([]);
    expect(networkErrors, networkErrors.join("\n")).toEqual([]);
  });

  test("predictions page renders timeline or chart-empty state", async ({ page }) => {
    await page.goto("/predictions", { waitUntil: "domcontentloaded" });
    const heading = page.getByRole("heading", { name: /predictions timeline/i }).first();
    await expect(heading).toBeVisible();
    const emptyState = page.getByText(/create a chart first/i).first();
    if (await emptyState.count()) {
      await expect(page.getByRole("link", { name: /create chart/i }).first()).toBeVisible();
    } else {
      await expect(page.getByText(/interpret this timeline/i).first()).toBeVisible();
    }
    expect(consoleErrors, consoleErrors.join("\n")).toEqual([]);
    expect(pageErrors, pageErrors.join("\n")).toEqual([]);
    expect(networkErrors, networkErrors.join("\n")).toEqual([]);
  });

  test("readings group links to the three new pages", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const summary = page.locator("summary").filter({ hasText: "Readings" }).first();
    await expect(summary).toBeVisible();
    await summary.click();
    await expect(page.getByRole("link", { name: "Face Reading" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Palm Reading" }).first()).toBeVisible();
    const predictions = page.getByRole("link", { name: "Predictions" }).first();
    await expect(predictions).toBeVisible();
    await predictions.click();
    await expect(page).toHaveURL(/\/predictions$/);
  });
});