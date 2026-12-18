import { expect, test, type Page } from "@playwright/test";

const MUMBAI = {
  name: "Mumbai",
  admin1: "Maharashtra",
  country: "India",
  latitude: 19.0728,
  longitude: 72.878,
  timezone: "Asia/Kolkata",
};

const mockMumbaiLookup = async (page: Page) => {
  await page.route("**/geocoding-api.open-meteo.com/**", async (route) => {
    const requestUrl = new URL(route.request().url());
    expect(requestUrl.searchParams.get("name")).toBe("Mumbai");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ results: [MUMBAI] }),
    });
  });
};

test.describe("Place Label Fix", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Your birth details" })).toBeVisible();

    await page.locator("#full-name").fill("Test User");
    await page.locator("#birth-date").selectOption("1");
    await page.locator("#birth-day").fill("15");
    await page.locator("#birth-year").fill("1990");
    await page.locator("#birth-time").selectOption("10");
    await page.locator("#birth-minute").selectOption("30");
  });

  test("Type Mumbai - label shows Mumbai but coords still New Delhi", async ({ page }) => {
    const placeInput = page.locator('input[placeholder="City, e.g. New Delhi"]');
    await placeInput.fill("Mumbai");

    expect(await placeInput.inputValue()).toBe("Mumbai");
    await expect(
      page.getByText("New Delhi · 28.6139, 77.2090 · Asia/Kolkata", { exact: true }),
    ).toBeVisible();
  });

  test("Select Mumbai - wallpaper shows Mumbai not New Delhi", async ({ page }) => {
    await mockMumbaiLookup(page);
    await page.locator('input[placeholder="City, e.g. New Delhi"]').fill("Mumbai");
    await page.getByRole("button", { name: "Find", exact: true }).click();

    const result = page.getByRole("button", { name: /Mumbai, Maharashtra, India/ });
    await expect(result).toBeVisible();
    await result.click();

    await expect(
      page.getByText("Mumbai, Maharashtra, India · 19.0728, 72.8780 · Asia/Kolkata", { exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Create my wallpaper", exact: true }).click();
    const preview = page.locator('svg[viewBox="0 0 1170 2532"]');
    await expect(preview).toHaveCount(1, { timeout: 30_000 });
    const wallpaperText = ((await preview.textContent()) ?? "").toUpperCase();
    expect(wallpaperText).toContain("MUMBAI");
    expect(wallpaperText).not.toContain("NEW DELHI");
  });

  test("Manual entry - custom label in wallpaper", async ({ page }) => {
    await page
      .getByRole("button", {
        name: "search not working? enter coordinates by hand",
        exact: true,
      })
      .click();

    const coords = page.locator('input[type="number"][step="any"]');
    await coords.nth(0).fill("19.0760");
    await coords.nth(1).fill("72.8777");

    await page.locator('input[class*="col-span-2"]').fill("My Custom Mumbai");
    await page
      .locator("select")
      .filter({ has: page.locator('option[value="Asia/Kolkata"]') })
      .selectOption("Asia/Kolkata");

    await page.getByRole("button", { name: "Create my wallpaper", exact: true }).click();
    const preview = page.locator('svg[viewBox="0 0 1170 2532"]');
    await expect(preview).toHaveCount(1, { timeout: 30_000 });
    expect(((await preview.textContent()) ?? "").toUpperCase()).toContain("MY CUSTOM MUMBAI");
  });
});
