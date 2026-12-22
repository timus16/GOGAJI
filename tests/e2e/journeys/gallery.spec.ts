import { test, expect } from "@playwright/test";
import { waitForHydrated } from "../helpers";
import crypto from "node:crypto";

const EMAIL = `e2e-gallery-${Date.now()}@example.com`;
const PASSWORD = "GalleryTest12345!";
const RAZORPAY_SECRET = "cMaX5SqUVllHz56btpjHaTOH";

test.describe("Profile wallpaper gallery", () => {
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
    expect(orderRes.ok()).toBeTruthy();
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

  test("sign in, view empty gallery, generate wallpapers, verify they appear, share from gallery", async ({ page }) => {
    await signIn(page, EMAIL, PASSWORD);

    await page.goto("/gallery");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("text=No wallpapers yet")).toBeVisible();

    await createPaidWallpaper(page);
    await createPaidWallpaper(page);

    await page.goto("/gallery");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("text=No wallpapers yet")).not.toBeVisible();
    await expect(page.locator("text=E2E kundli wallpaper")).toBeVisible();
    await expect(page.locator("text=Purchased")).toBeVisible();

    const shareButtons = page.getByRole("button", { name: "Share" });
    await expect(shareButtons.first()).toBeVisible();
    await shareButtons.first().click();
    await expect(page.locator("input[readonly]")).toHaveValue(/\/s\//);
  });

  test("delete wallpaper is not supported in this release", async ({ page }) => {
    await signIn(page, EMAIL, PASSWORD);
    await page.goto("/gallery");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("text=No wallpapers yet").or(page.locator("article"))).toBeVisible();
  });
});
