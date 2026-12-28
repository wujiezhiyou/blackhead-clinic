const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{let seed=903;Math.random=()=> (seed=seed*16807%2147483647)/2147483647;});
  await page.goto(process.env.BH_URL||'file://'+process.cwd()+'/index.html');
  const shot=async name=>{await page.waitForTimeout(350);await page.screenshot({path:`shot-${process.env.VERSION||'new'}-${name}.png`});};
  await shot('near');
  for(let i=0;i<5;i++)await page.click('#zoomIn');
  await shot('detail');
  const nose=()=>page.evaluate(()=>{const d=window.__bhDebug;return d.project(d.state.pores[0])});
  const pt=await nose();await page.click('#mainAction');await page.mouse.move(pt.x,pt.y);await page.mouse.down();
  await page.waitForFunction(()=>window.__bhDebug.state.pores[0].debris.length>0);await page.mouse.up();await page.mouse.move(1,1);await shot('curl');
  await page.click('#gesture');await page.mouse.move(160,370);await page.mouse.down();await page.mouse.move(210,340);await page.mouse.up();await shot('tilt');
  assert((await nose()).x>pt.x);assert.deepEqual(errors,[]);console.log('macro, ring, debris, rotation OK');
 }finally{await browser.close()}
})();
