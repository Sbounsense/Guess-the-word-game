// Reproduces "practice decks don't work" with a fully mocked Supabase layer.
// No request reaches production: every supabase.co call is intercepted.
import { test, expect } from '@playwright/test'

const SUPA = 'https://cuhswqfmqmmrapuzkcea.supabase.co'
const REF = 'cuhswqfmqmmrapuzkcea'
const USER_ID = '11111111-2222-3333-4444-555555555555'

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url')
const fakeJwt = b64({ alg: 'HS256', typ: 'JWT' }) + '.' +
  b64({ sub: USER_ID, role: 'authenticated', exp: 9999999999 }) + '.sig'

const profile = { id: USER_ID, name: 'Test Student', role: 'student', active: true, avatarColor: '#7C5CFC', createdAt: new Date().toISOString() }
const deck = {
  id: 'deck1', title: 'Animals', createdBy: 'teacher1', subjectId: null, language: 'en',
  cards: [
    { term: 'cat', definition: 'a small domesticated feline' },
    { term: 'dog', definition: 'a loyal four-legged companion' },
    { term: 'owl', definition: 'a nocturnal bird of prey' },
    { term: 'fox', definition: 'a cunning red wild canine' },
  ],
}

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

test('practice deck: mode select renders and starting a game works', async ({ page }) => {
  const consoleErrors = []
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', e => consoleErrors.push('PAGEERROR: ' + e.message))

  // Intercept ALL Supabase traffic
  await page.route(`${SUPA}/**`, async (route) => {
    const url = new URL(route.request().url())
    const accept = route.request().headers()['accept'] || ''
    const wantsObject = accept.includes('vnd.pgrst.object')
    const method = route.request().method()

    if (url.pathname.startsWith('/auth/v1/user')) {
      return route.fulfill({ json: { id: USER_ID, aud: 'authenticated', role: 'authenticated', email: 'test@example.com' } })
    }
    if (url.pathname.startsWith('/auth/v1/token')) {
      return route.fulfill({ json: {
        access_token: fakeJwt, token_type: 'bearer', expires_in: 3600,
        expires_at: 9999999999, refresh_token: 'fake-refresh',
        user: { id: USER_ID, aud: 'authenticated', role: 'authenticated', email: 'test@example.com' },
      } })
    }
    if (url.pathname.startsWith('/auth/v1/')) return route.fulfill({ json: {} })
    if (url.pathname.startsWith('/realtime/')) return route.abort()

    if (url.pathname.startsWith('/rest/v1/')) {
      if (method !== 'GET') return route.fulfill({ status: 201, json: [] })
      const table = url.pathname.replace('/rest/v1/', '')
      let data = []
      if (table === 'profiles') data = [profile]
      if (table === 'decks') data = [deck]
      if (wantsObject) {
        return route.fulfill({ json: data[0] ?? null, status: data[0] ? 200 : 406 })
      }
      return route.fulfill({ json: data })
    }
    return route.fulfill({ json: {} })
  })

  // Seed the supabase-js session before any app code runs
  await page.addInitScript(([key, session]) => {
    window.localStorage.setItem(key, JSON.stringify(session))
  }, [`sb-${REF}-auth-token`, {
    access_token: fakeJwt, token_type: 'bearer', expires_in: 3600,
    expires_at: 9999999999, refresh_token: 'fake-refresh',
    user: { id: USER_ID, aud: 'authenticated', role: 'authenticated', email: 'test@example.com' },
  }])

  const base = process.env.REPRO_BASE || ''
  await page.goto(`${base}/study/deck1?from=/student`)
  await page.waitForTimeout(2500)
  await page.screenshot({ path: 'test-results/repro-1-mode-select.png', fullPage: true })

  console.log('URL after load:', page.url())
  console.log('Console errors so far:', JSON.stringify(consoleErrors, null, 2))

  // Mode select should show the deck
  await expect(page.getByText('Animals')).toBeVisible({ timeout: 5000 })

  // Click the Quiz mode card
  await page.getByRole('button', { name: /Quiz/ }).click()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: 'test-results/repro-2-after-click.png', fullPage: true })

  console.log('Console errors after click:', JSON.stringify(consoleErrors, null, 2))

  // The quiz should now show the first question (a card definition)
  const inGame = await page.getByText(/feline|companion|bird of prey|wild canine/).isVisible().catch(() => false)
  console.log('Game visible after clicking Quiz:', inGame)
  expect(inGame).toBe(true)

  // ── Play a full round ──
  const checkBtn = page.getByRole('button', { name: /check|Проверить/i })
  console.log('Check button visible:', await checkBtn.isVisible().catch(() => false))
  console.log('Check button disabled before selecting:', await checkBtn.isDisabled().catch(() => 'n/a'))

  // Click the first answer option (buttons whose class is the CSS-module "option")
  await page.locator('button[class*="option"]').first().click()
  await page.screenshot({ path: 'test-results/repro-3-selected.png', fullPage: true })
  console.log('Check button disabled after selecting:', await checkBtn.isDisabled().catch(() => 'n/a'))

  await checkBtn.click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'test-results/repro-4-checked.png', fullPage: true })

  const contBtn = page.getByRole('button', { name: /continue|finish|Дальше|Завершить/i })
  console.log('Continue/Finish visible after check:', await contBtn.isVisible().catch(() => false))
  await contBtn.click()
  await page.waitForTimeout(500)
  console.log('Console errors after full round:', JSON.stringify(consoleErrors, null, 2))
})
