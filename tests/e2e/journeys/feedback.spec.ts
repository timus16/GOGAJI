import { test, expect } from "@playwright/test";
import { waitForHydrated } from "../helpers";

const EMAIL = `e2e-feedback-${Date.now()}@example.com`;
const PASSWORD = "FeedbackTest12345!";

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

async function submitFeedbackUi(page: any, subject: string, message: string, rating = 5) {
  await page.goto("/feedback");
  await page.waitForLoadState("networkidle");
  await page.locator("#feedback-subject").fill(subject);
  await page.locator("#feedback-message").fill(message);
  await page.getByRole("radio", { name: String(rating) }).click();
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByRole("alert")).toContainText("Feedback received", { timeout: 20000 });
}

test.describe("Feedback and reviews", () => {
  test("submit feedback anonymously", async ({ page }) => {
    await submitFeedbackUi(page, "E2E anonymous subject", "E2E anonymous message body.", 5);
  });

  test("submit feedback while signed in", async ({ page }) => {
    await signIn(page, EMAIL, PASSWORD);
    await submitFeedbackUi(page, "E2E signed-in subject", "E2E signed-in message body.", 4);
  });

  test("submit a review and view public reviews list", async ({ page, request }) => {
    await signIn(page, EMAIL, PASSWORD);

    const reviewRes = await request.post("/api/reviews/submit", {
      data: { rating: 5, title: "E2E review title", body: "E2E review body text.", userName: "E2E Tester" },
    });
    expect(reviewRes.ok()).toBeTruthy();

    const listRes = await request.get("/api/reviews/list?approvedOnly=false");
    expect(listRes.ok()).toBeTruthy();
    const list = await listRes.json() as { reviews: unknown[]; total: number };
    expect(list.total).toBeGreaterThanOrEqual(1);
    expect(list.reviews.some((r: any) => r.title === "E2E review title")).toBeTruthy();
  });

  test("SSE stream emits real-time events", async ({ page }) => {
    const data = await page.evaluate(async () => {
      const evt = new EventSource("/api/feedback/stream");
      return new Promise<string>((resolve, reject) => {
        evt.onmessage = (e) => { evt.close(); resolve(e.data); };
        evt.onerror = () => { evt.close(); reject(new Error("SSE error")); };
        setTimeout(() => { evt.close(); reject(new Error("SSE timeout")); }, 15000);
      });
    });
    expect(data).toContain("hello");
  });
});
