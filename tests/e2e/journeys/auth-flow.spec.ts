import { test, expect } from "@playwright/test";
import { waitForHydrated } from "../helpers";

const EMAIL = `e2e-auth-${Date.now()}@example.com`;
const PASSWORD = "AuthTest12345!";

test.describe("Auth journey", () => {
  test("sign up, verify session, sign out, sign in again", async ({ page }) => {
    await page.goto("/account");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, "#email");

    // Sign up.
    await page.getByRole("button", { name: "Create account" }).click();
    await page.locator("#email").fill(EMAIL);
    await page.locator("#password").fill(PASSWORD);
    await page.locator("#confirmPassword").fill(PASSWORD);
    await page.locator("button[type=submit]").click();
    await expect(page.locator("text=Signed in as")).toBeVisible({ timeout: 20000 });
    await expect(page.locator("text=" + EMAIL)).toBeVisible();

    // Session persists server-side.
    const session = await page.request.post("/api/auth/session", {});
    const json = await session.json() as { loggedIn?: boolean };
    expect(json.loggedIn).toBe(true);

    // Sign out.
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.locator("button[type=submit]")).toContainText("Sign in", { timeout: 15000 });

    // Sign in again.
    await page.locator("#email").fill(EMAIL);
    await page.locator("#password").fill(PASSWORD);
    await page.locator("button[type=submit]").click();
    await expect(page.locator("text=Signed in as")).toBeVisible({ timeout: 15000 });
    await expect(page.locator("text=" + EMAIL)).toBeVisible();
  });

  test("weak password is rejected during sign up", async ({ page }) => {
    await page.goto("/account");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, "#email");

    await page.getByRole("button", { name: "Create account" }).click();
    await page.locator("#email").fill(`weak-${Date.now()}@example.com`);
    await page.locator("#password").fill("short");
    await page.locator("#confirmPassword").fill("short");
    await page.locator("button[type=submit]").click();
    await expect(page.getByRole("alert")).toContainText("at least 8 characters", { timeout: 10000 });
  });
});
