import { test, expect } from "@playwright/test";
import { waitForHydrated } from "../helpers";

test.describe("Regional system + language", () => {
  test("switching regional system updates chart labels and native names", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, "#full-name");

    await page.locator("#full-name").fill("Regional User");
    await page.locator("#birth-date").selectOption("8");
    await page.locator("#birth-day").fill("15");
    await page.locator("#birth-year").fill("1990");
    await page.locator("#birth-time").selectOption("10");
    await page.locator("#birth-minute").selectOption("30");
    await page.locator('div[role="group"][aria-label="AM or PM"]').getByRole("button", { name: "AM" }).click();

    const regional = page.locator('select[aria-label="Regional calculation system"]');
    await expect(regional).toHaveValue("vedic");

    await regional.selectOption("tamil");
    await expect(page.locator("text=Tamil reckoning")).toBeVisible();
    await expect(page.locator("text=L\u0101hiri ayan\u0101\u1e63\u015b\u0101")).not.toBeVisible();

    await regional.selectOption("bengali");
    await expect(page.locator("text=Bengali reckoning")).toBeVisible();

    await page.locator("button[type=submit]").click();
    await expect(page.locator('svg[viewBox="0 0 1170 2532"]')).toBeVisible({ timeout: 30000 });

    // Chart data / native names render (Devanagari script present).
    await expect(page.locator("dt:has-text('Ruling planet')")).toBeVisible();
    await expect(page.locator("text=/[\\u0900-\\u097F]/")).toBeVisible();
  });

  test("generates a wallpaper with a non-default regional system", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, "#full-name");

    await page.locator('select[aria-label="Regional calculation system"]').selectOption("south-indian");
    await page.locator("#full-name").fill("South Indian User");
    await page.locator("#birth-date").selectOption("8");
    await page.locator("#birth-day").fill("15");
    await page.locator("#birth-year").fill("1990");
    await page.locator("#birth-time").selectOption("10");
    await page.locator("#birth-minute").selectOption("30");
    await page.locator('div[role="group"][aria-label="AM or PM"]').getByRole("button", { name: "AM" }).click();
    await page.locator("button[type=submit]").click();
    await expect(page.locator('svg[viewBox="0 0 1170 2532"]')).toBeVisible({ timeout: 30000 });
  });
});
