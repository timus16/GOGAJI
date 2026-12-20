import { test, expect } from "@playwright/test";
import { waitForHydrated } from "../helpers";

test.describe("Complete wallpaper journey", () => {
  test("navigate home, fill birth details, select regional + focus areas, generate, verify chart data, download PNGs", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, "#full-name");

    // Home page loads with the generator and the default regional system.
    await expect(page.locator('select[aria-label="Regional calculation system"]')).toHaveValue("vedic");

    // Fill birth details.
    await page.locator("#full-name").fill("E2E User");
    await page.locator("#birth-date").selectOption("8");
    await page.locator("#birth-day").fill("15");
    await page.locator("#birth-year").fill("1990");
    await page.locator("#birth-time").selectOption("10");
    await page.locator("#birth-minute").selectOption("30");
    await page.locator('div[role="group"][aria-label="AM or PM"]').getByRole("button", { name: "AM" }).click();

    // Optional regional system + focus areas.
    await page.locator('select[aria-label="Regional calculation system"]').selectOption("tamil");
    await page.locator("#focus-career").check();
    await page.locator("#focus-wealth").check();

    await page.locator("button[type=submit]").click();

    // The deterministic chart-accurate wallpaper renders on device.
    await expect(page.locator('svg[viewBox="0 0 1170 2532"]')).toBeVisible({ timeout: 30000 });

    // Chart data displays correctly.
    await expect(page.locator("dt:has-text('Moon nakshatra')")).toBeVisible();
    await expect(page.locator("dt:has-text('Lagna')")).toBeVisible();
    await expect(page.locator("dt:has-text('Ruling planet')")).toBeVisible();
    await expect(page.locator("text=Tamil reckoning")).toBeVisible();

    // Download phone PNG.
    const phoneDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download phone PNG/ }).click();
    const phone = await phoneDownload;
    expect(phone.suggestedFilename()).toMatch(/\.png$/);

    // Download desktop PNG.
    const desktopDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download desktop PNG/ }).click();
    const desktop = await desktopDownload;
    expect(desktop.suggestedFilename()).toMatch(/\.png$/);
  });
});
