const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try {
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
 const errors=[];page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 await page.goto(process.env.BH_URL||'file://'+process.cwd()+'/index.html');
 const run=fn=>page.evaluate(fn);
 const click=sel=>page.locator(sel).evaluate(el=>el.click());
 const xy=i=>page.evaluate(i=>{const d=window.__bhDebug,b=document.querySelector('#game').getBoundingClientRect(),p=d.project(d.state.pores[i]);return {x:p.x+b.x,y:p.y+b.y}},i);
 await click('#recipe button');
 await click('[data-tool=press]');
 const pt=await xy(0);
 await page.mouse.move(pt.x,pt.y);await page.mouse.down();
 const snaps=[];
 for(let k=0;k<40;k++){
   const st=await run(()=>{const d=window.__bhDebug,p=d.state.pores[0];return {p:p.progress,h:p.busy};});
   if(st.p>.02 && st.p<.99 && (!snaps.length || st.p-snaps[snaps.length-1]>.12)) {
     snaps.push(st.p);
     await page.screenshot({path:`shot-emerge-${process.env.VERSION||'new'}-${snaps.length}.png`});
   }
   if(snaps.length>=3) break;
   await page.waitForTimeout(40);
 }
 await page.mouse.up();
 assert(snaps.length>=2,'captured stages '+JSON.stringify(snaps));
 assert(snaps[0]<.3,'first capture is early tip stage: '+snaps[0]);
 // rebound: extract then confirm rebound decays to 0 and pore remains shrunk-able
 await run(()=>{const d=window.__bhDebug;d.extract(d.state.pores[0],'root');d.state.pores[0].rebound=1;});
 const r0=await run(()=>window.__bhDebug.state.pores[0].rebound);
 let r1=r0;
 for(let k=0;k<80 && r1>.02;k++){ await page.waitForTimeout(50); r1=await run(()=>window.__bhDebug.state.pores[0].rebound); }
 assert(r0===1 && r1<.02,'rebound decays '+r0+' -> '+r1);
 let r2=r1;
 for(let k=0;k<40 && r2>0;k++){ await page.waitForTimeout(50); r2=await run(()=>window.__bhDebug.state.pores[0].rebound); }
 assert.equal(r2,0,'rebound settles at 0');
 // vacuum still works after the change (staged height applies to vacuum too)
 await click('#recipe button');await click('[data-tool=vacuum]');
 const v=await xy(1);await page.mouse.move(v.x,v.y);await page.mouse.down();await page.waitForTimeout(800);await page.mouse.up();
 assert(await run(()=>window.__bhDebug.state.pores[1].debris.length>0 || window.__bhDebug.state.tank.length>0));
 assert.deepEqual(errors,[]);console.log('emerge stages',snaps.map(n=>n.toFixed(2)).join(' / '),'rebound decay OK');
 }finally{await browser.close()}
})();
