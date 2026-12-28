const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try {
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 await page.goto(process.env.BH_URL||'file://'+process.cwd()+'/index.html');
 const run=fn=>page.evaluate(fn);
 const click=sel=>page.locator(sel).evaluate(el=>el.click());
 const tool=id=>click(`[data-tool=${id}]`);
 const mouse=page.mouse,wait=n=>page.waitForTimeout(n);
 const shot=id=>page.locator('#stage').screenshot({path:`shot-${id}.png`});
 assert(await run(()=>window.__bhDebug.head.mesh.isMesh));
 await page.addStyleTag({content:'.danmaku-layer,.hint-bar,.tutorial-tip,.stage-top{visibility:hidden!important}'});
 const turn=async(id,n)=>{for(let i=0;i<n;i++)await click('#rot'+id);await wait(400)};
 await turn('Down',3);await shot('down');await turn('Reset',1);await turn('Up',4);await shot('up');await turn('Left',4);await shot('sideup');
 await tool('ring');await page.locator('#stage').scrollIntoViewIfNeeded();
 const pt=await run(()=>{const d=window.__bhDebug,p=d.state.pores.find(p=>p.underNose&&!d.project(p).hidden),q=d.project(p),b=document.querySelector('#game').getBoundingClientRect();return [q.x+b.x,q.y+b.y]});
 await mouse.move(...pt);await mouse.down();await wait(2600);await mouse.up();assert(await run(()=>window.__bhDebug.state.pores.some(p=>p.underNose&&p.debris.length)));
 await turn('Reset',1);assert.deepEqual(await run(()=>window.__bhDebug.state.view),{angle:0,pitch:0,zoom:1});
 await page.setViewportSize({width:1280,height:900});await turn('Right',5);await turn('Down',3);await shot('sidedown');assert.deepEqual(errors,[]);console.log('pose OK');
 }finally{await browser.close()}
})();
