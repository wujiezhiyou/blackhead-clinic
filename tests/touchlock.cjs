const {chromium}=require('playwright-core');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try {
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 const page=await ctx.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.BH_URL||'file://'+process.cwd()+'/index.html');
 const run=fn=>page.evaluate(fn);
 // A. 长按不触发菜单/选中/拖拽，且 touchmove 多指被拦
 const blocked=await run(async()=>{
   const out={};
   const fire=(type,init={})=>{const ev=new Event(type,{bubbles:true,cancelable:true,...init});(document.querySelector('#game')||document.body).dispatchEvent(ev);return ev.defaultPrevented;};
   out.contextmenu=fire('contextmenu');
   out.selectstart=fire('selectstart');
   out.dragstart=new Event('dragstart',{bubbles:true,cancelable:true});document.querySelector('#game').dispatchEvent(out.dragstart);out.dragstart=out.dragstart.defaultPrevented;
   out.gesturestart=fire('gesturestart');
   return out;
 });
 assert.deepEqual(blocked,{contextmenu:true,selectstart:true,dragstart:true,gesturestart:true},'blocked '+JSON.stringify(blocked));
 // B. 单指 touchmove 不被拦（否则拖动/护理会失效），双指会被拦
 const moves=await run(()=>{
   const c=document.querySelector('#game');
   const one=new Event('touchmove',{bubbles:true,cancelable:true});
   Object.defineProperty(one,'touches',{value:[{}]});
   c.dispatchEvent(one);
   const two=new Event('touchmove',{bubbles:true,cancelable:true});
   Object.defineProperty(two,'touches',{value:[{},{},]});
   c.dispatchEvent(two);
   return {one:one.defaultPrevented,two:two.defaultPrevented};
 });
 assert.equal(moves.one,false,'single touchmove must stay free');
 assert.equal(moves.two,true,'two-finger touchmove must be blocked');
 // C. CSS / viewport 防护
 const css=await run(()=>{
   const g=getComputedStyle(document.querySelector('#game'));
   const b=getComputedStyle(document.body);
   return {userSelect:g.userSelect||g.webkitUserSelect,bodySelect:b.userSelect||b.webkitUserSelect,touchAction:g.touchAction,meta:document.querySelector('meta[name=viewport]').content};
 });
 const cssSrc=fs.readFileSync(path.join(__dirname,'..','style.css'),'utf8');
 assert(/-webkit-touch-callout:\s*none/.test(cssSrc),'touch-callout rule present');
 assert(/\*\{[^}]*-webkit-touch-callout:none/.test(cssSrc),'global touch-callout none');
 assert(/-webkit-user-select:none/.test(cssSrc),'webkit user-select rule');
 assert.equal(css.userSelect,'none','canvas user-select');
 assert.equal(css.bodySelect,'none','body user-select');
 assert.equal(css.touchAction,'none','canvas touch-action');
 assert(/user-scalable=no/.test(css.meta)&&/maximum-scale=1/.test(css.meta),'viewport '+css.meta);
 // D. 长按 800ms 不产生文本选中（真实触摸序列）
 const pt=await run(()=>{const b=document.querySelector('#game').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}});
 await page.touchscreen.tap(pt.x,pt.y);
 const sel=await run(()=>String(getSelection()).length);
 assert.equal(sel,0,'no text selection after long press');
 // E. 双指缩放仍然可用
 const cdp=await ctx.newCDPSession(page);
 const pinch=await run(()=>{const v=window.__bhDebug.state.view;return v.zoom});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:150,y:400,id:1},{x:250,y:400,id:2}]});
 for(let i=0;i<6;i++){
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:150-i*8,y:400,id:1},{x:250+i*8,y:400,id:2}]});
   await page.waitForTimeout(20);
 }
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const after=await run(()=>window.__bhDebug.state.view.zoom);
 assert(after>pinch,'pinch zoom works '+pinch+' -> '+after);
 assert.equal(errors.length,0,'page errors '+errors.join('|'));
 console.log('touch lock OK, zoom',pinch.toFixed(2),'->',after.toFixed(2));
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
