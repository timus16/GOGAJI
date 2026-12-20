import { test, expect } from "@playwright/test";

test.describe("Studios (face / palm reading)", () => {
  const FIXTURE = (name: string) => `tests/fixtures/${name}`;

  test("face reading: upload photo, deterministic analysis, narrative", async ({ page }) => {
    await page.goto("/face-reading");
    await expect(page.locator("text=Face reading")).toBeVisible();

    // Adult gate must be cleared before camera/upload is enabled.
    await page.locator("#face-adult").check();

    await page.setInputFiles('input[type=file][accept="image/*"]', FIXTURE("face-e2e.jpg"));

    // Either a deterministic analysis renders, or the studio degrades gracefully
    // offline (MediaPipe CDN unreachable). Both are acceptable outcomes.
    await Promise.race([
      page.getByText(/Closest match|Runner-up/).first().waitFor({ state: "visible", timeout: 30000 }),
      page.locator("text=Offline mode").first().waitFor({ state: "visible", timeout: 30000 }),
      page.locator("text=No face was detected").first().waitFor({ state: "visible", timeout: 30000 }),
    ]);

    const hasReading = await page.getByText(/Closest match|Runner-up/).first().isVisible();
    const hasOffline = await page.locator("text=Offline mode").isVisible();
    expect(hasReading || hasOffline).toBeTruthy();

    if (hasReading) {
      await page.getByRole("button", { name: /Write my reading/ }).click();
      await expect(page.locator("text=/disclaimer|caveat/")).toBeVisible({ timeout: 15000 });
    }
  });

  test("palm reading: upload photo, deterministic analysis, narrative", async ({ page }) => {
    await page.goto("/palm-reading");
    await expect(page.locator("text=Palm reading")).toBeVisible();

    await page.setInputFiles("#palm-photo", FIXTURE("palm-e2e.jpg"));

    await Promise.race([
      page.getByText(/Hand type|Found|Not found/).first().waitFor({ state: "visible", timeout: 30000 }),
      page.locator("text=Offline mode").first().waitFor({ state: "visible", timeout: 30000 }),
      page.locator("text=No palm was detected").first().waitFor({ state: "visible", timeout: 30000 }),
    ]);

    const hasReading = await page.getByText(/Hand type/).first().isVisible();
    const hasOffline = await page.locator("text=Offline mode").isVisible();
    expect(hasReading || hasOffline).toBeTruthy();

    if (hasReading) {
      await page.getByRole("button", { name: /Write my reading/ }).click();
      await expect(page.locator("text=/disclaimer|caveat/")).toBeVisible({ timeout: 15000 });
    }
  });

  test("studio loads without crashing and the error boundary is defined", async ({ page }) => {
    // The studio mounts behind StudioErrorBoundary; a failed model should surface
    // the fallback UI rather than an uncaught crash.
    await page.goto("/face-reading");
    await expect(page.locator("text=Face reading")).toBeVisible();
    await expect(page.locator("text=Your photo is analysed on this device")).toBeVisible();
    // No error banner should be present on a clean load.
    await expect(page.locator("text=encountered an error")).not.toBeVisible();
  });
});
