import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("Accessibility - WCAG AA", () => {
  test("homepage has no critical or serious violations", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const results = await new AxeBuilder({ page }).analyze();
    const critical = results.violations.filter((v) => v.impact === "critical");
    const serious = results.violations.filter((v) => v.impact === "serious");

    expect(critical).toHaveLength(0);
    expect(serious).toHaveLength(0);
  });

  test("account page has no critical or serious violations", async ({ page }) => {
    await page.goto("/account");
    await page.waitForLoadState("networkidle");

    const results = await new AxeBuilder({ page }).analyze();
    const critical = results.violations.filter((v) => v.impact === "critical");
    const serious = results.violations.filter((v) => v.impact === "serious");

    expect(critical).toHaveLength(0);
    expect(serious).toHaveLength(0);
  });
});
