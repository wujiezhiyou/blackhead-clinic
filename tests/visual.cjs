const {chromium}=require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']});try{
const p=await b.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>console.error(e));await p.goto(process.env.BH_URL||'file://'+process.cwd()+'/index.html');
console.log(await p.evaluate(()=>window.__bhDebug.head?.mesh.geometry.index.count));
for(const a of [0,.6,-.6]){await p.evaluate(a=>window.__bhDebug.state.view.angle=a,a);await p.waitForTimeout(480);await p.locator('#stage').screenshot({path:`shot-v4-${a}.png`})}
}finally{await b.close()}})();
