import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { writeFileSync } from 'node:fs'

const browser = await chromium.launch({ channel: 'msedge', headless: true })
const results = {}
try {
  for (const scenario of ['model', 'fallback']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    if (scenario === 'fallback') await page.route('**/*tianxin-fairy-3d*.glb', route => route.abort())
    await page.goto('http://127.0.0.1:5212/?owner=1', { waitUntil: 'domcontentloaded', timeout: 90000 })
    await page.locator('[data-act=begin]').click({ timeout: 90000 })
    await page.locator('[data-act=enter]').click()
    await page.waitForFunction(() => !!window.__game?.game?.world, null, { timeout: 90000 })
    await page.evaluate(() => window.__game.game.teleportTo(-9.6, 30))
    if (scenario === 'model') await page.waitForFunction(() => !!window.__game.game.world.scene.getObjectByName('tianxin-fairy-3d'), null, { timeout: 60000 })
    else await page.waitForTimeout(4000)
    const state = await page.evaluate(() => {
      const g = window.__game.game
      return { model: !!g.world.scene.getObjectByName('tianxin-fairy-3d'), fallbackVisible: g.world.courtyard.fairyMesh.visible, board: !!g.world.scene.getObjectByName('chessboard'), mode: g.mode }
    })
    assert.equal(state.model, scenario === 'model')
    assert.equal(state.fallbackVisible, scenario === 'fallback')
    assert.equal(state.board, true)
    if (scenario === 'model') {
      await page.waitForTimeout(2000)
      await page.screenshot({ path: 'prototypes/fairy_glb_review/integrated-normal-mobile.png' })
      await page.locator('[data-act=interact][data-prompt-action]').click()
      await page.waitForFunction(() => !!document.querySelector('.chess-cross-board'), null, { timeout: 10000 })
      state.chessPanel = true
      await page.keyboard.press('Escape')
      await page.waitForTimeout(500)
      const before = await page.evaluate(() => { const p = window.__game.game.body.translation(); return { x: p.x, z: p.z } })
      await page.keyboard.down('w')
      state.motion = await page.evaluate(async () => {
        const frames = []; let previous = performance.now(); const end = previous + 6000
        while (performance.now() < end) { await new Promise(requestAnimationFrame); const now = performance.now(); frames.push(now - previous); previous = now }
        frames.sort((a,b) => a-b)
        return { count: frames.length, averageMs: frames.reduce((a,b) => a+b,0)/frames.length, p95Ms: frames[Math.floor(frames.length*.95)], maxMs: frames.at(-1) }
      })
      await page.keyboard.up('w')
      const after = await page.evaluate(() => { const p = window.__game.game.body.translation(); return { x: p.x, z: p.z } })
      state.motion.distance = Math.hypot(after.x - before.x, after.z - before.z)
    }
    results[scenario] = { ...state, errors }
    await page.close()
  }
  writeFileSync('prototypes/fairy_glb_review/integration-report.json', JSON.stringify(results, null, 2))
  console.log(JSON.stringify(results, null, 2))
} finally { await browser.close() }
