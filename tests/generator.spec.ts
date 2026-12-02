import { test, expect } from '@playwright/test';

test.describe('Generator Flow', () => {
  test('should load generator page and create wallpaper', async ({ page }) => {
    // Navigate to home page
    await page.goto('/');
    
    // Wait for loading to complete and generator to mount
    // First wait for Suspense fallback to disappear (lazy component loading)
    await page.waitForSelector('text=Loading Generator...', { state: 'hidden', timeout: 60000 });
    await page.waitForSelector('text=Your birth details', { timeout: 30000 });
    
    // Fill in birth details
    await page.fill('input[placeholder="As you would like it written"]', 'Test User');
    await page.selectOption('select[name="birthMonth"]', '8');
    await page.fill('input[placeholder="DD"]', '15');
    await page.fill('input[placeholder="YYYY"]', '1990');
    await page.selectOption('select[name="birthHour"]', '10');
    await page.selectOption('select[name="birthMinute"]', '30');
    await page.fill('input[placeholder="City, e.g. New Delhi"]', 'New Delhi');
    
    // Wait for autocomplete results and select New Delhi
    await page.waitForTimeout(2000);
    await page.locator('text=New Delhi').first().click();
    
    // Click generate
    await page.click('button:has-text("Create my wallpaper")');
    
    // Wait for wallpaper to generate
    await page.waitForSelector('text=Download phone PNG', { timeout: 60000 });
    
    // Verify preview exists
    const preview = page.locator('svg').first();
    await expect(preview).toBeVisible();
    
    console.log('Generator flow completed successfully!');
  });
});
