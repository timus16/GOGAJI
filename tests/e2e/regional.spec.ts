import { test, expect } from "@playwright/test";
import { waitForHydrated } from "./helpers";

test.describe("Regional system selection", () => {
  test("switching regional system updates the description", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, 'select[aria-label="Regional calculation system"]');

    const regionalSelect = page.locator('select[aria-label="Regional calculation system"]');

    await expect(regionalSelect).toHaveValue("vedic");
    await expect(page.locator("text=L\u0101hiri ayan\u0101\u1e63\u015b\u0101")).toBeVisible();

    await regionalSelect.selectOption("tamil");
    await expect(page.locator("text=Tamil reckoning")).toBeVisible();
    await expect(page.locator("text=L\u0101hiri ayan\u0101\u1e63\u015b\u0101")).not.toBeVisible();

    await regionalSelect.selectOption("north-indian");
    await expect(page.locator("text=North-Indian conventions")).toBeVisible();
  });

  test("generates wallpaper with a non-default regional system", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, "#full-name");

    await page.locator('select[aria-label="Regional calculation system"]').selectOption("tamil");
    await page.locator("#full-name").fill("E2E User");
    await page.locator("#birth-date").selectOption("8");
    await page.locator("#birth-day").fill("15");
    await page.locator("#birth-year").fill("1990");
    await page.locator("#birth-time").selectOption("10");
    await page.locator("#birth-minute").selectOption("30");
    await page.locator("button[type=submit]").click();
    await expect(page.locator('svg[viewBox="0 0 1170 2532"]')).toBeVisible({ timeout: 30000 });
  });
});
