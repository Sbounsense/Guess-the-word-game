import { test, expect } from '@playwright/test'

// ── Login page ────────────────────────────────────────────────────────────────

test('login page renders without crash', async ({ page }) => {
  await page.goto('/')
  await expect(page).not.toHaveURL(/error/)
  await expect(page.locator('h1, [class*="title"]').first()).toBeVisible()
})

test('login page shows sign-in and create-account tabs', async ({ page }) => {
  await page.goto('/')
  // Two Sign In elements exist (tab + submit button) — scope to the tab strip
  await expect(page.getByRole('button', { name: /sign in/i }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /create account/i }).first()).toBeVisible()
})

test('language toggle switches between EN and RU', async ({ page }) => {
  await page.goto('/')
  const toggle = page.getByRole('button', { name: /RU|EN/i }).first()
  await expect(toggle).toBeVisible()
  const before = await toggle.textContent()
  await toggle.click()
  const after = await toggle.textContent()
  expect(before).not.toBe(after)
})

test('login form stays on login page on empty submission', async ({ page }) => {
  await page.goto('/')
  // The app router redirects / → /login
  await page.waitForURL(/login/)
  await page.getByRole('button', { name: /sign in/i }).first().click()
  await page.keyboard.press('Enter')
  // HTML5 required validation prevents submit — URL stays on /login
  await expect(page).toHaveURL(/login/)
})

test('signup form shows validation error for name too long', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /create account/i }).first().click()
  // Name > 100 chars is caught only by React (no maxLength on the input)
  const longName = 'A'.repeat(101)
  await page.locator('input[autocomplete="name"]').fill(longName)
  await page.locator('input[type="email"]').fill('test@example.com')
  await page.locator('input[autocomplete="new-password"]').first().fill('password123')
  await page.locator('input[autocomplete="new-password"]').nth(1).fill('password123')
  await page.getByRole('button', { name: /create account/i }).last().click()
  // React sets error state — CSS module class contains "error"
  const error = page.locator('[class*="error"]')
  await expect(error).toBeVisible()
  await expect(error).not.toBeEmpty()
})

test('signup form shows error for mismatched passwords', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /create account/i }).first().click()
  await page.locator('input[autocomplete="name"]').fill('Test User')
  await page.locator('input[type="email"]').fill('test@example.com')
  await page.locator('input[autocomplete="new-password"]').first().fill('password123')
  await page.locator('input[autocomplete="new-password"]').nth(1).fill('different123')
  await page.getByRole('button', { name: /create account/i }).last().click()
  const error = page.locator('[class*="error"]')
  await expect(error).toBeVisible()
})

test('forgot password link shows reset form', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /forgot password/i }).click()
  await expect(page.locator('input[type="email"]')).toBeVisible()
  await expect(page.getByRole('button', { name: /back to sign in/i })).toBeVisible()
})

test('back to sign in from forgot password works', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /forgot password/i }).click()
  await page.getByRole('button', { name: /back to sign in/i }).click()
  await expect(page.getByRole('button', { name: /forgot password/i })).toBeVisible()
})

// ── Protected routes redirect ─────────────────────────────────────────────────

test('/student redirects to /login when not authenticated', async ({ page }) => {
  await page.goto('/student')
  await expect(page).toHaveURL(/login/)
})

test('/teacher redirects to /login when not authenticated', async ({ page }) => {
  await page.goto('/teacher')
  await expect(page).toHaveURL(/login/)
})

test('/admin redirects to /login when not authenticated', async ({ page }) => {
  await page.goto('/admin')
  await expect(page).toHaveURL(/login/)
})

// ── Translation system ────────────────────────────────────────────────────────

test('switching to Russian shows Cyrillic text', async ({ page }) => {
  await page.goto('/')
  // Find and click the RU toggle
  const toggle = page.getByRole('button', { name: /🇷🇺 RU/i })
  await toggle.click()
  // The page should now show Russian text — check for Cyrillic characters
  const bodyText = await page.locator('body').textContent()
  const hasCyrillic = /[А-Яа-яЁё]/.test(bodyText)
  expect(hasCyrillic).toBe(true)
})

test('language preference persists after reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /🇷🇺 RU/i }).click()
  await page.reload()
  const bodyText = await page.locator('body').textContent()
  expect(/[А-Яа-яЁё]/.test(bodyText)).toBe(true)
  // Clean up: switch back
  await page.getByRole('button', { name: /🇬🇧 EN/i }).click()
})

// ── No runtime errors ─────────────────────────────────────────────────────────

test('no uncaught JS errors on login page', async ({ page }) => {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  // Filter out expected Supabase/network errors from missing env vars
  const fatal = errors.filter(e =>
    !e.includes('supabase') &&
    !e.includes('fetch') &&
    !e.includes('network') &&
    !e.includes('VITE_') &&
    !e.includes('ERR_')
  )
  expect(fatal).toHaveLength(0)
})
