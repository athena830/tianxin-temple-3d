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
  const pageErrors = []
  page.on('pageerror', (err) => pageErrors.push(err.message))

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
  await pause(350)

  const waitT0 = await page.evaluate(() => {
    const orbit = document.querySelector('.card-house-orbit')
    const card1 = document.querySelector('.card-house-orbit .orbit-card.c1')
    const card1Inner = document.querySelector('.card-house-orbit .orbit-card.c1 i')
    const svgs = document.querySelectorAll('.card-house-orbit .orbit-card .tarot-card-svg')
    const vignette = document.querySelector('.card-house-curtain-vignette')
    const stageLights = document.querySelector('.card-house-stage-lights')
    const wrap = document.querySelector('.market-panel-wrap.is-card-house-active')
    const cardRect = card1?.getBoundingClientRect()
    return {
      orbitTransform: orbit ? getComputedStyle(orbit).transform : 'none',
      innerAnimName: card1Inner ? getComputedStyle(card1Inner).animationName : 'none',
      svgCardCount: svgs.length,
      hasVignette: !!vignette,
      hasStageLights: !!stageLights,
      noHorizontalOverflow: wrap ? wrap.scrollWidth <= wrap.clientWidth + 1 : true,
      card1Pos: cardRect ? { x: cardRect.x, y: cardRect.y } : null,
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

  const waitingShot = path.join(artifactDir, `tarot_v37548_${label}_waiting.png`)
  await page.screenshot({ path: waitingShot })

  await page.locator('button[data-act="card-draw-spread"]').click()
  await page.locator('.card-ritual-overlay').waitFor({ state: 'visible', timeout: 5000 })

  const drawT0 = await page.evaluate(() => {
    const ritualOrbit = document.querySelector('.card-ritual-orbit')
    const ritualCard = document.querySelector('.card-ritual-card.c1')
    const focusHalo = document.querySelector('.card-house-orb-focus')
    const rRect = ritualCard?.getBoundingClientRect()
    return {
      hasFocusHalo: !!focusHalo && getComputedStyle(focusHalo).opacity !== '0',
      ritualOrbitTransform: ritualOrbit ? getComputedStyle(ritualOrbit).transform : 'none',
      ritualCardPos: rRect ? { x: rRect.x, y: rRect.y } : null,
    }
  })
  await pause(400)
  const drawT1 = await page.evaluate(() => {
    const ritualOrbit = document.querySelector('.card-ritual-orbit')
    const ritualCard = document.querySelector('.card-ritual-card.c1')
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

  const drawingShot = path.join(artifactDir, `tarot_v37548_${label}_drawing.png`)
  await page.screenshot({ path: drawingShot })

  await page.locator('.card-ritual-overlay').waitFor({ state: 'hidden', timeout: 6000 })
  await pause(300)

  const revealedShot = path.join(artifactDir, `tarot_v37548_${label}_revealed.png`)
  await page.screenshot({ path: revealedShot })

  const revealedCount = await page.locator('.card-house-card').count()
  await ctx.close()

  return {
    viewport,
    reducedMotion,
    svgCardCount: waitT0.svgCardCount,
    innerFloatTiltAnim: waitT0.innerAnimName,
    hasVignette: waitT0.hasVignette,
    hasStageLights: waitT0.hasStageLights,
    noHorizontalOverflow: waitT0.noHorizontalOverflow,
    waitingRotating,
    hasFocusHalo: drawT0.hasFocusHalo,
    drawingRotating,
    revealedCount,
    pageErrorsCount: pageErrors.length,
  }
}

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const desktop1440 = await verifyViewport(browser, {
      label: 'desktop1440',
      viewport: { width: 1440, height: 900 },
      isMobile: false,
      hasTouch: false,
      reducedMotion: 'reduce',
    })
    const mobile390 = await verifyViewport(browser, {
      label: 'mobile390',
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'no-preference',
    })
    const report = { desktop1440, mobile390 }
    fs.writeFileSync(path.join(artifactDir, 'tarot_v37548_report.json'), JSON.stringify(report, null, 2))
    console.log(JSON.stringify(report, null, 2))
  } finally {
    await browser.close()
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
