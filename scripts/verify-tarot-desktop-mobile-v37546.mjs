import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const BASE_URL = 'http://127.0.0.1:5173/'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function verifyViewport(browser, { label, viewport, isMobile, hasTouch, reducedMotion }) {
  const ctx = await browser.newContext({
    viewport,
    isMobile,
    hasTouch,
    reducedMotion,
    deviceScaleFactor: isMobile ? 2 : 1,
  })
  const page = await ctx.newPage()
  await page.goto(`${BASE_URL}?owner=1`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.__game?.ui, { timeout: 30000 })
  await pause(400)

  const beginBtn = page.locator('button[data-act="begin"]')
  if (await beginBtn.isVisible()) {
    await beginBtn.click()
    await pause(300)
  }
  const enterBtn = page.locator('button[data-act="enter"]')
  if (await enterBtn.isVisible()) {
    await enterBtn.click()
    await pause(500)
  }

  await page.evaluate(() => window.__game.ui.openMarketPanel('card-house'))
  await page.locator('.card-house-orb-stage').waitFor({ state: 'visible', timeout: 10000 })
  await pause(300)

  // 1. Measure waiting state rotation
  const waitT0 = await page.evaluate(() => {
    const orbit = document.querySelector('.card-house-orbit')
    const card1 = document.querySelector('.card-house-orbit .orbit-card.c1')
    const drawBtn = document.querySelector('.card-house-draw-btn')
    const stageRect = document.querySelector('.card-house-orb-stage')?.getBoundingClientRect()
    const cardRect = card1?.getBoundingClientRect()
    const btnRect = drawBtn?.getBoundingClientRect()
    return {
      orbitTransform: orbit ? getComputedStyle(orbit).transform : 'none',
      orbitAnimName: orbit ? getComputedStyle(orbit).animationName : 'none',
      orbitDuration: orbit ? getComputedStyle(orbit).animationDuration : '0s',
      card1Pos: cardRect ? { x: cardRect.x, y: cardRect.y, w: cardRect.width, h: cardRect.height } : null,
      stageInViewport: stageRect ? (stageRect.top >= 0 && stageRect.bottom <= window.innerHeight) : false,
      drawBtnInViewport: btnRect ? (btnRect.top >= 0 && btnRect.bottom <= window.innerHeight) : false,
      stageTop: Math.round(stageRect?.top ?? -1),
      stageBottom: Math.round(stageRect?.bottom ?? -1),
      drawBtnBottom: Math.round(btnRect?.bottom ?? -1),
    }
  })
  await pause(450)
  const waitT1 = await page.evaluate(() => {
    const orbit = document.querySelector('.card-house-orbit')
    const card1 = document.querySelector('.card-house-orbit .orbit-card.c1')
    const cardRect = card1?.getBoundingClientRect()
    return {
      orbitTransform: orbit ? getComputedStyle(orbit).transform : 'none',
      card1Pos: cardRect ? { x: cardRect.x, y: cardRect.y } : null,
    }
  })

  const waitingRotating =
    waitT0.orbitTransform !== waitT1.orbitTransform &&
    !!waitT0.card1Pos &&
    !!waitT1.card1Pos &&
    Math.hypot(waitT1.card1Pos.x - waitT0.card1Pos.x, waitT1.card1Pos.y - waitT0.card1Pos.y) > 2

  const waitingShot = path.join(artifactDir, `tarot_v37546_${label}_waiting.png`)
  await page.screenshot({ path: waitingShot })

  // 2. Click Draw 3 Cards and verify drawing rotation
  await page.locator('button[data-act="card-draw-spread"]').click()
  await page.locator('.card-ritual-overlay').waitFor({ state: 'visible', timeout: 5000 })

  const drawT0 = await page.evaluate(() => {
    const ritualOrbit = document.querySelector('.card-ritual-orbit')
    const ritualCard = document.querySelector('.card-ritual-card')
    const stageOrbit = document.querySelector('.card-house-orb-stage.is-drawing .card-house-orbit')
    const rRect = ritualCard?.getBoundingClientRect()
    return {
      hasRitualOverlay: !!document.querySelector('.card-ritual-overlay'),
      ritualOrbitTransform: ritualOrbit ? getComputedStyle(ritualOrbit).transform : 'none',
      stageOrbitDuration: stageOrbit ? getComputedStyle(stageOrbit).animationDuration : '0s',
      ritualCardPos: rRect ? { x: rRect.x, y: rRect.y, w: Math.round(rRect.width), h: Math.round(rRect.height) } : null,
    }
  })
  await pause(400)
  const drawT1 = await page.evaluate(() => {
    const ritualOrbit = document.querySelector('.card-ritual-orbit')
    const ritualCard = document.querySelector('.card-ritual-card')
    const rRect = ritualCard?.getBoundingClientRect()
    return {
      ritualOrbitTransform: ritualOrbit ? getComputedStyle(ritualOrbit).transform : 'none',
      ritualCardPos: rRect ? { x: rRect.x, y: rRect.y } : null,
    }
  })

  const drawingRotating =
    drawT0.ritualOrbitTransform !== drawT1.ritualOrbitTransform &&
    !!drawT0.ritualCardPos &&
    !!drawT1.ritualCardPos &&
    Math.hypot(drawT1.ritualCardPos.x - drawT0.ritualCardPos.x, drawT1.ritualCardPos.y - drawT0.ritualCardPos.y) > 10

  const drawingShot = path.join(artifactDir, `tarot_v37546_${label}_drawing.png`)
  await page.screenshot({ path: drawingShot })

  // 3. Wait for reveal
  await page.locator('.card-ritual-overlay').waitFor({ state: 'hidden', timeout: 6000 })
  await pause(300)

  const revealedShot = path.join(artifactDir, `tarot_v37546_${label}_revealed.png`)
  await page.screenshot({ path: revealedShot })

  const revealedCount = await page.locator('.card-house-card').count()
  await ctx.close()

  return {
    viewport,
    reducedMotion,
    waitingRotating,
    waitingOrbitDuration: waitT0.orbitDuration,
    stageInViewport: waitT0.stageInViewport,
    drawBtnInViewport: waitT0.drawBtnInViewport,
    stageTop: waitT0.stageTop,
    stageBottom: waitT0.stageBottom,
    drawBtnBottom: waitT0.drawBtnBottom,
    drawingRotating,
    drawingOrbitDuration: drawT0.stageOrbitDuration,
    ritualCardSize: drawT0.ritualCardPos ? `${drawT0.ritualCardPos.w}x${drawT0.ritualCardPos.h}` : '0x0',
    revealedCount,
  }
}

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const desktop1440Reduced = await verifyViewport(browser, {
      label: 'desktop1440',
      viewport: { width: 1440, height: 900 },
      isMobile: false,
      hasTouch: false,
      reducedMotion: 'reduce', // Exact simulation of user's Windows PC (SPI_GETCLIENTAREAANIMATION=False)
    })
    const mobile390 = await verifyViewport(browser, {
      label: 'mobile390',
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'no-preference',
    })
    const report = { desktop1440Reduced, mobile390 }
    fs.writeFileSync(path.join(artifactDir, 'tarot_v37546_report.json'), JSON.stringify(report, null, 2))
    console.log(JSON.stringify(report, null, 2))
  } finally {
    await browser.close()
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
