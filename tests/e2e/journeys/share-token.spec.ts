import { test, expect } from "@playwright/test";
import { waitForHydrated } from "../helpers";
import { readFileSync } from "node:fs";
import crypto from "node:crypto";
import { sql } from "@neondatabase/serverless";

const EMAIL = `e2e-share-${Date.now()}@example.com`;
const PASSWORD = "ShareTest12345!";

function envValue(name: string): string {
  const text = readFileSync(".env", "utf8");
  const m = text.match(new RegExp("^" + name + "=(.*)$", "m"));
  return m ? m[1].trim().replace(/^"|"$/g, "") : "";
}

const RAZORPAY_SECRET = envValue("RAZORPAY_KEY_SECRET");
let dbUrl = envValue("DATABASE_URL");
if (dbUrl) {
  const u = new URL(dbUrl);
  u.searchParams.delete("channel_binding");
  process.env.DATABASE_URL = u.toString();
}

test.describe("Share token journey", () => {
  async function signIn(page: any, email: string, password: string) {
    await page.goto("/account");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, "#email");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.locator("#confirmPassword").fill(password);
    await page.locator("button[type=submit]").click();
    await expect(page.locator("text=Signed in as")).toBeVisible({ timeout: 20000 });
  }

  async function currentUserId(page: any): Promise<string> {
    const res = await page.request.post("/api/auth/session", {});
    const json = await res.json() as { loggedIn?: boolean; id?: string };
    expect(json.loggedIn).toBe(true);
    return json.id!;
  }

  async function createPaidWallpaper(page: any): Promise<string> {
    const userId = await currentUserId(page);
    const wallpaperData = {
      wallpaperPrompt: "E2E kundli wallpaper",
      chartSummary: "Moon nakshatra Ashwini pada 1.",
      conditions: "none detected",
      reading: "A gracious reading for the querent.",
      image: { dataUrl: "data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%3E%3C/svg%3E", mime: "image/svg+xml", width: 1080, height: 1920 },
      presetId: "standard",
      focusAreas: ["career"],
    };
    const orderRes = await page.request.post("/api/payment/create-order", {
      data: { wallpaperData, deviceId: "e2e-device", sku: "standard" },
    });
    expect(orderRes.ok(), "create-order should succeed (Razorpay configured)").toBeTruthy();
    const order = await orderRes.json() as { orderId?: string; order_id?: string; amount?: number; wallpaperToken?: string };
    const wallpaperToken = order.wallpaperToken || order.wallpaper_id;
    const orderId = order.orderId || order.order_id;
    const amount = order.amount ?? 10100;
    expect(wallpaperToken).toBeTruthy();
    expect(orderId).toBeTruthy();

    // Simulate a Razorpay payment.captured webhook to mark the wallpaper paid.
    const now = Date.now();
    const payload = {
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_e2e_" + now,
            order_id: orderId,
            amount: amount,
            currency: "INR",
            status: "captured",
            notes: { wallpaper_token: wallpaperToken, user_id: userId, sku: "standard" },
          },
        },
      },
    };
    const body = JSON.stringify(payload);
    const signature = crypto.createHmac("sha256", RAZORPAY_SECRET).update(body).digest("hex");
    const hook = await page.request.post("/api/payment/webhook", {
      data: body,
      headers: { "Content-Type": "application/json", "x-razorpay-signature": signature },
    });
    expect(hook.status()).toBe(200);
    return wallpaperToken;
  }

  test("sign in, generate + pay, create share token, verify public access with no PII and 7-day expiry", async ({ page, browser }) => {
    expect(RAZORPAY_SECRET).toBeTruthy("RAZORPAY_KEY_SECRET must be set for webhook signing");

    await signIn(page, EMAIL, PASSWORD);

    // Generate a wallpaper on the client (deterministic chart), then pay for it.
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, "#full-name");
    await page.locator("#full-name").fill("Share User");
    await page.locator("#birth-date").selectOption("8");
    await page.locator("#birth-day").fill("15");
    await page.locator("#birth-year").fill("1990");
    await page.locator("#birth-time").selectOption("10");
    await page.locator("#birth-minute").selectOption("30");
    await page.locator('div[role="group"][aria-label="AM or PM"]').getByRole("button", { name: "AM" }).click();
    await page.locator("button[type=submit]").click();
    await expect(page.locator('svg[viewBox="0 0 1170 2532"]')).toBeVisible({ timeout: 30000 });

    const wallpaperToken = await createPaidWallpaper(page);

    // Create share token (authenticated).
    const shareRes = await page.request.post("/api/share/create", {
      data: { wallpaperId: wallpaperToken },
    });
    expect(shareRes.ok()).toBeTruthy();
    const share = await shareRes.json() as { ok?: boolean; token?: string; url?: string };
    expect(share.ok).toBe(true);
    expect(share.token).toBeTruthy();
    expect(share.url).toMatch(/^\/s\//);

    // Share URL works publicly (no auth): fresh context without cookies.
    const publicContext = await browser.newContext();
    try {
      const publicRes = await publicContext.request.get(share.url!);
      expect(publicRes.status()).toBe(200);
      const publicJson = await publicRes.json() as { id?: string; wallpaperPrompt?: string; shareUrl?: string; email?: string };
      expect(publicJson.id).toBeTruthy();
      const payloadText = JSON.stringify(publicJson);
      expect(payloadText).not.toContain(EMAIL);
      expect(payloadText).not.toContain(PASSWORD);
    } finally {
      await publicContext.close();
    }

    // 7-day expiry: the share_tokens row expires roughly one week from now.
    const rows = await sql`SELECT expires_at FROM share_tokens WHERE token = ${share.token}`;
    expect(rows.length).toBeGreaterThan(0);
    const expiresAt = new Date(String(rows[0].expires_at)).getTime();
    const now = Date.now();
    const sixDays = 6 * 24 * 60 * 60 * 1000;
    const eightDays = 8 * 24 * 60 * 60 * 1000;
    expect(expiresAt - now).toBeGreaterThanOrEqual(sixDays);
    expect(expiresAt - now).toBeLessThanOrEqual(eightDays);
  });
});
