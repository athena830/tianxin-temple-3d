import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const out = 'D:/Tianxin-temple/prototypes/hd-export-review-37554'
mkdirSync(out, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 4293, strictPort: true } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const report = {}
try {
  for (const [name, opts] of Object.entries({ mobile: { viewport:{width:390,height:844}, isMobile:true, hasTouch:true, userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1 Line/14.2.0' } })) {
    const ctx = await browser.newContext({ ...opts, acceptDownloads:true })
    const page = await ctx.newPage()
    const errors=[]; page.on('pageerror', e=>errors.push('pageerror: '+e.message)); page.on('console', m=>{if(m.type()==='error') errors.push('console: '+m.text())})
    console.log(name, 'loading')
    await page.goto('http://127.0.0.1:4293/?owner=1',{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>!!window.__game?.sceneManager,{timeout:60000})
    for(const a of ['begin','enter']) { const b=page.locator(`button[data-act="${a}"]`); if(await b.isVisible()) await b.click() }
    await page.evaluate(()=>window.__game?.sceneManager?.enterMarket())
    await page.waitForFunction(()=>window.__game?.sceneManager?.world==='market',{timeout:60000})
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('market:interact',{detail:'human-design-hall'})))
    await page.locator('.hd-form').waitFor({state:'visible',timeout:15000})
    const chartTab=page.locator('button[data-act="hd-tab"][data-tab="chart"]'); if(await chartTab.isVisible()) await chartTab.click()
    await page.locator('.hd-form input[name="alias"]').fill('測試')
    const fields=await page.locator('.hd-form').evaluate(el=>Object.fromEntries([...new FormData(el)].map(([k,v])=>[k,String(v)])))
    await page.locator('.hd-form button[type="submit"]').click()
    await page.locator('.ro-hd-result').waitFor({state:'visible',timeout:30000})
    const before=await page.evaluate(()=>({version:document.body.innerText.match(/VER\s+3\.75\.\d+/)?.[0]??null,centerCount:document.querySelectorAll('.ro-hd-center').length, resultText:document.querySelector('.ro-hd-result')?.innerText.slice(0,1800),docWidth:document.documentElement.scrollWidth,viewport:innerWidth}))
    let downloadInfo=null
    const downloads=[];page.on('download',d=>downloads.push(d))
    await page.locator('button[data-act="hd-save"]').click()
    await page.locator('.hd-export-status').waitFor({state:'visible',timeout:30000})
    await page.waitForTimeout(500)
    if(downloads.length){const d=downloads[0];const dest=join(out,`${name}_export.png`);await d.saveAs(dest);downloadInfo={name:d.suggestedFilename(),bytes:statSync(dest).size,failure:await d.failure(),path:dest}}
    const after=await page.evaluate(()=>({status:document.querySelector('.hd-export-status')?.innerText,preview:!!document.querySelector('.hd-export-preview-modal'),modalRect:(()=>{const r=document.querySelector('.hd-export-preview-modal')?.getBoundingClientRect();return r?{top:r.top,bottom:r.bottom,left:r.left,right:r.right}:null})(),tip:document.querySelector('.hd-export-preview-tip')?.innerText,image:(()=>{const x=document.querySelector('.hd-export-preview-img');return x?{width:x.naturalWidth,height:x.naturalHeight,src:x.src}:null})(),docWidth:document.documentElement.scrollWidth,viewport:innerWidth}))
    if(after.image?.src?.startsWith('data:image/png;base64,')){const dest=join(out,`${name}_preview.png`);writeFileSync(dest,Buffer.from(after.image.src.split(',')[1],'base64'));after.image.bytes=statSync(dest).size;after.image.path=dest;delete after.image.src}
    await page.screenshot({path:join(out,`${name}_screen.png`)})
    report[name]={fields,before,after,download:downloadInfo,errors};console.log(name,JSON.stringify(report[name]))
    await ctx.close()
  }
} finally {writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2));await browser.close();await server.close()}
