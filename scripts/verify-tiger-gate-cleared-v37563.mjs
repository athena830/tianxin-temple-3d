import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('--- Starting Tiger Gate Daily-Lot Removal Verification (VER 3.75.63) ---')
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()

  const errors = []
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.on('pageerror', err => errors.push(err.message))

  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.__game?.game?.world?.scene, { timeout: 30000 })
  await pause(800)

  const beginBtn = await page.$('button[data-act="begin"]')
  if (beginBtn && await beginBtn.isVisible()) { await beginBtn.click(); await pause(400) }
  const enterBtn = await page.$('button[data-act="enter"]')
  if (enterBtn && await enterBtn.isVisible()) { await enterBtn.click(); await pause(1000) }

  const ver = await page.evaluate(() => document.getElementById('app-version')?.textContent?.trim())
  console.log('Version:', ver)
  if (ver !== 'VER 3.75.63') throw new Error(`Expected VER 3.75.63, got ${ver}`)

  const hasDailyLotPoint = await page.evaluate(() => {
    const pts = window.__game.game.world.points
    return pts.some(p => p.id === 'daily-lot')
  })
  console.log('Has daily-lot point in world.points:', hasDailyLotPoint)
  if (hasDailyLotPoint) throw new Error('daily-lot point still exists in world.points!')

  const hasMapBtn = await page.$('button[data-go="daily-lot"]') !== null
  console.log('Has daily-lot button in guide map:', hasMapBtn)
  if (hasMapBtn) throw new Error('daily-lot guide button still exists!')

  // Frame camera toward Tiger Gate (-9.2, 1.2) looking toward (-12, 1.2)
  await page.evaluate(() => {
    const game = window.__game.game
    game.heroCameraMode = true
    game.camera.position.set(-5.5, 2.6, 5.5)
    game.camera.lookAt(-10.5, 1.4, 1.2)
    game.renderer.render(game.world.scene, game.camera)
  })
  await pause(300)

  const pic = join(artifactDir, 'tiger_gate_cleared_v37563.png')
  await page.screenshot({ path: pic })
  console.log(`Saved Tiger Gate cleared screenshot: ${pic}`)

  if (errors.length > 0) throw new Error(`Errors detected: ${errors.join('; ')}`)
  console.log('0 console/page errors!')

  await context.close()
  await browser.close()
  console.log('--- Verification Finished ---')
}

run().catch(err => {
  console.error('Verification failed:', err)
  process.exit(1)
})
