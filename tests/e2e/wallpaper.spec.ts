import { test, expect } from "@playwright/test";
import { waitForHydrated } from "./helpers";

async function fillBirthForm(page: any): Promise<void> {
  await page.locator("#full-name").fill("E2E User");
  await page.locator("#birth-date").selectOption("8");
  await page.locator("#birth-day").fill("15");
  await page.locator("#birth-year").fill("1990");
  await page.locator("#birth-time").selectOption("10");
  await page.locator("#birth-minute").selectOption("30");
  await page.locator('div[role="group"][aria-label="AM or PM"]').getByRole("button", { name: "AM" }).click();
}

test.describe("Wallpaper journey", () => {
  test("generates a wallpaper from birth details", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, "#full-name");

    await fillBirthForm(page);
    await page.locator("button[type=submit]").click();
    await expect(page.locator('svg[viewBox="0 0 1170 2532"]')).toBeVisible({ timeout: 30000 });
  });

  test("downloads phone PNG", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, "#full-name");

    await fillBirthForm(page);
    await page.locator("button[type=submit]").click();
    await expect(page.locator('svg[viewBox="0 0 1170 2532"]')).toBeVisible({ timeout: 30000 });

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download phone PNG/ }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.png$/);
  });

  test("share token creation requires authentication", async ({ page }) => {
    const res = await page.request.post("/api/share/create", {
      data: { wallpaperId: "does-not-exist" },
    });
    expect(res.status()).toBe(401);
  });

  test("share creation flow reaches wallpaper lookup after sign in", async ({ page }) => {
    await page.goto("/account");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, "#email");

    const email = `share-${Date.now()}@example.com`;
    const password = "ShareTest12345!";

    await page.getByRole("button", { name: "Create account" }).click();
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.locator("#confirmPassword").fill(password);
    await page.locator("button[type=submit]").click();
    await expect(page.locator("text=Signed in as")).toBeVisible({ timeout: 20000 });

    // Auth passes, but no purchased wallpaper exists -> 404 from the lookup
    const res = await page.request.post("/api/share/create", {
      data: { wallpaperId: "no-such-wallpaper" },
    });
    expect(res.status()).toBe(404);
  });
});
