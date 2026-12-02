import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await page.goto('http://127.0.0.1:5212/?owner=1', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.locator('[data-act=begin]').click({ timeout: 90000 })
  await page.locator('[data-act=enter]').click()
  await page.waitForFunction(() => !!window.__game?.ui, null, { timeout: 60000 })
  await page.evaluate(() => window.__game.ui.openMarketPanel('life-numerology'))
  await page.locator('.market-panel-wrap.is-numerology-active').waitFor({ state: 'visible' })
  const background = await page.locator('.market-panel-wrap.is-numerology-active').evaluate(el => getComputedStyle(el).backgroundImage)
  assert.match(background, /numerology-mobile-temple/)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  await page.screenshot({ path: 'prototypes/numerology_mobile_37532.png' })
  console.log('mobile background and horizontal overflow checks passed')
} finally { await browser.close() }
