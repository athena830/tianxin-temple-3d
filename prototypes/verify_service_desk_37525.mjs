import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport })
    await page.goto('http://127.0.0.1:5212/?owner=1', { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.locator('[data-act=begin]').click({ timeout: 90000 })
    await page.locator('[data-act=enter]').click()
    await page.waitForFunction(() => !!window.__game?.ui, null, { timeout: 60000 })
    await page.evaluate(() => window.__game.ui.openMarketPanel('service-desk'))
    const wrap = page.locator('.market-panel-wrap')
    await wrap.waitFor({ state: 'visible' })
    await page.screenshot({ path: `prototypes/service_desk_37530_${name}.png` })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${name} horizontal overflow`)
    const memo = page.locator('.ro-memo-input')
    await memo.fill('測試備忘')
    await page.locator('[data-act=service-memo-save]').click()
    assert.equal(await page.evaluate(() => localStorage.getItem('tianxin.service-desk.memo.v1')), '測試備忘')
    for (const venue of ['birth-chart-hall', 'card-house', 'moon-meditation', 'chess-guide', 'life-numerology']) {
      await page.evaluate(() => window.__game.ui.openMarketPanel('service-desk'))
      await page.locator(`[data-act=market-open-venue][data-market-target="${venue}"]`).click()
      await page.waitForFunction(v => window.__game.ui.currentMarketVenue === v, venue)
      assert.equal(await page.locator('.market-panel-wrap.is-service-desk-active').count(), 0)
      await page.waitForTimeout(1500)
    }
    await page.evaluate(() => window.__game.ui.openMarketPanel('service-desk'))
    await page.locator('[data-act=market-panel-close]').first().click()
    assert.equal(await wrap.isHidden(), true)
    console.log(`${name}: 五個入口、備忘儲存、關閉及寬度通過`)
    await page.close()
  }
} finally { await browser.close() }
