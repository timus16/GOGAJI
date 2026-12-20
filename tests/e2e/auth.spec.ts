import { test, expect } from "@playwright/test";
import { waitForHydrated } from "./helpers";

const EMAIL = `e2e-${Date.now()}@example.com`;
const PASSWORD = "E2eTest12345!";

test.describe("Auth journey", () => {
  test("sign up, session check, sign out, sign in", async ({ page }) => {
    await page.goto("/account");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, "#email");

    // Sign up
    await page.getByRole("button", { name: "Create account" }).click();
    await page.locator("#email").fill(EMAIL);
    await page.locator("#password").fill(PASSWORD);
    await page.locator("#confirmPassword").fill(PASSWORD);
    await page.locator("button[type=submit]").click();
    await expect(page.locator("text=Signed in as")).toBeVisible({ timeout: 20000 });

    // Session check
    await expect(page.locator("text=" + EMAIL)).toBeVisible();

    // Sign out
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.locator("button[type=submit]")).toContainText("Sign in", { timeout: 15000 });

    // Sign in again
    await page.locator("#email").fill(EMAIL);
    await page.locator("#password").fill(PASSWORD);
    await page.locator("button[type=submit]").click();
    await expect(page.locator("text=Signed in as")).toBeVisible({ timeout: 15000 });
    await expect(page.locator("text=" + EMAIL)).toBeVisible();
  });
});
