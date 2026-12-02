import { chromium } from 'playwright'
import { preview } from 'vite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const artifactDir = 'C:/Users/Aaron/.gemini/antigravity/brain/9deda20f-4636-408c-9db4-d0794dd2af98'
const PORT = 4187
const BASE_URL = `http://127.0.0.1:${PORT}/`

function pause(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function run() {
  console.log('Starting in-process Vite preview server on port', PORT)
  const server = await preview({
    preview: {
      port: PORT,
      strictPort: true,
      host: '127.0.0.1',
    },
  })
  console.log(`Preview server ready at ${BASE_URL}`)

  const report = {
    version: 'VER 3.75.9',
    date: new Date().toISOString(),
    pavilionObjects: {},
    chessboardInteractionPassed: false,
    screenshots: [],
  }

  try {
    const browser = await chromium.launch({ channel: 'chrome', headless: true })
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await context.newPage()
    page.on('console', msg => console.log('BROWSER:', msg.text()))

    await page.goto(BASE_URL)
    await page.waitForFunction(() => !!window.__game?.sceneManager, { timeout: 30000 })
    await pause(1500)

    // Complete "入宮祈福" and "進入宮門" onboarding if visible
    console.log('Completing onboarding flow to dismiss title/welcome screens...')
    const beginBtn = await page.$('button[data-act="begin"]')
    if (beginBtn && await beginBtn.isVisible()) {
      await beginBtn.click()
      await pause(600)
    }
    const enterBtn = await page.$('button[data-act="enter"]')
    if (enterBtn && await enterBtn.isVisible()) {
      await enterBtn.click()
      await pause(1200)
    }

    // Teleport player near pavilion
    await page.evaluate(() => {
      const g = window.__game?.sceneManager?.current
      if (g && typeof g.teleportTo === 'function') {
        g.teleportTo(-8.8, 30.0)
      }
    })
    await pause(500)

    // 1. Inspect Scene Objects in Pavilion
    const sceneCheck = await page.evaluate(() => {
      const g = window.__game?.sceneManager?.current
      if (!g || !g.world || !g.world.scene) return { error: 'Game or scene not found' }
      const scene = g.world.scene

      const board = scene.getObjectByName('chessboard')
      const fairyMesh = g.world.courtyard?.fairyMesh || null

      let stoneTable = false
      let tableY = null
      let tableTopY = null
      let tableBottomY = null
      let stoneStoolsCount = 0
      let chessPiecesCount = 0
      let chessPiecesY = []
      let altarScreenFound = false
      let censerFound = false

      scene.traverse(obj => {
        if (obj.isMesh && obj.geometry) {
          const m = obj.matrixWorld ? obj.matrixWorld.elements : null
          const wx = m ? m[12] : obj.position.x
          const wy = m ? m[13] : obj.position.y
          const wz = m ? m[14] : obj.position.z
          const distToPavilion = Math.hypot(wx - (-12), wz - 30)
          if (distToPavilion > 3.2) return

          const type = obj.geometry.type
          const params = obj.geometry.parameters || {}

          // Check stone table: CylinderGeometry(0.75, 0.55, 0.60, 16)
          if (type === 'CylinderGeometry' && Math.abs(params.radiusTop - 0.75) < 0.05 && Math.abs(params.height - 0.60) < 0.05) {
            stoneTable = true
            tableY = +wy.toFixed(3)
            tableTopY = +(wy + params.height / 2).toFixed(3)
            tableBottomY = +(wy - params.height / 2).toFixed(3)
          }
          // Check stone stools: CylinderGeometry(0.24, 0.2, 0.45, 12) at radius ~1.3m
          if (type === 'CylinderGeometry' && Math.abs(params.radiusTop - 0.24) < 0.05 && Math.abs(params.height - 0.45) < 0.05) {
            console.log('Stool mesh found at:', { wx, wy, wz, distToPavilion, name: obj.name, parentName: obj.parent?.name })
            if (distToPavilion > 1.0 && distToPavilion < 1.6) {
              stoneStoolsCount++
            }
          }
          // Check chess pieces: CylinderGeometry(0.085, 0.09, 0.05, 14)
          if (type === 'CylinderGeometry' && Math.abs(params.radiusTop - 0.085) < 0.02 && Math.abs(params.height - 0.05) < 0.02) {
            chessPiecesCount++
            chessPiecesY.push(+wy.toFixed(3))
          }
          // Check for altar screen: BoxGeometry(0.12, 2.30, 2.40)
          if (type === 'BoxGeometry' && Math.abs(params.height - 2.30) < 0.1 && Math.abs(params.depth - 2.40) < 0.1) {
            altarScreenFound = true
          }
          // Check for censer: CylinderGeometry(0.11, 0.08, 0.12, 16)
          if (type === 'CylinderGeometry' && Math.abs(params.radiusTop - 0.11) < 0.02 && Math.abs(params.height - 0.12) < 0.02) {
            censerFound = true
          }
        }
      })

      const fairyH = 1.45
      const fairyPosY = fairyMesh ? fairyMesh.position.y : null
      const fairyBottomY = fairyPosY !== null ? +(fairyPosY - fairyH / 2).toFixed(3) : null

      return {
        hasChessboard: !!board,
        boardPos: board ? { x: +board.position.x.toFixed(3), y: +board.position.y.toFixed(3), z: +board.position.z.toFixed(3) } : null,
        hasFairy: !!fairyMesh,
        fairyPos: fairyMesh ? { x: +fairyMesh.position.x.toFixed(3), y: +fairyMesh.position.y.toFixed(3), z: +fairyMesh.position.z.toFixed(3) } : null,
        fairyBottomY,
        hasStoneTable: stoneTable,
        tableY,
        tableTopY,
        tableBottomY,
        stoneStoolsCount,
        chessPiecesCount,
        chessPiecesY,
        altarScreenFound,
        censerFound,
      }
    })

    console.log('Pavilion Scene Check Results:', sceneCheck)
    report.pavilionObjects = sceneCheck

    if (!sceneCheck.hasChessboard) throw new Error('chessboard mesh not found in scene!')
    if (!sceneCheck.hasStoneTable) throw new Error('Stone table CylinderGeometry(0.75, 0.55, 0.60) not found!')
    if (sceneCheck.tableTopY < 0.85 || sceneCheck.tableTopY > 0.90) {
      throw new Error(`Table top Y = ${sceneCheck.tableTopY} is outside expected range 0.85 ~ 0.90!`)
    }
    if (Math.abs(sceneCheck.tableBottomY - 0.28) > 0.02) {
      throw new Error(`Table bottom Y = ${sceneCheck.tableBottomY} does not touch podium top at 0.28!`)
    }
    if (sceneCheck.stoneStoolsCount !== 4) throw new Error(`Expected 4 stone stools, found ${sceneCheck.stoneStoolsCount}`)
    if (sceneCheck.chessPiecesCount !== 5) throw new Error(`Expected 5 chess pieces, found ${sceneCheck.chessPiecesCount}`)
    if (!sceneCheck.hasFairy) throw new Error('Fairy standee mesh not found!')
    if (Math.abs(sceneCheck.fairyBottomY - 0.28) > 0.02) {
      throw new Error(`Fairy bottom Y = ${sceneCheck.fairyBottomY} does not touch podium top at 0.28!`)
    }
    if (sceneCheck.altarScreenFound) throw new Error('Altar screen still found in scene!')
    if (sceneCheck.censerFound) throw new Error('Incense censer still found in scene!')

    // Install persistent render override hook so Playwright screenshots capture exact specified angles
    await page.evaluate(() => {
      const g = window.__game?.sceneManager?.current
      if (g && !g._origRender) {
        g._origRender = g.render
        g.render = function(alpha, dt) {
          g._origRender.call(this, alpha, dt)
          if (window.__overrideCam) {
            g.camera.position.set(...window.__overrideCam.pos)
            g.camera.lookAt(...window.__overrideCam.target)
            g.camera.updateMatrixWorld()
            g.renderer.render(g.world.scene, g.camera)
          }
        }
      }
    })

    // 2. Capture Three Required Verification Screenshots
    console.log('Capturing three required verification screenshots...')

    // Screenshot 1: 亭內正面視角 (Front view looking into pavilion showing fairy's head, full body, dress, table, stools, chessboard)
    await page.evaluate(() => {
      window.__overrideCam = {
        pos: [-9.2, 1.15, 30.0],
        target: [-12.95, 0.95, 30.0],
      }
    })
    await pause(300)
    const frontPath = join(artifactDir, 'pavilion_front_view_v3759.png')
    await page.screenshot({ path: frontPath })
    report.screenshots.push({ title: '亭內正面視角', path: frontPath })
    console.log(`Saved screenshot 1: ${frontPath}`)

    // Screenshot 2: 左前 45 度視角 (Left-front 45 deg view)
    await page.evaluate(() => {
      window.__overrideCam = {
        pos: [-9.8, 1.30, 27.6],
        target: [-12.5, 0.95, 30.0],
      }
    })
    await pause(300)
    const left45Path = join(artifactDir, 'pavilion_left45_view_v3759.png')
    await page.screenshot({ path: left45Path })
    report.screenshots.push({ title: '左前 45 度視角', path: left45Path })
    console.log(`Saved screenshot 2: ${left45Path}`)

    // Screenshot 3: 棋盤桌面近景 (Close-up of chessboard on stone table)
    await page.evaluate(() => {
      window.__overrideCam = {
        pos: [-11.1, 1.35, 30.0],
        target: [-12.0, 0.88, 30.0],
      }
    })
    await pause(300)
    const closeupPath = join(artifactDir, 'pavilion_chessboard_closeup_v3759.png')
    await page.screenshot({ path: closeupPath })
    report.screenshots.push({ title: '棋盤桌面近景', path: closeupPath })
    console.log(`Saved screenshot 3: ${closeupPath}`)

    // Reset overrideCam for interaction test
    await page.evaluate(() => {
      window.__overrideCam = null
    })

    // 3. Test Chessboard Interaction & Divination
    console.log('Testing chessboard interaction & divination modal...')
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('temple:interact', { detail: 'chess' }))
    })
    await page.waitForSelector('.chess-cross-board', { state: 'visible', timeout: 5000 })
    console.log('Chessboard divination panel opened successfully!')

    // Close panel
    const closeBtn = await page.$('.panel-wrap button.close[data-act="close"]')
    if (closeBtn) {
      await closeBtn.click()
      await pause(300)
      console.log('Divination panel closed.')
    }
    report.chessboardInteractionPassed = true

    // Write Master Report
    const reportPath = join(artifactDir, 'pavilion_v3759_report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8')
    console.log(`Verification report written to ${reportPath}`)
    console.log('ALL VER 3.75.9 VERIFICATION CHECKS PASSED!')

  } finally {
    try {
      await server.close()
    } catch {}
  }
}

run().catch(err => {
  console.error('VER 3.75.9 Verification failed:', err)
  process.exit(1)
})
