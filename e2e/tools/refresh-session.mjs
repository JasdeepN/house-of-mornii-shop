#!/usr/bin/env node
// Refreshes the saved Customer session that the dev-only end-to-end journeys use.
//   npm run e2e:session               saves E2E_CUSTOMER_SESSION to .env.e2e.local
//   npm run e2e:session -- --github   also stores it as the GitHub "dev" environment secret
//   npm run e2e:session -- --headed   shows the browser, so you can see and pass any check Shopify shows
// Shopify emails a one-time code to the test Customer. When the E2E mailbox Worker
// is set up (wrangler.e2e-mailbox.toml), the code is read from its KV through your
// Wrangler login and nothing needs typing; otherwise, or if no code arrives within
// 3 minutes, type it here within 10 minutes (the customer-session Worker's sign-in window).
import { chromium } from '@playwright/test'
import { createInterface } from 'node:readline/promises'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const BASE = 'https://dev.houseofmornii.com'
const EMAIL = 'hom-e2e@notify.houseofmornii.com'
const ENV_FILE = '.env.e2e.local'
const COOKIE = 'hom_customer_session'
const MAILBOX_CONFIG = 'wrangler.e2e-mailbox.toml'
const MAILBOX_WAIT_MS = 3 * 60_000

/** The mailbox Worker's KV namespace id, or null when it is not set up yet. */
function mailboxNamespaceId() {
  if (!existsSync(MAILBOX_CONFIG)) return null
  const id = readFileSync(MAILBOX_CONFIG, 'utf8').match(/binding = "CODES"\s*\nid = "([^"]+)"/)?.[1]
  return id && id !== 'SET_ME' ? id : null
}

/** Polls the mailbox for a code that arrived after `since`; null if none comes in time. */
async function codeFromMailbox(since) {
  const id = mailboxNamespaceId()
  if (!id) return null
  console.log(`Waiting up to 3 minutes for the code to reach ${EMAIL}...`)
  const deadline = Date.now() + MAILBOX_WAIT_MS
  while (Date.now() < deadline) {
    const out = spawnSync('npx', ['--yes', 'wrangler@4', 'kv', 'key', 'get', 'latest-code', '--namespace-id', id, '--remote'], {
      encoding: 'utf8',
    })
    if (out.status !== 0) {
      console.log('Could not read the mailbox (is Wrangler signed in? `npx wrangler login`).')
      return null
    }
    try {
      const stored = JSON.parse(out.stdout.trim())
      if (/^\d{6}$/.test(stored.code) && Date.parse(stored.receivedAt) >= since) return stored.code
    } catch {
      // No code yet ("Value not found"), keep waiting.
    }
    await new Promise((resolve) => setTimeout(resolve, 5_000))
  }
  console.log('No code reached the mailbox in time.')
  return null
}

const HEADED = process.argv.includes('--headed')
const FAILURE_SHOT = 'test-results/e2e-session-failure.png'
// The same Email field the signed-out sign-in journey looks for on Shopify's page.
const EMAIL_FIELD = 'input[type="email"]:visible, input[name="email"]:visible, input[autocomplete="email"]:visible'

const browser = await chromium.launch({ headless: !HEADED })
let page
try {
  const context = await browser.newContext()
  page = await context.newPage()
  page.setDefaultTimeout(30_000)

  await page.goto(`${BASE}/api/customer/sign-in?return_to=%2Faccount&login_hint=${encodeURIComponent(EMAIL)}`)
  // A headed run leaves time to pass a check by hand.
  const email = page.locator(EMAIL_FIELD).first()
  await email.waitFor({ timeout: HEADED ? 5 * 60_000 : 60_000 })
  if (!(await email.inputValue())) await email.fill(EMAIL)
  // Allow for clock skew between this machine and Cloudflare.
  const requestedAt = Date.now() - 30_000
  await email.press('Enter')

  let code = await codeFromMailbox(requestedAt)
  if (!code) {
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    code = (await rl.question(`Shopify is emailing a 6-digit code to ${EMAIL}. Enter it within 10 minutes: `)).trim()
    rl.close()
  }
  if (!/^\d{6}$/.test(code)) throw new Error('Expected a 6-digit code')

  const boxes = page.locator('input:visible')
  await boxes.first().waitFor()
  if ((await boxes.count()) >= 6) {
    for (let i = 0; i < 6; i++) await boxes.nth(i).fill(code[i])
  } else {
    await boxes.first().fill(code)
    await boxes.first().press('Enter')
  }
  // Shopify may show a bot check after the code; a headed run leaves time to pass it by hand.
  await page.waitForURL((url) => url.origin === BASE, { timeout: HEADED ? 5 * 60_000 : 60_000 })

  const session = await page.evaluate(async () => (await fetch('/api/customer/session', { credentials: 'same-origin' })).status)
  if (session !== 200) throw new Error(`Signed in at Shopify, but ${BASE} reports no session (status ${session}). Start again.`)
  const cookie = (await context.cookies(BASE)).find((c) => c.name === COOKIE)
  if (!cookie) throw new Error(`No ${COOKIE} cookie after signing in`)

  const lines = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, 'utf8').split('\n') : []
  const at = lines.findIndex((l) => l.startsWith('E2E_CUSTOMER_SESSION='))
  if (at >= 0) lines[at] = `E2E_CUSTOMER_SESSION=${cookie.value}`
  else lines.push(`E2E_CUSTOMER_SESSION=${cookie.value}`)
  writeFileSync(ENV_FILE, lines.join('\n'), { mode: 0o600 })
  console.log(`Saved the session to ${ENV_FILE} (valid until ${new Date(cookie.expires * 1000).toISOString().slice(0, 10)}, renewed by every run).`)

  if (process.argv.includes('--github')) {
    const result = spawnSync('gh', ['secret', 'set', 'E2E_CUSTOMER_SESSION', '--env', 'dev'], { input: cookie.value, stdio: ['pipe', 'inherit', 'inherit'] })
    if (result.status !== 0) throw new Error('gh secret set failed')
    console.log('Stored it as the GitHub "dev" environment secret E2E_CUSTOMER_SESSION.')
  }
} catch (error) {
  if (page) {
    console.error(`Stopped on ${page.url()} (page title: "${await page.title().catch(() => '')}").`)
    await page.screenshot({ path: FAILURE_SHOT, fullPage: true }).then(
      () => console.error(`Saved a picture of that page to ${FAILURE_SHOT}.`),
      () => {},
    )
    if (!HEADED) console.error('To watch the sign-in and pass any check yourself, run it again with --headed.')
  }
  throw error
} finally {
  await browser.close()
}
