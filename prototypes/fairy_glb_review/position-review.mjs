import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'

const browser = await chromium.launch({ channel: 'msedge', headless: true })
const report = { errors: [], views: [] }
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 })
  page.on('pageerror', e => report.errors.push(e.message))
  await page.goto('http://127.0.0.1:5222/?owner=1', { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.locator('[data-act=begin]').click({ timeout: 90000 })
  await page.locator('[data-act=enter]').click()
  await page.waitForFunction(() => !!window.__game?.sceneManager?.current?.world, null, { timeout: 90000 })
  await page.evaluate(async () => { await import('/prototypes/fairy_glb_review/scene-test.js') })
  report.model = await page.evaluate(() => window.fairyTest())
  await page.addStyleTag({ content: '#ui, .app-version-badge { visibility:hidden !important; }' })
  report.geometry = await page.evaluate(async () => {
    const { Box3, Vector3 } = await import('/node_modules/.vite/deps/three.js')
    const b = window.fairyBench
    b.game.world.setTimeOfDay('day', true)
    b.model.position.x -= 0.40
    b.model.updateMatrixWorld(true)
    const box = new Box3().setFromObject(b.model)
    const board = b.scene.getObjectByName('chessboard')
    const boardBox = new Box3().setFromObject(board)
    const direction = new Vector3()
    b.camera.getWorldDirection(direction)
    return { modelMin: box.min.toArray(), modelMax: box.max.toArray(), boardMin: boardBox.min.toArray(), boardMax: boardBox.max.toArray(), boardPresent: !!board }
  })
  for (const [name, position, target] of [
    ['front', [-6.5, 2.05, 30], [-12.4, 1.28, 30]],
    ['left45', [-7.4, 2.3, 34.8], [-12.4, 1.22, 30]],
    ['side', [-12.5, 1.7, 35], [-12.8, 1.02, 30]],
  ]) {
    await page.evaluate(({ position, target }) => {
      const c = window.fairyBench.camera
      c.position.set(...position); c.lookAt(...target); c.updateProjectionMatrix()
    }, { position, target })
    await page.waitForTimeout(2000)
    const path = `prototypes/fairy_glb_review/position-${name}.png`
    await page.screenshot({ path })
    report.views.push(path)
  }
  writeFileSync('prototypes/fairy_glb_review/position-report.json', JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
} finally { await browser.close() }
