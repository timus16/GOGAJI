import { test, expect } from '@playwright/test';

test.describe('Place Label Fix', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('text=Loading Generator...', { state: 'hidden', timeout: 60000 });
    await page.waitForSelector('text=Your birth details', { timeout: 30000 });
    
    await page.fill('input[placeholder="As you would like it written"]', 'Test User');
    await page.selectOption('select[name="birthMonth"]', '1');
    await page.fill('input[placeholder="DD"]', '15');
    await page.fill('input[placeholder="YYYY"]', '1990');
    await page.selectOption('select[name="birthHour"]', '10');
    await page.selectOption('select[name="birthMinute"]', '30');
  });

  test('Type Mumbai - label shows Mumbai but coords still New Delhi', async ({ page }) => {
    await page.fill('input[placeholder="City, e.g. New Delhi"]', 'Mumbai');
    await page.waitForTimeout(2000);
    
    const placeInput = page.locator('input[placeholder="City, e.g. New Delhi"]');
    const placeValue = await placeInput.inputValue();
    console.log('Place input value:', placeValue);
    expect(placeValue).toBe('Mumbai');
    
    const currentPlace = await page.locator('text=New Delhi').innerText();
    console.log('Current place display:', currentPlace);
    expect(currentPlace).toContain('New Delhi');
    expect(currentPlace).toContain('28.6139');
    
    await page.screenshot({ path: 'test-results/before-select.png', fullPage: true });
  });

  test('Select Mumbai - wallpaper shows Mumbai not New Delhi', async ({ page }) => {
    await page.fill('input[placeholder="City, e.g. New Delhi"]', 'Mumbai');
    await page.waitForTimeout(2000);
    
    await page.locator('text=Mumbai, Maharashtra').first().click();
    await page.waitForTimeout(500);
    
    // Use the paragraph that shows the current place (has the coordinates)
    const currentPlace = await page.locator('p:has-text("Mumbai, Maharashtra, India")').innerText();
    console.log('After selection:', currentPlace);
    expect(currentPlace).toContain('Mumbai');
    expect(currentPlace).toContain('19.0728');
    
    await page.click('button:has-text("Create my wallpaper")');
    await page.waitForSelector('text=Download phone PNG', { timeout: 60000 });
    
    const wallpaperText = await page.locator('body').innerText();
    console.log('Wallpaper:', wallpaperText.substring(0, 2000));
    expect(wallpaperText).toContain('Mumbai');
    expect(wallpaperText).not.toContain('New Delhi');
    
    await page.screenshot({ path: 'test-results/after-select.png', fullPage: true });
  });

  test('Manual entry - custom label in wallpaper', async ({ page }) => {
    await page.click('text=search not working');
    await page.waitForTimeout(500);
    
    const coords = page.locator('input[type="number"][step="any"]');
    await coords.nth(0).fill('19.0760');
    await coords.nth(1).fill('72.8777');
    
    const placeLabel = page.locator('input[class*="col-span-2"]');
    await placeLabel.fill('My Custom Mumbai');
    
    await page.locator('select').filter({ has: page.locator('option[value="Asia/Kolkata"]') }).selectOption('Asia/Kolkata');
    
    await page.click('body');
    await page.waitForTimeout(500);
    
    await page.click('button:has-text("Create my wallpaper")');
    await page.waitForSelector('text=Download phone PNG', { timeout: 60000 });
    
    const wallpaperText = await page.locator('body').innerText();
    console.log('Wallpaper manual:', wallpaperText.substring(0, 2000));
    expect(wallpaperText).toContain('My Custom Mumbai');
    
    await page.screenshot({ path: 'test-results/manual-entry.png', fullPage: true });
  });
});
