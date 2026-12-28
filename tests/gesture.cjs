const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try {
 const page=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 await page.goto(process.env.BH_URL||'file://'+process.cwd()+'/index.html');
 const run=fn=>page.evaluate(fn);
 const click=sel=>page.locator(sel).evaluate(el=>el.click());
 const tool=id=>click(`[data-tool=${id}]`);
 const mouse=page.mouse,wait=n=>page.waitForTimeout(n);
 const shot=id=>page.locator('#stage').screenshot({path:`shot-${id}.png`});
 assert(await run(()=>window.__bhDebug.head.mesh.isMesh));
 const state=()=>run(()=>{const s=window.__bhDebug.state;return [s.tool,s.view.angle,s.view.pitch,s.cleansed]});
 assert.deepEqual(await state(),['view',0,0,0]);
 const b=await page.locator('#game').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
 const cdp=await page.context().newCDPSession(page);
 const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 await wait(400);await shot('near');
 const zoom=()=>run(()=>window.__bhDebug.state.view.zoom);
 const initial=await zoom();assert(initial>2);
 await touch('touchStart',[{x:x-60,y,id:1},{x:x+60,y,id:2}]);
 await touch('touchMove',[{x:x-100,y:y+25,id:1},{x:x+120,y:y+25,id:2}]);await touch('touchEnd',[]);
 await wait(350);assert(await zoom()>3.5);await shot('macro');
 await page.click('#scale');await page.click('#near');
 await page.click('[data-open=position]');await page.click('[data-dir="-1"]');await shot('position');await page.click('#close');
 await touch('touchStart',[{x,y}]);await touch('touchMove',[{x:x+42,y:y-38}]);await touch('touchEnd',[]);
 const a=await state();console.log('touch',a);assert(a[1]>0&&a[2]>0&&!a[3]);
 await tool('steam');await mouse.move(x,y);await mouse.down();await mouse.move(x-32,y+30);await mouse.up();assert.deepEqual(await state(),['steam',...a.slice(1)]);
 await wait(500);await page.click('#scale');await page.locator('#rotLeft').tap();await page.waitForFunction(a=>window.__bhDebug.state.view.angle<a,a[1],{timeout:2500});assert.equal((await state())[0],'steam');assert((await state())[1]<a[1]);
 await tool('steam');assert.equal((await state())[0],'view');await tool('ring');await page.locator('#gesture').tap();await page.waitForFunction(()=>window.__bhDebug.state.tool==='view',null,{timeout:2500});assert.equal((await state())[0],'view');
 await click('#rotReset');await mouse.move(x,y);await mouse.down();await mouse.move(x-35,y+35);await mouse.up();const m=await state();console.log('mouse',m);assert(m[1]<0&&m[2]<0);
 for(const width of [320,375,390,768,1280]){await page.setViewportSize({width,height:844});assert(await run(()=>{const b=document.querySelector('#stage').getBoundingClientRect();return [...document.querySelectorAll('nav button,.view-ctrls button,#gesture,.counts')].every(el=>{const r=el.getBoundingClientRect();return r.left>=b.left&&r.right<=b.right})}),`width ${width}`)}
 assert.deepEqual(errors,[]);console.log('gesture OK');
 }finally{await browser.close()}
})();
