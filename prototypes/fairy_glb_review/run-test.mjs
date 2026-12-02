import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch({channel:'msedge',headless:true})
const result = {errors:[]}
try {
  const page = await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true})
  page.on('pageerror', e => result.errors.push(e.message))
  await page.goto('http://127.0.0.1:5210/?owner=1',{waitUntil:'domcontentloaded',timeout:90000})
  await page.locator('[data-act=begin]').click({timeout:90000})
  await page.locator('[data-act=enter]').click()
  await page.waitForFunction(()=>!!window.__game?.sceneManager?.current?.world,null,{timeout:90000})
  await page.evaluate(async()=>{ await import('/prototypes/fairy_glb_review/scene-test.js') })
  result.model = await page.evaluate(()=>window.fairyTest())
  await page.evaluate(()=>window.fairyBench.game.world.setTimeOfDay('day',true))
  await page.waitForTimeout(3000)
  await page.screenshot({path:'prototypes/fairy_glb_review/three-day-mobile.png'})
  await page.evaluate(()=>window.fairyBench.game.world.setTimeOfDay('night',true))
  await page.waitForTimeout(3000)
  await page.screenshot({path:'prototypes/fairy_glb_review/three-night-mobile.png'})
  await page.evaluate(()=>window.fairyBench.game.world.setTimeOfDay('day',true))
  async function measure(enabled) {
    return await page.evaluate(async enabled => {
      const b=window.fairyBench; b.model.visible=enabled; b.standee.visible=!enabled
      for(let i=0;i<30;i++) await new Promise(requestAnimationFrame)
      const times=[]; let last=performance.now(); const end=last+8000
      while(performance.now()<end) { await new Promise(requestAnimationFrame); const now=performance.now(); times.push(now-last); last=now }
      times.sort((a,b)=>a-b)
      return {frames:times.length,avgMs:times.reduce((a,b)=>a+b,0)/times.length,p95Ms:times[Math.floor(times.length*.95)],maxMs:times.at(-1),drawCalls:b.renderer.info.render.calls,triangles:b.renderer.info.render.triangles}
    },enabled)
  }
  result.baseline = await measure(false)
  result.modelVisible = await measure(true)
  result.environment = await page.evaluate(()=>({dpr:devicePixelRatio,viewport:[innerWidth,innerHeight],renderer:window.fairyBench.renderer.capabilities.isWebGL2?'WebGL2':'WebGL',quality:window.fairyBench.game.renderer.quality}))
  writeFileSync('prototypes/fairy_glb_review/three-report.json',JSON.stringify(result,null,2))
  console.log(JSON.stringify(result,null,2))
} finally {await browser.close()}
