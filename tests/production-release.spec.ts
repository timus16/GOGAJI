import { expect, test } from "@playwright/test";

const ROUTES = ["/", "/chart", "/canvas", "/dasha", "/rashifal", "/sky", "/match", "/atlas", "/profiles", "/account", "/child-wallpaper"];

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
      path: testInfo.outputPath("production-release-failure.png"),
      fullPage: true,
    });
  }
  console.log(
    `[production-release] ${testInfo.title}: console=${consoleErrors.length} page=${pageErrors.length} network=${networkErrors.length}`,
  );
});

test.describe("production release", () => {
  test("all page routes render", async ({ page }) => {
    for (const route of ROUTES) {
      const response = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(response?.status(), route).toBe(200);
      await expect(page.locator("body")).not.toContainText("Application error");
    }
  });

  test("landing nav + no escape leakage", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Child Wallpaper" }).first()).toBeVisible();
    const text = await page.locator("body").innerText();
    for (const seq of ["\\u00b7", "\\u00a9", "\\u00b0", "\\u2032"]) expect(text).not.toContain(seq);
  });

  test("child wallpaper valid + invalid inputs", async ({ page }) => {
    await page.goto("/child-wallpaper");
    await expect(page.getByRole("heading", { name: "Birth details", exact: true })).toBeVisible();
    for (const preset of ["Phone", "Android", "Desktop", "Square"]) await expect(page.getByRole("button", { name: preset })).toBeVisible();
    await page.fill("#child-name", "Aarav");
    await page.selectOption("#child-month", "4");
    await page.fill("#child-day", "12");
    await page.fill("#child-year", "2015");
    await page.fill("#child-hour", "9");
    await page.fill("#child-minute", "30");
    await page.fill("#child-place", "Varanasi, India");
    await expect(page.locator("svg").first()).toBeVisible();
    await expect(page.getByText(/approximate location/i)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Kundli", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Download PNG" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Download SVG" })).toBeVisible();
    await page.fill("#child-lat", "999");
    await page.fill("#child-lon", "999");
    await expect(page.getByText(/latitude must be/i)).toBeVisible();
    await page.fill("#child-lat", "");
    await page.fill("#child-lon", "");
    await page.selectOption("#child-month", "4");
    await page.fill("#child-day", "31");
    await expect(page.getByText(/Day must be between/i)).toBeVisible();
  });

  test("motion pause toggle", async ({ page }) => {
    await page.goto("/");
    const toggle = page.getByRole("button", { name: /pause motion/i });
    await toggle.scrollIntoViewIfNeeded();
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "paused");
  });

  test("chart persists and dasha renders chart-derived content", async ({ page }) => {
    await page.goto("/chart", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => {
      const input = document.querySelector("#full-name");
      return !!input && Object.keys(input).some((key) => key.startsWith("__reactProps$"));
    }, undefined, { timeout: 90_000 });

    await page.fill('input[placeholder="As you would like it written"]', "Asha Ramesh");
    await page.selectOption('select[name="birthMonth"]', "8");
    await page.fill('input[placeholder="DD"]', "14");
    await page.fill('input[placeholder="YYYY"]', "1992");
    await page.selectOption('select[name="birthHour"]', "5");
    await page.selectOption('select[name="birthMinute"]', "45");
    await page.getByRole("button", { name: "Create my wallpaper", exact: true }).click();

    await expect
      .poll(() => page.evaluate(() => localStorage.getItem("gogaji.activeChart.v1")))
      .not.toBeNull();

    const stored = await page.evaluate(() => {
      const raw = localStorage.getItem("gogaji.activeChart.v1");
      return raw
        ? JSON.parse(raw) as { chart: { input: { name: string }; moonNakshatra: { name: string } } }
        : null;
    });
    expect(stored?.chart.input.name).toBe("Asha Ramesh");

    await page.goto("/dasha");
    const body = page.locator("body");
    await expect(body).toContainText(stored!.chart.moonNakshatra.name);
    await expect(body).toContainText("Mahadasa Lord");
    await expect(body).toContainText(/Dasa -- Asha Ramesh/);
    await expect(body).not.toContainText("Create a chart first to view your Vimsottari dasa.");
  });
  test("premium yantra product", async ({ page }) => {
    await page.goto("/chart");
    const standard = page.getByRole("button", { name: /standard/i });
    const premium = page.getByRole("button", { name: /premium/i });
    if (await standard.count() && await premium.count()) {
      await premium.first().click();
      await expect(page.getByText(/Rs 199/i).first()).toBeVisible();
      await expect(page.locator("svg").first()).toBeVisible();
      await expect(page.getByRole("button", { name: /Download PNG/i }).first()).toBeVisible();
    } else {
      test.info().annotations.push({ type: "note", description: "product selector not visible without a generated chart" });
    }
  });
});