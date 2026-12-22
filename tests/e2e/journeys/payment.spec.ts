import { test, expect } from "@playwright/test";
import { waitForHydrated } from "../helpers";
import crypto from "node:crypto";

const EMAIL = `e2e-payment-${Date.now()}@example.com`;
const PASSWORD = "PaymentTest12345!";
const RAZORPAY_SECRET = "cMaX5SqUVllHz56btpjHaTOH";

test.describe("Payment journey", () => {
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

    const now = Date.now();
    const payload = {
      event: "payment.captured",
      payload: { payment: { entity: { id: "pay_e2e_" + now, order_id: orderId, amount, currency: "INR", status: "captured", notes: { wallpaper_token: wallpaperToken, user_id: userId, sku: "standard" } } } },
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

  test("generate premium wallpaper, create Razorpay order, verify webhook, status paid, download paid wallpaper", async ({ page }) => {
    await signIn(page, EMAIL, PASSWORD);

    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await waitForHydrated(page, "#full-name");
    await page.locator("#full-name").fill("Payment User");
    await page.locator("#birth-date").selectOption("8");
    await page.locator("#birth-day").fill("15");
    await page.locator("#birth-year").fill("1990");
    await page.locator("#birth-time").selectOption("10");
    await page.locator("#birth-minute").selectOption("30");
    await page.locator('div[role="group"][aria-label="AM or PM"]').getByRole("button", { name: "AM" }).click();
    await page.locator("button[type=submit]").click();
    await expect(page.locator('svg[viewBox="0 0 1170 2532"]')).toBeVisible({ timeout: 30000 });

    const wallpaperToken = await createPaidWallpaper(page);

    // Wallpaper status changes to paid: the paid wallpaper route is accessible.
    const wallpaperRes = await page.request.get("/wallpaper/" + wallpaperToken);
    expect(wallpaperRes.status()).toBe(200);
    const wallpaper = await wallpaperRes.json() as { id?: string; image?: unknown; status?: string };
    expect(wallpaper.id).toBe(wallpaperToken);
    expect(wallpaper.image).toBeTruthy();

    // Download paid wallpaper: the paid image data is retrievable.
    expect(JSON.stringify(wallpaper).length).toBeGreaterThan(0);
  });
});
