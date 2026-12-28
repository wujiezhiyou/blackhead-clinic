const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const URL_UNDER_TEST = process.env.BH_URL || 'http://127.0.0.1:8123/index.html';

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: ['--no-sandbox', '--disable-dev-shm-usage','--enable-unsafe-swiftshader']
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  await page.goto(URL_UNDER_TEST, { waitUntil: 'load' });
  await page.waitForTimeout(600);

  const info = async () => page.evaluate(() => ({
    progress: document.getElementById('clean').textContent,
    tool: document.querySelector('.tool-btn.active')?.dataset.tool,
    unlocked: [...document.querySelectorAll('.tool-btn')].filter(b => !b.classList.contains('locked')).map(b => b.dataset.tool),
    irr: document.getElementById('irritationText').textContent
  }));
  const pickTool = async (id) => {
    await page.click('[data-open=tools]');
    await page.click('[data-tool="' + id + '"]');
    await page.waitForTimeout(100);
    await page.locator('#stage').scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
  };
  const getPore = () => page.evaluate(() => {
    const d = window.__bhDebug;
    const p = d.state.pores.find(q => !q.extracted && !q.spot);
    if (!p) return null;
    const s = d.project(p);
    const c = document.getElementById('game').getBoundingClientRect();
    return { x: c.left + s.x, y: c.top + s.y, r: s.r };
  });

  console.log('INIT', JSON.stringify(await info()));

  assert.equal((await info()).unlocked.length,10);
  assert.equal(await page.locator('#followBtn,#unlockModal,#heatNum,.danmaku').count(),0);
  // --- 粉刺针 ---
  await pickTool('needle');
  let p = await getPore();
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(200);
  console.log('NEEDLE poked=', await page.evaluate(() => window.__bhDebug.state.pores.filter(q => q.poked).length), 'irr=', (await page.evaluate(() => window.__bhDebug.state.irritation)).toFixed(1));

  // --- 热敷 ---
  await pickTool('steam');
  p = await getPore();
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(2500);
  await page.mouse.up();
  console.log('STEAM soft=', await page.evaluate(() => Math.max(...window.__bhDebug.state.pores.map(q => q.soft)).toFixed(2)));

  // --- 双指挤压 ---
  await pickTool('press');
  p = await getPore();
  const before = await page.evaluate(() => window.__bhDebug.state.cleansed);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(4000);
  await page.mouse.up();
  const afterPress = await page.evaluate(() => window.__bhDebug.state.cleansed);
  console.log('PRESS cleansed', before, '->', afterPress, 'irr=', (await page.evaluate(() => window.__bhDebug.state.irritation)).toFixed(1));

  // --- 镊子（蒸软后往上拖）---
  await pickTool('tweezers');
  p = await getPore();
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  for (let i = 0; i < 30; i++) {
    await page.mouse.move(p.x, p.y - i * 3);
    await page.waitForTimeout(50);
  }
  await page.mouse.up();
  const afterTwee = await page.evaluate(() => window.__bhDebug.state.cleansed);
  console.log('TWEEZERS cleansed', afterPress, '->', afterTwee, 'roots=', await page.evaluate(() => window.__bhDebug.state.roots));

  // --- 鼻贴 ---
  await pickTool('strip');
  const stg = await page.locator('#game').boundingBox();
  const cxs = stg.x + stg.width / 2, cys = stg.y + stg.height * 0.49;
  await page.mouse.click(cxs, cys);
  await page.waitForTimeout(300);
  console.log('STRIP placed', await page.evaluate(() => !!window.__bhDebug.state.patch));
  const beforeStrip = await page.evaluate(() => window.__bhDebug.state.cleansed);
  await page.waitForFunction(()=>window.__bhDebug.state.patch.ready);
  const span=.34*1.65*Math.min(stg.width*.42,stg.height*.345);
  await page.mouse.move(cxs+span,cys);
  await page.mouse.down();await page.mouse.move(cxs-span-4,cys,{steps:12});await page.mouse.up();
  await page.click('#inspectClose');
  await page.waitForTimeout(300);
  console.log('STRIP cleansed', beforeStrip, '->', await page.evaluate(() => window.__bhDebug.state.cleansed), 'patch=', await page.evaluate(() => !!window.__bhDebug.state.patch));

  // --- 负压净肤仪 ---
  await pickTool('vacuum');
  await page.click('#mainAction');await page.click('[data-suction="3"]');await page.click('#close');
  const beforeVac = await page.evaluate(() => window.__bhDebug.state.cleansed);
  await page.mouse.move(cxs, cys);
  await page.mouse.down();
  await page.waitForTimeout(4000);
  await page.mouse.up();
  console.log('VACUUM cleansed', beforeVac, '->', await page.evaluate(() => window.__bhDebug.state.cleansed), 'irr=', (await page.evaluate(() => window.__bhDebug.state.irritation)).toFixed(1));

  // --- 棉签 & 收敛水 ---
  await pickTool('swab');
  await page.mouse.move(cxs, cys);
  await page.mouse.down();
  await page.waitForTimeout(1500);
  await page.mouse.up();
  console.log('RESIDUE sum after swab=', await page.evaluate(() => window.__bhDebug.state.pores.reduce((a, q) => a + q.debris.length, 0).toFixed(2)));
  await pickTool('toner');
  const irrBefore = await page.evaluate(() => window.__bhDebug.state.irritation);
  await page.mouse.move(cxs, cys);
  await page.mouse.down();
  await page.waitForTimeout(1500);
  await page.mouse.up();
  console.log('TONER irritation', irrBefore.toFixed(2), '->', (await page.evaluate(() => window.__bhDebug.state.irritation)).toFixed(2), 'shrunk=', await page.evaluate(() => window.__bhDebug.state.pores.filter(q => q.extracted).map(q => q.shrunk.toFixed(2)).join(',')));

  // --- 结算：直接标记剩余毛孔为已清 ---
  await page.evaluate(() => {
    const d = window.__bhDebug;
    d.state.pores[0].debris.push({kind:'pus',amount:1.4,alpha:1,age:1,angle:0});
    d.state.pores.slice().forEach(q => { if (!q.extracted) d.extract(q, 'root'); });
  });
  await page.waitForTimeout(300);
  if(await page.locator('#resultModal').isVisible()) throw Error('Premature result');
  await pickTool('tissue');
  for(let i=0;i<10;i++) {
    const pt=await page.evaluate(()=>{
      const d=window.__bhDebug,p=d.state.pores.find(p=>p.debris.length);
      if(!p) return null;
      const s=d.project(p),b=document.getElementById('game').getBoundingClientRect();return [s.x+b.x,s.y+b.y];
    });
    if(!pt) break;
    await page.mouse.move(...pt);await page.mouse.down();await page.waitForTimeout(550);await page.mouse.up();
  }
  console.log('END',await page.evaluate(()=>{const s=window.__bhDebug.state;return [s.tool,s.stains.length,s.cleansed,s.total,s.done,s.review?.length,s.pores.filter(q=>q.debris.length).length]}));
  await page.waitForSelector('#stage #inspectClose',{timeout:3000});await page.click('#inspectClose');
  await page.waitForSelector('#resultModal',{timeout:3000});
  console.log('RESULT visible', await page.locator('#resultModal').isVisible(), await page.locator('#resultTitle').innerText());
  console.log('RESULT stats', (await page.locator('#resultStats').innerText()).replace(/\n/g, ' | '));
  await page.click('#nextCustomer');
  await page.click('#soundBtn');await page.reload();
  assert(await page.evaluate(()=>{const s=window.__bhDebug.state;return s.customerIdx===1&&!s.soundOn&& !('heat' in s)}));
  await page.screenshot({ path: 'shot-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'shot-desktop.png' });
  console.log('SAVED', await page.evaluate(() => localStorage.getItem('blackhead-clinic-v1')));
  console.log('ERRORS', JSON.stringify(errors));
  await browser.close();
  if(errors.length) process.exitCode=1;
})();
