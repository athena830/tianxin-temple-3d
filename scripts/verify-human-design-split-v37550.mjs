import { chromium } from 'playwright'
import { join } from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', err => errors.push(err.message))

  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
  await pause(800)

  const beginBtn = await page.$('button[data-act="begin"]')
  if (beginBtn && await beginBtn.isVisible()) {
    await beginBtn.click()
    await pause(500)
  }
  const enterBtn = await page.$('button[data-act="enter"]')
  if (enterBtn && await enterBtn.isVisible()) {
    await enterBtn.click()
    await pause(900)
  }

  // Enter Market
  await page.click('button[data-act="market-enter"]')
  await page.waitForFunction(() => window.__game?.sceneManager?.world === 'market', { timeout: 15000 })
  await pause(1200)

  // Inspect venue points & hotspots
  const marketInfo = await page.evaluate(() => {
    const market = window.__game.sceneManager.current
    const points = market.world.venuePoints.map(p => ({
      id: p.id,
      title: p.title,
      x: Number(p.position.x.toFixed(2)),
      z: Number(p.position.z.toFixed(2)),
    }))
    const hotspots = market.world.hotspotMeshes.map(m => ({
      id: m.userData.marketPointId,
      x: Number(m.position.x.toFixed(2)),
      z: Number(m.position.z.toFixed(2)),
    }))
    return { points, hotspots }
  })
  console.log('Market venues:', JSON.stringify(marketInfo.points))
  console.log('Market hotspots:', JSON.stringify(marketInfo.hotspots))

  // Position player between Human Design (-13.0) and Ziwei (-7.8) at x = -10.4, z = 2.6 and switch to eye-level view
  await page.evaluate(() => {
    const market = window.__game.sceneManager.current
    market.body.setTranslation({ x: -10.4, y: 0.91, z: 3.4 }, true)
    market.body.setNextKinematicTranslation({ x: -10.4, y: 0.91, z: 3.4 })
    market.setEyeLevelView()
  })
  await pause(1200)
  const sideBySidePath = join(artifactDir, 'market_hd_ziwei_adjacent_v37550.png')
  await page.screenshot({ path: sideBySidePath })
  console.log('Saved side-by-side 3D screenshot:', sideBySidePath)

  // 1. Trigger Ziwei stall interaction
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('market:interact', { detail: 'birth-chart-hall' }))
  })
  await page.waitForSelector('.market-panel-wrap:not([hidden])', { timeout: 5000 })
  await pause(500)
  const ziweiCheck = await page.evaluate(() => {
    const title = document.querySelector('.ziwei-hall-title')?.textContent?.trim()
    const hasZiweiForm = !!document.querySelector('.ziwei-form')
    const hasHdForm = !!document.querySelector('.hd-form')
    const hasMergedTabs = !!document.querySelector('.ziwei-hall-tabs')
    return { title, hasZiweiForm, hasHdForm, hasMergedTabs }
  })
  console.log('Ziwei panel check:', JSON.stringify(ziweiCheck))
  if (!ziweiCheck.hasZiweiForm || ziweiCheck.hasHdForm || ziweiCheck.hasMergedTabs) {
    throw new Error('Ziwei panel check failed: ' + JSON.stringify(ziweiCheck))
  }
  const ziweiPanelPath = join(artifactDir, 'market_ziwei_only_v37550.png')
  await page.screenshot({ path: ziweiPanelPath })
  console.log('Saved Ziwei-only panel screenshot:', ziweiPanelPath)

  // Close Ziwei modal
  await page.click('.ziwei-hall-close-btn')
  await pause(400)

  // 2. Trigger Human Design stall interaction
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('market:interact', { detail: 'human-design-hall' }))
  })
  await page.waitForSelector('.market-panel-wrap:not([hidden])', { timeout: 5000 })
  await pause(500)
  const hdCheck = await page.evaluate(() => {
    const title = document.querySelector('.ziwei-hall-title')?.textContent?.trim()
    const hasZiweiForm = !!document.querySelector('.ziwei-form')
    const hasHdForm = !!document.querySelector('.hd-form')
    const hasMergedTabs = !!document.querySelector('.ziwei-hall-tabs')
    return { title, hasZiweiForm, hasHdForm, hasMergedTabs }
  })
  console.log('Human Design panel check:', JSON.stringify(hdCheck))
  if (!hdCheck.hasHdForm || hdCheck.hasZiweiForm || hdCheck.hasMergedTabs) {
    throw new Error('Human Design panel check failed: ' + JSON.stringify(hdCheck))
  }

  // Submit Human Design form to verify calculation works end-to-end
  await page.click('.hd-form button[type="submit"]')
  await pause(800)
  const hdResultVisible = await page.evaluate(() => !!document.querySelector('.ro-hd-cards-grid'))
  console.log('Human Design chart generated:', hdResultVisible)
  if (!hdResultVisible) {
    throw new Error('Human Design chart failed to render after submit')
  }
  const hdPanelPath = join(artifactDir, 'market_hd_only_v37550.png')
  await page.screenshot({ path: hdPanelPath })
  console.log('Saved Human Design-only panel screenshot:', hdPanelPath)

  console.log('Console/Page errors:', errors.length)
  if (errors.length > 0) console.log(errors)
  await browser.close()
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
