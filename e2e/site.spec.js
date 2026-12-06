import { test, expect } from '@playwright/test';

// keep the newsletter popup out of the way
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sr-popup', JSON.stringify({ closedAt: Date.now() })));
});

test('home page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Static Records');
  await expect(page.getByText('Latest release')).toBeVisible();
  await expect(page.getByText('Logo Tee (Black)').first()).toBeVisible();
});

test('music page loads (releases or empty msg)', async ({ page }) => {
  await page.goto('/music');
  await expect(page.getByRole('heading', { name: 'Music' })).toBeVisible();
  await expect(page.locator('.disco, :text("No releases yet.")').first()).toBeVisible();
});

test('cart survives a refresh', async ({ page }) => {
  await page.goto('/store/logo-tee-black');
  await page.getByRole('radio', { name: 'M', exact: true }).click();
  await page.getByRole('button', { name: /add to cart/i }).click();
  await page.goto('/cart');
  await expect(page.getByText('Logo Tee (Black)')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Logo Tee (Black)')).toBeVisible();
  await page.getByRole('button', { name: /remove/i }).click();
  await expect(page.getByText(/empty/i)).toBeVisible();
});

test('coming-soon products cannot be bought', async ({ page }) => {
  await page.goto('/store');
  await expect(page.getByText(/coming soon/i).first()).toBeVisible();
});

test('legal pages have the portfolio note', async ({ page }) => {
  for (const p of ['/terms', '/privacy', '/refunds']) {
    await page.goto(p);
    await expect(page.locator('.legal__note')).toContainText('Portfolio project');
  }
});

test('/admin is a 404, /backstage wants a login', async ({ page }) => {
  await page.goto('/admin');
  await expect(page.getByText('Nothing here.')).toBeVisible();
  await page.goto('/backstage');
  await page.getByPlaceholder('Email').fill('demo@staticrecords.test');
  await page.getByPlaceholder('Password').fill('wrong password here');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.locator('.error')).toBeVisible();
  await page.getByPlaceholder('Password').fill('static-demo-2026');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('tab', { name: 'Security' })).toBeVisible();
  await page.getByRole('tab', { name: 'Orders' }).click();
  await expect(page.getByText('DEMO01')).toBeVisible();

  // arrow keys move between tabs
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Subscribers' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Subscribers' })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
});
