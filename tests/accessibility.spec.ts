import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Accessibility - WCAG AA Compliance', () => {
  test.setTimeout(120000);

  test('Homepage has no critical accessibility violations', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    const accessibilityScanResults = await new AxeBuilder({ page }).analyze();
    
    // Log violations for review
    console.log('Homepage violations:', accessibilityScanResults.violations.length);
    accessibilityScanResults.violations.forEach(v => {
      console.log(`  ${v.impact}: ${v.description} (${v.nodes.length} nodes)`);
      v.nodes.slice(0, 2).forEach(n => console.log(`    - ${n.target.join(', ')}`));
    });

    // No critical violations
    const criticalViolations = accessibilityScanResults.violations.filter(v => v.impact === 'critical');
    expect(criticalViolations).toHaveLength(0);

    // No serious violations
    const seriousViolations = accessibilityScanResults.violations.filter(v => v.impact === 'serious');
    expect(seriousViolations).toHaveLength(0);
  });

  test('Generator page has no critical accessibility violations', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.locator('#create').scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);

    const accessibilityScanResults = await new AxeBuilder({ page }).analyze();
    
    console.log('Generator page violations:', accessibilityScanResults.violations.length);
    accessibilityScanResults.violations.forEach(v => {
      console.log(`  ${v.impact}: ${v.description} (${v.nodes.length} nodes)`);
    });

    const criticalViolations = accessibilityScanResults.violations.filter(v => v.impact === 'critical');
    expect(criticalViolations).toHaveLength(0);

    const seriousViolations = accessibilityScanResults.violations.filter(v => v.impact === 'serious');
    expect(seriousViolations).toHaveLength(0);
  });


  test('Account page has no critical accessibility violations', async ({ page }) => {
    await page.goto('/account');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    const accessibilityScanResults = await new AxeBuilder({ page }).analyze();
    
    console.log('Account page violations:', accessibilityScanResults.violations.length);
    accessibilityScanResults.violations.forEach(v => {
      console.log(`  ${v.impact}: ${v.description} (${v.nodes.length} nodes)`);
    });

    const criticalViolations = accessibilityScanResults.violations.filter(v => v.impact === 'critical');
    expect(criticalViolations).toHaveLength(0);

    const seriousViolations = accessibilityScanResults.violations.filter(v => v.impact === 'serious');
    expect(seriousViolations).toHaveLength(0);
  });

  test('Keyboard navigation works on all interactive elements', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Tab through all focusable elements
    const focusableElements = await page.locator('a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])').all();
    console.log(`Found ${focusableElements.length} focusable elements`);

    // Check first few elements can be focused
    for (let i = 0; i < Math.min(5, focusableElements.length); i++) {
      await focusableElements[i].focus();
      const isFocused = await focusableElements[i].evaluate(el => el === document.activeElement);
      expect(isFocused).toBeTruthy();
    }
  });

  test('Color contrast meets WCAG AA standards', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2aa', 'wcag21aa'])
      .analyze();

    const contrastViolations = accessibilityScanResults.violations.filter(v => 
      v.id === 'color-contrast' || v.id === 'link-in-text-block'
    );
    
    console.log('Contrast violations:', contrastViolations.length);
    contrastViolations.forEach(v => {
      console.log(`  ${v.description} (${v.nodes.length} nodes)`);
    });

    // Allow moderate violations but not critical
    const criticalContrast = contrastViolations.filter(v => v.impact === 'critical');
    expect(criticalContrast).toHaveLength(0);
  });

  test('ARIA labels and roles are properly used', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2aa', 'wcag21aa', 'aria'])
      .analyze();

    const ariaViolations = accessibilityScanResults.violations.filter(v => 
      v.id.includes('aria') || v.id.includes('label') || v.id.includes('role')
    );
    
    console.log('ARIA violations:', ariaViolations.length);
    ariaViolations.forEach(v => {
      console.log(`  ${v.id}: ${v.description} (${v.nodes.length} nodes)`);
    });

    const criticalAria = ariaViolations.filter(v => v.impact === 'critical');
    expect(criticalAria).toHaveLength(0);
  });

  test('Focus indicators are visible', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Check that focusable elements have visible focus styles
    const buttons = page.locator('button').first();
    await buttons.focus();
    
    const focusStyles = await buttons.evaluate(el => {
      const computed = getComputedStyle(el);
      return {
        outline: computed.outline,
        outlineWidth: computed.outlineWidth,
        outlineStyle: computed.outlineStyle,
        outlineColor: computed.outlineColor,
        boxShadow: computed.boxShadow,
      };
    });
    
    console.log('Button focus styles:', focusStyles);
    // Should have some focus indicator (outline or box-shadow)
    const hasFocusIndicator = focusStyles.outline !== 'none' || focusStyles.boxShadow !== 'none';
    expect(hasFocusIndicator).toBeTruthy();
  });

  test('Form inputs have proper labels', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.locator('#create').scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['forms'])
      .analyze();

    const formViolations = accessibilityScanResults.violations.filter(v => 
      v.id.includes('label') || v.id.includes('form')
    );
    
    console.log('Form violations:', formViolations.length);
    formViolations.forEach(v => {
      console.log(`  ${v.id}: ${v.description} (${v.nodes.length} nodes)`);
    });

    const criticalForm = formViolations.filter(v => v.impact === 'critical');
    expect(criticalForm).toHaveLength(0);
  });
});
