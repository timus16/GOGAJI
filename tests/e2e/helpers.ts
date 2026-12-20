import { type Page } from "@playwright/test";

/** Wait until the given selector is present and hydrated by React. */
export const waitForHydrated = async (page: Page, selector: string): Promise<void> => {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      return Boolean(el && Object.keys(el as unknown as Record<string, unknown>).some((k) => k.startsWith("__reactProps$")));
    },
    selector,
    { timeout: 90_000 },
  );
};
