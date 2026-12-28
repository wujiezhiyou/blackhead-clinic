/* 孔孔诊所 · 面部护理 —— 核心玩法 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const SAVE_KEY = 'blackhead-clinic-v1';
  const STRIP_WAIT = 2.5;

  const TOOLS = [
    { id: 'steam',    name: '热敷毛巾', ico: '♨️',    tip: '按住黑头附近来回擦，蒸软角栓' },
    { id: 'press',    name: '双指挤压', ico: '🤏',    tip: '按住局部，挤出黑头或白尖痘' },
    { id: 'ring', name: '圆环按压棒', ico: '◎', tip: '按住逐渐加力，不松手滑向下一颗' },
    { id: 'tweezers', name: '镊子',     ico: '🪝',  tip: '夹住黑头或白尖痘，慢慢向上提' },
    { id: 'vacuum',   name: '负压净肤仪', ico: '🌀', tip: '按住吸取角栓、白尖痘和残留，点左下角清倒' },
    { id: 'strip',    name: '鼻贴',     ico: '🩹', tip: '拖中央移动，拉两端调宽，停手 2 秒后收干，再向左撕' },
    { id: 'swab',     name: '棉签',     ico: '🧽', tip: '拖动擦掉拔完黑头留下的残渣' },
    { id: 'toner',    name: '收敛水',   ico: '🧴', tip: '拖动涂在毛孔上，收缩毛孔、缓解泛红' },
    { id: 'tissue', name: '纸巾', ico: '🧻', tip: '擦掉残留，点左下角的纸巾看污渍' },
    { id: 'needle',   name: '粉刺针',   ico: '📌', tip: '对准白尖痘，触屏松手点刺，再擦净' }
  ];

  const CUSTOMERS = [
    { id: 'lin',    name: '小林', ico: '👧', tag: '油皮少女',   pores: 12,    stars: '★☆☆' },
    { id: 'may',    name: '阿May', ico: '👩', tag: '混油皮',    pores: 18, stars: '★★☆' },
    { id: 'zhou',   name: '老周', ico: '🧔', tag: '重度黑头',   pores: 26, stars: '★★★' },
    { id: 'nainai', name: '奶奶', ico: '👵', tag: '干皮要温柔', pores: 16, stars: '★★☆' }
  ];

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  /* ---------- 存档 ---------- */
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        soundOn:state.soundOn,customerIdx:state.customerIdx,distance,direction,
      }));
    } catch (e) {}
  }

  const saved = loadSave();

  let distance=saved?.distance??56,direction=saved?.direction??0,lastTool='ring';
  function previewOffset(){
    $('position').style.setProperty('--dx',direction*distance*.21+'px');
    $('position').style.setProperty('--dy',distance*.61+'px');
  }
  function panel(id) {
    if(id==='position')previewOffset();
    $('tray').hidden=!id;
    for(const el of $('tray').querySelectorAll('section')) el.hidden=el.id!==id;
    for(const b of document.querySelectorAll('[data-dir]')) b.classList.toggle('active',+b.dataset.dir===direction);
    if(id) {release();input.inside=false;}
  }
  const state = {
    soundOn: saved ? saved.soundOn !== false : true,
    customerIdx: saved && typeof saved.customerIdx === 'number' ? saved.customerIdx : 0,
    tool: 'view',
    options: { suction: 2 },
    tank:[], capacity:120,
    pores: [],
    total: 0,
    cleansed: 0,
    roots: 0,
    irritation: 0,
    particles: [],
    patch: null,
    view: { pitch:0, angle: 0, zoom: 1 },
    shake: 0,
    done: false
  };

  /* ---------- 画布 ---------- */
  const stage = $('stage');
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, DPR = 1, cx = 0, cy = 0, R = 200;

  function resize() {
    const rect = stage.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, rect.width);
    H = Math.max(1, rect.height);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx = W / 2;
    cy = H * 0.49;
    R = Math.min(W * 0.42, H * 0.31);
    frame();
  }
  window.addEventListener('resize', resize);
  let panX=0,panY=0;
  const nearZoom=()=>Math.min(2.15,H*.44/R);
  function frame() {
    const z=state.view.zoom;
    const clamp=(n,b)=>Math.max(-b,Math.min(n,b));
    panX=clamp(panX,(z-1)*R*.85);panY=clamp(panY,(z-1)*R*1.08);
    cx=W/2+panX;cy=H*.49+panY;
    $('scale').textContent=+z.toFixed(1)+'×';
  }
  function zoomTo(z) {
    if(state.patch)return;
    state.view.zoom=Math.min(4.5,Math.max(1,z));frame();
  }
  function resetFrame(z){release();panX=panY=0;Object.assign(state.view,{angle:0,pitch:0,zoom:z});frame();}


  /* ---------- 投影：把鼻头局部坐标（1 = R）映射到屏幕 ---------- */
  // Orthographic yaw of a textured height field. Distances are in face radii.
  const head=buildHead();
  function depth(x,y) {
    if(head) return head.surface(x,y);
    const bump=(w,h,dy)=>Math.exp(-((x/w)**2+((y-dy)/h)**2));
    return .55*Math.sqrt(Math.max(0,1-(x/1.18)**2-((y+.18)/1.8)**2))-.29
      +.24*bump(.21,.21,0)+.14*bump(.14,.48,-.28)+.075*bump(.38,.22,.51);
  }
  // Same YXZ rotation and neck pivot as the mesh. Screen Y points down.
  function pose(x,y,z,a,b) {
    const d=(z+.25)*Math.cos(b)+y*Math.sin(b);
    return [x*Math.cos(a)+d*Math.sin(a),y*Math.cos(b)-(z+.02)*Math.sin(b)];
  }
  function project(p) {
    const {angle:a,pitch:b,zoom}=state.view,scale=R*zoom;
    if(p.pa!==a || p.pb!==b) {
      const z=depth(p.x,p.y);
      [p.u,p.v]=pose(p.x,p.y,z,a,b);p.pa=a;p.pb=b;p.occluded=false;
      // March towards the camera in local space to detect folds of the nose.
      if(a||b) {
        const dx=-Math.sin(a),dy=Math.cos(a)*Math.sin(b),dz=Math.cos(a)*Math.cos(b);
        for(let t=.008;t<.8;t+=.016) {
          if(depth(p.x+t*dx,p.y+t*dy)>z+t*dz+.0001){p.occluded=true;break;}
        }
      }
    }
    return {x:cx+p.u*scale,y:cy+p.v*scale,r:Math.max(1.05,p.r*scale),hidden:p.occluded};
  }

  /* ---------- 输入 ---------- */
  const input = { down: false, inside: false, x: 0, y: 0, dx: 0, dy: 0 };

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  let drag=null, lens=null, pinch=null;
  const fingers=new Map();
  function pair(){
    const [a,b]=fingers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
  }
  const FALL=.44, LINGER=.38;
  function aim(pt) {
    if(!input.touch) return;
    input.fingerY=pt.y;
    const shift=Math.min(distance,Math.max(0,pt.y*.75),Math.max(0,(H-88-pt.y)*.9));
    input.fingerX=pt.x;
    pt.x=Math.min(W-2,Math.max(2,pt.x+direction*shift*.65));pt.y-=shift;
  }
  function enterView() {
    if(state.patch || state.review) return;
    release();
    state.tool='view';
    $('hintBar').textContent='拖动脸部转头 · 选工具开始护理';
    refreshHUD();
  }
    function turn(dx,dy) {
      if(state.patch) return toast('撕完鼻贴后再转头哦');
      if(input.down)release();
      const v=state.view;
      v.angle=Math.max(-.6,Math.min(.6,v.angle+dx));
      v.pitch=Math.max(-.42,Math.min(.56,v.pitch+dy));
    }
  canvas.addEventListener('pointerdown', (e) => {
    if(!$('tray').hidden){panel();return;}
    if(state.tool==='view' && e.pointerType==='touch' && !state.done && !state.review && fingers.size<2){
      canvas.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId,getPos(e));
      if(fingers.size===2){
        pinch={...pair(),cx,cy,z:state.view.zoom};drag=null;return;
      }
    }
    if (state.done || state.review || drag || input.down || !e.isPrimary || e.button!==0) return;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    const pt = getPos(e);
    if(state.tool==='view') {
      drag={id:e.pointerId,...pt};
      canvas.classList.add('turning');
      return;
    }
    input.touch=e.pointerType==='touch' && state.tool!=='strip';
    aim(pt);
    input.down = true;
    input.inside = true;
    input.x = pt.x;
    input.y = pt.y;
    input.dx = 0;
    input.dy = 0;
    input.target = nearestPore(pt.x,pt.y,2.5);
    input.ringPause=0;
    input.hold=0;
    contact.force=0;
    lens=null;
    input.startX = pt.x;
    input.startY = pt.y;
    input.spent = false;
    input.used = new Set();
    stage.classList.add('working');
    onPress(pt);
  });

  canvas.addEventListener('pointermove', (e) => {
    if(fingers.has(e.pointerId))fingers.set(e.pointerId,getPos(e));
    if(pinch){
      if(fingers.size!==2)return;
      const p=pair(),z=Math.max(1,Math.min(4.5,pinch.z*p.span/pinch.span));
      panX=p.x-W/2-(pinch.x-pinch.cx)*z/pinch.z;
      panY=p.y-H*.49-(pinch.y-pinch.cy)*z/pinch.z;
      zoomTo(z);return;
    }
    if (!e.isPrimary) return;
    const pt = getPos(e);
    if(drag) {
      if(drag.id!==e.pointerId)return;
      const scale=1/(R*Math.min(1.7,state.view.zoom));
      turn((pt.x-drag.x)*scale,(drag.y-pt.y)*scale);
      Object.assign(drag,pt);
      return;
    }
    if (input.down) {
      aim(pt);
      if(state.tool==='needle')input.target=nearestPore(pt.x,pt.y,2.5);
      moveStrip(pt);
      input.dx += pt.x - input.x;
      input.dy += pt.y - input.y;
    }
    input.x = pt.x;
    input.y = pt.y;
    input.inside = true;
  });

  function release(e) {
    if(!e)fingers.clear();else fingers.delete(e.pointerId);
    if(pinch && fingers.size)return;
    pinch=null;
    if(e && (!e.isPrimary && input.down || (drag && drag.id!==e.pointerId))) return;
    // End both pointer modes without dispatching a tool action.
    drag=null;
    canvas.classList.remove('turning');
    if(state.patch) {
      if(state.patch.sizing) {state.patch.handle=null;state.patch.lockAt=performance.now()+2000;}
      state.patch.drag=false;
    }
    if(input.touch) {
      if(e?.type==='pointerup' && state.tool==='needle' && input.down) poke(input);
      input.inside=false;
      input.touch=false;
    }
    input.target = null;
    input.down = false;
    stage.classList.remove('working');
    input.dx = 0;
    input.dy = 0;
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture',e=>{if(fingers.has(e.pointerId)||drag?.id===e.pointerId)release(e);});
  canvas.addEventListener('pointerleave', () => { input.inside = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- 生成毛孔 ---------- */
  function generatePores(n) {
    const list=[];
    const density=+$('density').value;
    function add(x,y,spot=false) {
      const level=+$('grade').value || pick([1,1,2,2,3]);
      const length=+$('lengthMode').value || (level===3 ? 3 : pick([1,2,level]));
      const mass=length*rand(.83,1.18);
      list.push({x,y,level,length,mass,remaining:mass,seed:Math.random(),
        r:spot ? .041:rand(.008,.014)/Math.sqrt(density),hard:level/3,
        soft:0,spot,poked:false,extracted:false,shrunk:0,progress:0,red:0,broken:false,debris:[]});
    }
    add(0,0);
    add(-.44,-.06,true);add(.38,-.87,true);
    if(n>15) add(.38,.24,true);
    function cluster(x,y,w,h,count) {
      let placed=0;
      for(let j=0;j<5000 && placed<count;j++) {
        const a=rand(0,Math.PI*2),r=Math.sqrt(Math.random());
        const u=x+w*r*Math.cos(a),v=y+h*r*Math.sin(a);
        if(list.some(q=>Math.hypot(q.x-u,q.y-v)<(q.spot ? .073:.032/Math.sqrt(density)))) continue;
        add(u,v);placed++;
      }
    }
    const count=Math.round((42+n)*density), wing=Math.floor(count*.29);
    const base=Math.round(4*density);
    cluster(0,-.025,.176,.139,count-2*wing-base);
    for(let i=0;i<base;i++) {
      add((i%2?1:-1)*(.022+.074*((i>>1)%4)/3),.148+.045*Math.floor(i/8)+.012*(i%3));
      list[list.length-1].underNose=true;
    }
    for(const side of [-1,1]) cluster(side*.297,.028,.119,.117,wing);
    cluster(0,-.39,.105,.255,Math.round(n*density));
    cluster(0,-.96,.355,.113,n+6);
    cluster(0,.82,.246,.09,n);
    return list;
  }
  function blocked(p) { return p.spot && (!p.poked || p.debris.some(d=>d.kind==='pus')); }
  function radius(tool) {
    const scale=R*state.view.zoom;
    const factor={press:.088,ring:.059,vacuum:.103+.015*state.options.suction,steam:.21,tissue:.159,swab:.068,toner:.145};
    return Math.max(tool==='ring'?8:10,scale*(factor[tool]||.08));
  }

  function startCustomer(idx) {
    release();
    lens=null;contact.force = 0;state.tank.length=0;
    state.stains=[];state.lastViewed=false;state.review=null;
    $('inspect').hidden=true;
    state.customerIdx = idx;
    const c = CUSTOMERS[idx];
    state.total = c.pores;
    state.cleansed = 0;
    state.roots = 0;
    state.irritation = 0;
    state.done = false;
    state.patch = null;
    state.particles = [];
    resetFrame(nearZoom());panel();
    state.pores = generatePores(c.pores);
    state.total = state.pores.length;
    enterView();
    save();
  }

  /* ---------- 工具逻辑 ---------- */
  function nearestPore(x, y, extra) {
    let best = null, bestD = Infinity;
    for (const p of state.pores) {
      if (p.extracted) continue;
      const s = project(p);
      if (s.hidden) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < s.r * (extra || 1.6) + 10 && d < bestD) { best = p; bestD = d; }
    }
    return best;
  }

  function poresInRadius(x, y, rad) {
    const out = [];
    for (const p of state.pores) {
      if (p.extracted) continue;
      const s = project(p);
      if (s.hidden) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d <= rad + s.r) out.push({ p: p, d: d, s: s });
    }
    return out;
  }

  function extractPore(p, mode) {
    if (p.extracted) return;
    p.extracted = true;
    p.rebound = 1;

    p.progress = 0;
    p.remaining=0;
    state.cleansed++;
    if (mode==='root') state.roots++;
    dirty=true;
  }

  function onPress(pt) {
    if (state.done) return;
    if (state.tool === 'needle' && !input.touch) poke(pt);
    else if (state.tool === 'strip') {
      if (state.patch) beginPeel(pt);
      else placePatch(pt);
    }
  }

  function poke(pt) {
    const p=nearestPore(pt.x,pt.y,2.5);
    if(!p || p.poked) return;
    p.poked=true;
    p.red=1;
    state.irritation+=1.5;
    if(p.spot) {
      deposit(p,'pus',1.4);deposit(p,'blood',.32);
      toast('可用净肤仪吸走，或用纸巾擦净');
    } else p.soft=Math.max(.42,p.soft);
    beep(510,.05);
  }

  const stripShape=new Path2D('M-1 -.36 Q-.97 -.82 -.66 -.62 Q-.42 -.55 -.24 -.92 Q0 -1.24 .24 -.92 Q.42 -.55 .66 -.62 Q.97 -.82 1 -.36 L.93 .48 Q.87 .85 .54 .53 Q.36 .39 .2 .72 Q0 1 -.2 .72 Q-.36 .39 -.54 .53 Q-.87 .85 -.93 .48Z');
  function stripFrame(patch) {
    const pos=project({x:0,y:-.03,r:0});
    const unit=R*state.view.zoom;
    return {x:pos.x+(patch.dx||0)*unit,y:pos.y+(patch.dy||0)*unit,w:patch.span*unit,h:.19*unit};
  }
  function placePatch(pt) {
    const {x,y,w,h}=stripFrame({span:.38});
    if(Math.abs(pt.x-x)>w || Math.abs(pt.y-y)>h) return toast('请在鼻尖按下，向两侧拉伸');
    state.patch={span:.34,t:0,ready:false,sizing:true,edge:1,items:[],dx:0,dy:0,seen:new Set()};
    beginPeel(pt);
    beep(420,.08);
  }
  function beginPeel(pt) {
    const a=state.patch, {x,y,w,h}=stripFrame(a);
    if(a.sizing) {
      const side=Math.abs(pt.x-x)>w-Math.min(w*.4,24) ? Math.sign(pt.x-x):0;
      a.handle={side,dx:a.dx,dy:a.dy,span:a.span};
      return;
    }
    if(!a.ready) return toast('等鼻贴干透再撕');
    if(Math.abs(pt.x-x-w*a.edge)>Math.max(26,w*.36) || Math.abs(pt.y-y)>h+15) return toast('抓住粉色边缘，向左撕');
    a.drag=true;
  }
  function moveStrip(pt) {
    const a=state.patch;
    if(!a || !input.down) return;
    const {x,y,w,h}=stripFrame(a);
    if(a.sizing) {
      const g=a.handle;if(!g) return;
      const unit=R*state.view.zoom, delta=(pt.x-input.startX)/unit;
      const limit=Math.min(.78,(W/2-17)/unit);
      if(g.side) {
        const fixed=g.dx-g.side*g.span;
        a.span=Math.max(.27,Math.min(.53,(limit-g.side*fixed)/2,g.span+g.side*delta/2));
        a.dx=fixed+g.side*a.span;
      } else {
        const reach=limit-a.span;
        a.dx=Math.max(-reach,Math.min(reach,g.dx+delta));
        a.dy=Math.max(-.65,Math.min(.45,g.dy+(pt.y-input.startY)/unit));
      }
      return;
    }
    if(!a.drag) return;
    a.edge=Math.max(-1,Math.min(a.edge,(pt.x-x)/w));
    for(const p of state.pores) {
      if(p.extracted || blocked(p) || input.used.has(p) || a.seen.has(p)) continue;
      const pos=project(p), u=(pos.x-x)/w,v=(pos.y-y)/h;
      if(pos.hidden || u<a.edge || !stripHit.isPointInPath(stripShape,u,v)) continue;
      a.seen.add(p);
      const amount=separate(p,'strip');
      a.items.push({u,v,amount,seed:p.seed,whole:p.extracted && !p.broken});
    }
    if(a.edge<=-.96) {
      state.patch=null;state.review=a.items;
      $('stripCount').textContent=`粘起 ${a.items.length} 颗 · 完整 ${a.items.filter(q=>q.whole).length} 颗 · ${a.items.filter(q=>!q.whole).length} 颗有断裂`;
      $('inspect').hidden=false;
      spin=.12;tilt=.87;drawSample();release();refreshHUD();
    }
  }
  const stripHit=document.createElement('canvas').getContext('2d');
  const sample=$('sample');
  let spin=0,tilt=0,dragStart=null;
  $('paper').onclick=()=>{
    if(!state.stains.length) return;
    release();state.review=state.stains;state.lastViewed=state.stains.length;
    spin=-.13;tilt=.36;$('inspect').hidden=false;
    $('stripCount').textContent=`纸巾 · ${state.stains.length} 处印迹`;
    drawSample();
  };
  function stain(c,q) {
    c.save();c.translate(q.u*199,q.v*103);c.rotate(q.angle);
    const ink=q.kind==='blood'?'#a33229':q.kind==='pus'?'#dea33e':'#b88b55';
    const r=6+(q.amount||1)*5;
    c.scale(1.6,.84);
    const g=c.createRadialGradient(0,0,0,0,0,r*1.45);
    g.addColorStop(0,ink+'bb');g.addColorStop(.55,ink+'60');g.addColorStop(1,ink+'00');dot(c,0,0,r*1.45,g);
    for(let i=0;i<11;i++)dot(c,r*Math.cos(i*7.1)*.81,r*Math.sin(i*2.5)*.84,r*(.08+.18*q.seed),ink+'27');
    if(q.kind==='plug') {
      c.lineCap='round';c.lineWidth=4;c.strokeStyle='#ffefc8';c.stroke(new Path2D('M-5 0 Q0 -8 6 1'));dot(c,6,1,2.2,'#714936');
    }
    c.restore();
  }
  function cone(c,q,h,r) {
    c.save();c.translate(q.x,q.y);c.rotate((q.seed-.5)*.37);
    c.fillStyle='#77432041';c.beginPath();c.ellipse(r*.56,0,r*1.45,r*.72,0,0,7);c.fill();
    dot(c,0,0,r,'#6c4630');
    const g=c.createLinearGradient(-r,0,r,0);
    ['#b08756','#ffedc8','#fffef1','#e3c690','#ae804d'].forEach((v,i)=>g.addColorStop(i/4,v));
    c.fillStyle=g;c.strokeStyle='#95642a88';c.lineWidth=.55;
    const tip=q.whole?.055:.39;
    c.beginPath();c.moveTo(-r,-.5);c.quadraticCurveTo(-r,-h*.56,-tip*r,-h);
    c.quadraticCurveTo(0,-h-.9,tip*r,-h);c.quadraticCurveTo(r,-h*.58,r,-.5);c.closePath();c.fill();c.stroke();c.restore();
  }
  function drawSample() {
    const paper=state.review===state.stains,c=sample.getContext('2d');
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,760,480);c.translate(380,258);
    const a=Math.cos(spin),b=Math.sin(spin),foreshorten=Math.cos(tilt);
    const magnify=Math.min(1.59,216/((199*Math.abs(b)+103*Math.abs(a))*foreshorten+(paper?0:78*Math.sin(tilt))));
    c.scale(magnify,magnify);c.save();c.scale(1,foreshorten);c.rotate(spin);
    const sheet=new Path2D();if(paper)sheet.roundRect(-199,-103,398,206,8);else sheet.addPath(stripShape,new DOMMatrix().scale(199,103));
    const g=c.createLinearGradient(-195,0,195,0);
    (paper?['#e3e9f0','#fff','#e9eff3','#fff','#e6ecf3']:['#c69d81','#f3d6b8','#d8ac89','#ffe6cb','#d5a282']).forEach((v,i)=>g.addColorStop(i/4,v));
    c.fillStyle=g;c.fill(sheet);c.clip(sheet);
    c.strokeStyle='#80695120';c.lineWidth=.7;c.beginPath();for(let i=-320;i<320;i+=5){c.moveTo(i,-112);c.lineTo(i+130,112);c.moveTo(i,112);c.lineTo(i+130,-112);}c.stroke();
    if(paper) {c.strokeStyle='#95a3bb';c.setLineDash([3,3]);c.strokeRect(-191,-95,382,190);for(const q of state.review)stain(c,q);}
    c.restore();if(paper)return;
    const points=state.review.map(q=>({...q,x:199*q.u*a-103*q.v*b,y:(199*q.u*b+103*q.v*a)*foreshorten}));
    for(const q of points.sort((l,r)=>l.y-r.y))cone(c,q,(6+q.amount*(10+10*q.seed))*Math.sin(tilt),2.4+q.seed*2.1);
  }
  sample.onpointerdown=e=>{sample.setPointerCapture(e.pointerId);dragStart={x:e.clientX,y:e.clientY,spin,tilt};};
  sample.onpointermove=e=>{
    if(!dragStart) return;
    spin=dragStart.spin+(e.clientX-dragStart.x)*.018;
    tilt=Math.max(.03,Math.min(1.42,dragStart.tilt+(dragStart.y-e.clientY)*.014));drawSample();
  };
  sample.onlostpointercapture=()=>{dragStart=null;};
  $('inspectClose').onclick=()=>{state.review=null;$('inspect').hidden=true;};

  /* ---------- 每帧更新 ---------- */
  const contact = {force:0,x:0,y:0};
  let dirty=false;
  function deposit(p,kind,amount) {
    if(!lens || lens.age>0 || p===input.target || !input.target) lens={p,age:0};
    const press=kind==='plug' && ['press','ring'].includes(state.tool);
    p.debris.push({kind,amount,tip:caps[capTone(p)],age:0,alpha:1,angle:rand(0,Math.PI*2),
      curl:press ? (p.broken ? .45:1.3+p.seed) : rand(.7,1.5),
      lean:press ? (p.seed-.5)*14:0, snapped:p.remaining>0});
    dirty=true;
  }
  function portion(p,tool) {
    const whole=tool==='tweezers' && (p.soft>.45 || p.poked);
    const limit=(.86+.68*p.seed+.78*p.soft+.32*Number(p.poked))*(tool==='vacuum'?1.18:1);
    if(whole || p.remaining<=limit || p.remaining<.67) return p.remaining;
    return p.remaining*(p.broken ? .64:.55+.18*p.seed);
  }
  function separate(p,tool) {
    const amount=portion(p,tool);
    p.remaining=Math.max(0,p.remaining-amount);
    p.progress=0;
    if(tool==='vacuum') collect(p,'plug',amount);
    else if(tool!=='strip') deposit(p,'plug',amount);
    if(p.remaining<.001) extractPore(p,p.broken?'tear':'root');
    else {p.broken=true;p.red=.8;}
    return amount;
  }
  const full=()=>state.tank.length>=state.capacity;
  function tankLabel() {
    $('tank').hidden=state.tool!=='vacuum';
    stage.classList.toggle('collecting',state.tool==='vacuum');
    $('tank').classList.toggle('full',full());
    $('tank').textContent=`${full()?'已满 ':''}${state.tank.length}/${state.capacity} · 清倒`;
  }
  function collect(p,kind,amount) {
    const pos=project(p);
    state.tank.push({kind,amount,x:pos.x,y:pos.y,at:performance.now(),seed:Math.random()});
    if(full()) {toast('收集仓已满，点左下角清倒');beep(310,.15);}
    dirty=true;
  }
  $('tank').onclick=()=>{
    if(!state.tank.length) return;
    state.tank.length=0;tankLabel();beep(370,.09);toast('收集仓已清空');
  };
  let nozzle={nx:0,ny:0,nz:1},lastPoint='';
  function fitNozzle(x,y) {
    const key=[x,y,skinKey].join(':');
    if(key===lastPoint) return;
    lastPoint=key;
    nozzle=head ? head.hit(x,y,W,H) : {nx:0,ny:0,nz:1};
  }
  function vacuumArea(x,y,range,dt) {
    fitNozzle(x,y);
    if(!nozzle || full()) return [];
    const near=[];
    for(const p of state.pores) {
      const pos=project(p);
      if(pos.hidden) continue;
      const dx=pos.x-x,dy=pos.y-y;
      const d=Math.hypot(dx,dy,(dx*nozzle.nx+dy*nozzle.ny)/Math.max(.51,nozzle.nz));
      if(d<=range+pos.r) near.push({p,d});
    }
    near.sort((a,b)=>a.d-b.d);
    for(const {p} of near) {
      if(full()) break;
      if(p.spot && !p.poked) {
        p.suction=(p.suction||0)+dt*state.options.suction;
        if(p.suction>=.55) {p.poked=true;p.red=.8;collect(p,'pus',1.4);}
      }
      while(!full() && p.debris.length) {
        const d=p.debris.shift();collect(p,d.kind,d.amount);
      }
    }
    return near;
  }
  function workArea(x,y,tool,dt) {
    if(input.spent) return;
    const ring=tool==='ring',single=tool==='tweezers'||ring, range=radius(tool);
    if(ring || tool==='press') {
      const near=poresInRadius(x,y,range).filter(({p})=>!p.poked || !blocked(p));
      input.target=near.filter(({p})=>ring || !input.used.has(p)).sort((a,b)=>a.d-b.d)[0]?.p || null;
      if(ring) {
        input.hold+=dt;
        input.ringPause=Math.max(0,input.ringPause-dt);
        if(input.ringPause && input.target===input.lastRing) return;
      }
    }
    const batch=tool==='vacuum' ? vacuumArea(x,y,range,dt) : single ? (input.target ? [{p:input.target,d:0}] : []) : poresInRadius(x,y,range);
    let stress=0, count=0;
    for(const {p,d} of batch) {
      if(tool==='vacuum' && full()) break;
      if((single || tool==='press') && p.spot && !p.poked) {
        const lift=tool==='tweezers'?Math.min(1,Math.max(0,input.startY-y)/26):1;
        p.progress+=dt*contact.force*1.65*lift;p.busy=true;
        if(p.progress>=1) {p.poked=true;p.red=1;p.progress=0;deposit(p,'pus',1.5);deposit(p,'blood',.25);input.used.add(p);input.spent=tool==='tweezers';beep(475,.07);}
        continue;
      }
      if(p.extracted || (!ring && input.used.has(p)) || blocked(p)) continue;
      const speed=(.86+.62*p.soft+.25*Number(p.poked))/(.67+.22*p.level+.3*portion(p,tool));
      const power=state.options.suction;
      if(single && !ring) {
        const lift=Math.max(0,input.startY-y);
        p.progress=Math.min(p.progress+dt*1.8,Math.max(p.progress,.09+lift*speed/36));
      } else {
        const pressure=Math.max(.22,1-.61*(d/range)**2);
        const rate=tool==='vacuum' ? (.48+.27*power)*(.93+.22*Math.sin(p.progress*22)) : contact.force**2*(ring?1.65:1.07);
        p.progress+=dt*speed*pressure*rate*(.85+.42*p.seed);
      }
      p.busy=true;
      const strain=dt*(1-p.soft*.8)*(tool==='vacuum'?power*2:4);
      stress=Math.max(strain,stress);
      p.red=Math.min(1,p.red+strain*.16);
      if(p.progress>=1) {
        input.used.add(p);separate(p,tool);count++;
        if(ring) { input.lastRing=p;input.ringPause=.34; }
        else if(single) input.spent=true;
      }
    }
    state.irritation+=stress;
    if(count && performance.now()-(input.beepAt||0)>90) {beep(490+count*25,.04);input.beepAt=performance.now();}
  }

  function update(dt) {
    if(lens && (state.review || state.patch || (lens.age+=dt)>=FALL+LINGER)) lens=null;
    const x = input.x, y = input.y;
    const zoom = state.view.zoom;
    const tool = state.tool;

    if (input.down && !state.done) {
      if (tool === 'steam') {
        const rad=radius(tool);
        let active = false;
        for (const it of poresInRadius(x, y, rad)) {
          it.p.soft = Math.min(1, it.p.soft + dt * (0.35 + 0.25 * (1 - it.p.hard)));
          active = true;
        }
        if (active && Math.random() < dt * 18) {
          state.particles.push({
            x: x + rand(-30, 30), y: y + rand(-20, 20),
            vx: rand(-10, 10), vy: rand(-42, -18),
            life: 1.1, max: 1.1, size: rand(10, 20),
            color: 'rgba(255,255,255,0.75)', type: 'steam'
          });
        }
      } else if (['press','ring','vacuum','tweezers'].includes(tool)) {
        workArea(x,y,tool,dt);
      } else if (tool==='swab' || tool==='tissue') {
        const rad=radius(tool);
        for(const p of state.pores) {
          if(!p.debris.length) continue;
          const pos=project(p);
          if(pos.hidden || Math.hypot(x-pos.x,y-pos.y)>rad+pos.r) continue;
          for(const d of p.debris) d.alpha-=dt*(tool==='tissue'?3.5:2.7);
          if(tool==='tissue') for(const d of p.debris) if(d.alpha<=0) {
            const u=(pos.x-x)/rad,v=(pos.y-y)/rad;
            state.stains.push({...d,u:.66*(u*.95-v*.31),v:.66*(v*.95+u*.31),seed:p.seed});
          }
          const before=p.debris.length;
          p.debris=p.debris.filter(d=>d.alpha>0);
          if(before!==p.debris.length) dirty=true;
        }
      } else if (tool === 'toner') {
        const rad=radius(tool);
        for (const p of state.pores) {
          if (!p.extracted) continue;
          const s = project(p);
          if (Math.hypot(s.x - x, s.y - y) <= rad) {
            p.shrunk = Math.min(1, p.shrunk + dt * 0.9);
            if (Math.random() < dt * 8) {
              state.particles.push({
                x: s.x + rand(-10, 10), y: s.y + rand(-10, 10),
                vx: rand(-8, 8), vy: rand(-30, -12),
                life: 0.7, max: 0.7, size: rand(2, 5), color: 'rgba(120,200,255,0.75)'
              });
            }
          }
        }
        state.irritation = Math.max(0, state.irritation - dt * 18);
      }
    }

    const active = (tool!=='vacuum'||(!full()&&nozzle)) && input.down && !state.done && !input.spent && ['press','ring','tweezers','vacuum'].includes(tool);
    const target = input.target;
    if (active) {
      const pt = tool==='tweezers' && target ? project(target) : input;
      contact.x = pt.x; contact.y = pt.y; contact.tool = tool;
      contact.lift = target?.progress || 0;
    }
    contact.force += ((active ? (tool==='ring'?Math.min(1,.24+input.hold*.95):1) : 0)-contact.force)*(1-Math.exp(-dt*(active ? 5 : 13)));
    for (const p of state.pores) {
      if(!p.busy) p.progress=Math.max(0,p.progress-dt*2);
      if(p.rebound>0) p.rebound=Math.max(0,p.rebound-dt*1.9);
      if(p.busy) p.clock=(p.clock||0)+dt;
      p.busy=false;
      for(const d of p.debris) d.age+=dt;
      p.red = Math.max(0,p.red-dt*.066);
    }
    if(dirty) { dirty=false;refreshHUD();save(); }
    $('irritationText').textContent = Math.min(100,Math.round(state.irritation))+'%';

    // 鼻贴计时
    const patch=state.patch;
    if(patch?.sizing && !patch.handle && performance.now()>=patch.lockAt) patch.sizing=false;
    if (patch && !patch.sizing) {
      patch.t=(performance.now()-patch.lockAt)/1000;
      if (!state.patch.ready && state.patch.t >= STRIP_WAIT) {
        state.patch.ready = true;
        toast('🩹 抓住右边粉色边缘向左撕！');
        beep(700, 0.1);
        refreshHUD();
      }
    }

    // 全部清完兜底结算
    if(!input.down && state.tool==='tissue' && state.cleansed===state.total && state.stains.length && !state.review && !state.pores.some(p=>p.debris.length) && state.lastViewed!==state.stains.length) $('paper').click();
    if (!input.down && !state.done && state.total > 0 && state.cleansed >= state.total && !state.pores.some(p=>p.debris.length) && !state.review && !state.patch) finish();

    // 泛红封顶
    state.irritation = Math.min(100, state.irritation);
    if (state.irritation > 70 && Math.random() < dt * 1.5) addShake(0.25);
    state.shake = Math.max(0, state.shake - dt * 1.6);

    // 粒子
    for (const q of state.particles) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.type !== 'steam') q.vy += 260 * dt;
      q.life -= dt;
    }
    if (state.particles.length) {
      state.particles = state.particles.filter((q) => q.life > 0);
    }

    input.dx = 0;
    input.dy = 0;
  }

  /* ---------- 绘制 ---------- */
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const zoom = state.view.zoom;
    const ang = state.view.angle;
    const sx = state.shake > 0 ? (Math.random() - 0.5) * 8 * state.shake : 0;
    const sy = state.shake > 0 ? (Math.random() - 0.5) * 6 * state.shake : 0;

    ctx.save();
    ctx.translate(sx, sy);

    const bg = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 2.2);
    bg.addColorStop(0, 'rgba(255,255,255,0.55)');
    bg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bg;
    ctx.fillRect(-20, -20, W + 40, H + 40);

    drawNose(ang, zoom);
    drawPores(ang, zoom);
    drawPatch();
    drawParticles();
    if(input.touch && distance && input.down && !input.spent) {
      ctx.save();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.setLineDash([3,4]);
      ctx.beginPath();ctx.moveTo(input.x,input.y+12);ctx.lineTo(input.fingerX,input.fingerY-5);ctx.stroke();ctx.restore();
      dot(ctx,input.x,input.y,3,'#ffffffaa');dot(ctx,input.x,input.y,1.6,'#b92d52');
    }
    drawCursor();
    stage.classList.toggle('landing',!!lens);
    drawLens();
    ctx.restore();
  }

  // Cache the portrait; only resample the contact area during a gesture.
  const texture = document.createElement('canvas');
  const skin = document.createElement('canvas');
  let skinKey = '';
  function glow(c,x,y,w,h,color) {
    c.save(); c.translate(x,y); c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore();
  }
  let textureOwner=-1;
  function paintSkin(hair) {
    texture.width=900; texture.height=1080;
    const c=texture.getContext('2d',{willReadFrequently:true});
    c.setTransform(3,0,0,3,450,540);
    const path=(d,color,width)=>{
      const shape=new Path2D(d);
      if (width) { c.lineWidth=width; c.strokeStyle=color; c.stroke(shape); }
      else { c.fillStyle=color; c.fill(shape); }
      return shape;
    };

    path('M-138 170 Q-140 -48 -104 -128 C-80 -202 80 -202 104 -128 Q140 -48 138 170Z',hair);
    path('M-43 53 Q-39 128 -100 142 L100 142 Q39 128 43 53','#d08b72');
    glow(c,0,104,55,40,'#723732b0');
    const skinTone=c.createRadialGradient(-14,-47,9,0,-38,154);
    skinTone.addColorStop(0,'#ffe1c7');skinTone.addColorStop(.62,['#f6bba4','#efb696','#dd9d78','#edb59d'][state.customerIdx]);skinTone.addColorStop(1,'#a45949');
    if(head){c.fillStyle=skinTone;c.fillRect(-100,-137,200,243);}
    const mask=path('M0 -138 C-84 -140 -107 -103 -94 -12 C-88 34 -72 54 -41 83 Q0 124 41 83 C72 54 88 34 94 -12 C107 -103 84 -140 0 -138Z',skinTone);
    c.save(); c.clip(mask);
    // Texture-space marks stay anchored when the head turns. Bake once per customer.
    let seed=77+state.customerIdx*143;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    for(let i=0;i<900;i++){
      const x=random()*190-95,y=random()*245-139,w=2+random()*9;
      glow(c,x,y,w,w*.78,i%2?'#b04e3610':'#fff6d91a');
    }
    for(let i=0;i<24000;i++) {
      const x=random()*190-95,y=random()*245-139,r=.12+random()**2*.49;
      if((x/38)**2+((y-52)/14)**2<1 || ((Math.abs(x)-17)/9)**2+((y-17)/4)**2<1)continue;
      const slope=Math.sin(y*.08+x*.11)*.45;
      c.fillStyle='#fffae32c';c.beginPath();c.ellipse(x+.06,y+.26,r*1.33,r*.76,slope,0,Math.PI*2);c.fill();
      c.fillStyle='#83392121';c.beginPath();c.ellipse(x,y,r*1.12,r*.66,slope,0,Math.PI*2);c.fill();
      if(i%5===0){
        c.strokeStyle='#984a3912';c.lineWidth=.16;c.beginPath();c.moveTo(x,y);
        c.quadraticCurveTo(x+.5,y+slope,x+1.9*random(),y+slope*2+.42);c.stroke();
      }
    }
    glow(c,-5,-3,10,6,'#fff8e654');glow(c,-6,-19,4,17,'#fffaee3e');
    glow(c,-9,-99,69,37,'#fff7dd99');
    glow(c,0,81,41,21,'#ffe3c4cc');glow(c,0,67,31,8,'#8c353461');
    glow(c,0,21,37,13,'#84322ad9');glow(c,0,33,6,13,'#a15a434f');
    for (const sign of [-1,1]) {
      c.save();c.scale(sign,1);
      glow(c,58,3,41,38,'#df605672');glow(c,49,-11,33,18,'#ffe1c6bb');
      glow(c,38,-53,41,26,'#883b3597');glow(c,42,-46,28,13,'#ffe6c7cc');
      path('M14 -67 Q46 -85 76 -63 Q53 -75 28 -64 Q16 -58 14 -67',hair+'cb');
      path('M16 -42 Q41 -58 67 -44 Q40 -55 16 -42','#923e375e');
      path('M16 -39 Q42 -27 73 -45 Q45 -22 16 -39','#482728');
      for(let i=0;i<13;i++) {
        const x=37+2.4*i, y=-34-.02*(x-43)**2;
        path(`M${x} ${y} q4 2 8 ${-i*.38}`,hair,.48);
      }
      glow(c,16,-22,12,44,'#b2614f77');glow(c,24,9,12,14,'#943d34c0');
      glow(c,22,6,10,11,'#ffd6b7ee');
      path('M9 19 Q16 11 24 16 Q23 21 9 19','#773a31');
      glow(c,17,17,8,3,'#482321');
      path('M29 2 Q36 18 23 20 Q34 16 29 2','#9d493c9a');
      c.restore();
    }
    glow(c,-2,-26,15,46,'#fff4d9cc');glow(c,0,12,19,13,'#e08d76');
    glow(c,-2,1,22,17,'#ffd0ae');glow(c,-4,-2,12,8,'#fff3dadd');
    path('M-37 50 C-20 49 -12 36 0 44 C12 36 20 49 37 50 Q0 65 -37 50','#b95c59');
    path('M-37 50 Q0 58 37 50 C20 69 -20 69 -37 50','#de7d77');
    path('M-37 50 Q-12 51 0 53 Q15 51 37 50 Q0 58 -37 50','#873835');
    glow(c,-6,58,18,4,'#fff4de80');
    c.restore();
    if(head){c.fillStyle=hair;c.fillRect(-150,-180,300,44);c.fillRect(101,-180,49,360);c.fillStyle="#f7e9de";c.fillRect(-100,-153,200,21);path("M-100 -140 H100 V-85 Q85 -131 0 -130 Q-85 -131 -100 -85Z","#f7e9de");}
    path('M-105 -65 Q-93 -170 0 -162 Q110 -170 104 -64 Q88 -129 0 -130 Q-83 -133 -105 -65','#f7e9de');
  }
  function portrait(ang,zoom) {
    if(skin.width!==canvas.width || skin.height!==canvas.height){skin.width=canvas.width;skin.height=canvas.height;}
    const hair=['#42282a','#562f27','#302425','#8a7975'][state.customerIdx];
    if(textureOwner!==state.customerIdx){paintSkin(hair);textureOwner=state.customerIdx;}
    const c=texture.getContext('2d');
    skin.getContext('2d').clearRect(0,0,skin.width,skin.height);
    const out=skin.getContext('2d'), scale=DPR*R*zoom;
    if(head) return head.render(texture,out,ang,cx*DPR,cy*DPR,scale,state.view.pitch,hair);
    const pitch=state.view.pitch;
    if(!ang&&!pitch) return out.drawImage(texture,DPR*cx-1.5*scale,DPR*cy-1.8*scale,3*scale,3.6*scale);
    // Software fallback: project a depth grid, using a software depth buffer.
    const src=c.getImageData(0,0,900,1080).data,result=out.createImageData(skin.width,skin.height),dst=result.data;
    const stride=skin.width,buffer=new Float32Array(stride*skin.height).fill(-10);
    for(let j=0;j<1080;j+=3) for(let i=0;i<900;i+=3) {
      const x=(i-450)/300,y=(j-540)/300,z=depth(x,y);
      const [u,v]=pose(x,y,z,ang,pitch),px=Math.round(DPR*cx+scale*u),py=Math.round(DPR*cy+scale*v);
      const d=((z+.25)*Math.cos(pitch)+y*Math.sin(pitch))*Math.cos(ang)-x*Math.sin(ang);
      const r=Math.ceil(scale*.009),m=(j*900+i)*4;
      if(!src[m+3]) continue;
      for(let h=Math.max(0,py-r);h<=Math.min(skin.height-1,py+r);h++) for(let w=Math.max(0,px-r);w<=Math.min(stride-1,px+r);w++) {
        const k=h*stride+w;if(buffer[k]>d)continue;buffer[k]=d;
        for(let l=0;l<4;l++)dst[4*k+l]=src[m+l];
      }
    }
    out.putImageData(result,0,0);
  }

  function shiftAt(column) {
    const d=(column-contact.x)/(contact.tool==='ring'?17:28);
    const pull=['vacuum','tweezers'].includes(contact.tool);
    return contact.force*Math.exp(-d*d*2)*(pull ? -5-8*contact.lift : 7);
  }
  function drawNose(ang,zoom) {
    const key=[cx,cy,W,H,DPR,ang,state.view.pitch,zoom,state.customerIdx].join(':');
    if (key!==skinKey) { portrait(ang,zoom); skinKey=key; }
    ctx.drawImage(skin,0,0,W,H);
    if (contact.force<.01) return;
    const {x,y,force}=contact;
    ctx.save();ctx.beginPath();ctx.arc(x,y,40,0,Math.PI*2);ctx.clip();
    // Warp narrow vertical strips, fixing the outside edges on both sides.
    for(let i=-40;i<40;i+=2) {
      const h=shiftAt(x+i);
      ctx.drawImage(skin,(x+i)*DPR,(y-48)*DPR,2*DPR,48*DPR,x+i,y-48,2.2,48+h+.3);
      ctx.drawImage(skin,(x+i)*DPR,y*DPR,2*DPR,48*DPR,x+i,y+h,2.2,48-h);
    }
    ctx.globalAlpha=force;
    const up=shiftAt(x)<0;
    glow(ctx,x,y+(up?5:-5),34,22,'#9c382b9f');
    glow(ctx,x,y+(up?-9:8),28,17,'#fff4d8ef');
    ctx.restore();
  }

  function dot(c,x,y,r,color) {
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  // Small reusable relief maps: recessed rim, uneven cap, or an empty opening.
  const caps=['#39251e','#523429','#744832','#b28156','#efcb8c','#fff0c9'];
  const relief=new Map();
  function capTone(p){return p.broken?3:Math.min(5,Math.floor(p.seed*5.6)+(p.soft>.48?1:0));}
  function poreStamp(tone,variant){
    const key=tone*10+variant;
    if(relief.has(key))return relief.get(key);
    const stamp=document.createElement('canvas');stamp.width=stamp.height=80;
    const c=stamp.getContext('2d');c.setTransform(16,0,0,16,40,40);
    const pale=tone>=4,empty=tone<0;
    glow(c,0,.13,2.48,2.2,empty?'#a9473280':pale?'#ac493d88':'#8e412c77');
    glow(c,.12,.66,1.58,1.03,'#ffe2aeaa');
    const shape=new Path2D();
    for(let k=0;k<36;k++){
      const a=k*Math.PI/18,r=1+.075*Math.sin(3*a+variant)+.044*Math.sin(5*a-variant*3);
      shape.lineTo(Math.cos(a)*r,Math.sin(a)*r);
    }
    shape.closePath();
    const rim=c.createLinearGradient(0,-1.18,0,1.3);
    rim.addColorStop(0,pale?'#f4b38f66':'#7f392a99');rim.addColorStop(.48,pale?'#c5856066':'#944733ba');rim.addColorStop(1,'#ffe0b9c9');
    c.save();c.scale(1.31,1.23);c.fillStyle=rim;c.fill(shape);c.restore();
    const well=c.createRadialGradient(-.15,-.29,.1,0,0,1.07);
    well.addColorStop(0,empty?'#77352b':pale?'#c98255':'#48231b');well.addColorStop(1,empty?'#c78063':pale?'#d59b76':'#9a5a3d');
    c.fillStyle=well;c.fill(shape);
    if(!empty){
      c.translate(-.04,pale?-.29:-.1);c.scale(pale?1.03:.84,.93);
      const cap=c.createRadialGradient(-.34,-.4,.04,-.12,-.15,1.12);
      cap.addColorStop(0,pale?'#fffde8':tone<2?'#946e56':'#d3a47b');
      cap.addColorStop(.4,caps[tone]);cap.addColorStop(.79,caps[tone]);cap.addColorStop(1,pale?'#bd8554':'#371e19');
      c.fillStyle=cap;c.fill(shape);
      glow(c,-.36,-.49,.42,.17,pale?'#ffffffdc':'#fff6dd8c');
      glow(c,.36,.28,.35,.41,'#6a311c36');
    }
    relief.set(key,stamp);return stamp;
  }
  function filament(x,y,width,h,loops,tip,lean) {
    // Deposit overlapping, tapered beads along a curling, sagging centreline.
    const steps=Math.ceil(9+h*.55+loops*11),bend=Math.min(1,loops),w=Math.max(1.12,width);
    // One translucent silhouette beneath the strand, not a shadow per bead.
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(x,y);
    for(let i=1;i<=steps;i++){
      const t=i/steps,a=t*loops*5.35,fold=Math.min(5.5,h*.26)*bend*t**.63;
      ctx.lineTo(x+lean*t+fold*Math.sin(a)+t*w*.93,y-h*t*.81+fold*(.86*Math.cos(a)-.58+1.42*t*t)+w*.6);
    }
    ctx.strokeStyle='#692d1b2e';ctx.lineWidth=w*3.1;ctx.stroke();
    ctx.strokeStyle='#62221347';ctx.lineWidth=w*1.85;ctx.stroke();ctx.restore();
    let u=x,v=y;
    for(let i=0;i<=steps;i++) {
      const t=i/steps,a=t*loops*5.35,fold=Math.min(5.5,h*.26)*bend*t**.63;
      u=x+lean*t+fold*Math.sin(a);v=y-h*t+fold*(.86*Math.cos(a)-.58+1.42*t*t);
      const r=w*(.72+.44*Math.sin(t*Math.PI)+.08*Math.sin(a*1.7));
      dot(ctx,u+.28,v+.55,r*1.1,'#985f3b55');dot(ctx,u,v,r,'#cc965c');
      dot(ctx,u-r*.17,v-r*.11,r*.84,'#ffebbe');dot(ctx,u-r*.39,v-r*.31,r*.28,'#fffef6');
    }
    dot(ctx,u,v,w*.67,tip);
  }
  function drawPores() {
    const above=[];
    for(const p of state.pores) {
      const s=project(p);
      if(s.hidden) continue;
      const x=s.x,y=s.y+shiftAt(x)*Math.max(0,1-Math.abs(s.y-contact.y)/48);
      const r=s.r*(p.spot && p.poked ? .38:1);
      if(p.red>.01) {
        ctx.globalAlpha=p.red*(p.spot ? .84:.19);glow(ctx,x,y,r*4,r*4,'#de362688');ctx.globalAlpha=1;
      }
      if(p.spot && !p.poked) {
        const swell=1+.32*p.progress;ctx.save();ctx.translate(x,y);ctx.scale(swell,1+p.progress*.52);ctx.translate(-x,-y);
        glow(ctx,x,y,r*2.35,r*2.1,'#bd4335d9');
        glow(ctx,x+r*.09,y+r*.17,r*1.08,r*.94,'#a43d28bb');
        glow(ctx,x-r*.16,y-r*.29,r*1.09,r*.98,'#ffd1a9');
        ctx.translate(x-r*.08,y-r*.16);ctx.rotate(p.seed-.5);
        ctx.drawImage(poreStamp(5,Math.floor(p.seed*8)),-r,-r,2*r,2*r);ctx.restore();continue;
      }
      const press=['press','ring'].includes(state.tool), v=p.progress;
      const size=p.extracted?r*(.74+.34*(p.rebound||0)-.47*p.shrunk):r*(p.broken ? .73:1);
      const tone=p.extracted?-1:capTone(p);
      const variant=Math.floor(p.seed*71)%8;
      if(p.extracted && p.rebound>.01) {
        ctx.globalAlpha=Math.min(1,p.rebound)*.5;glow(ctx,x,y,r*2.2,r*1.9,'#ff9d8a99');ctx.globalAlpha=1;
      }
      if(!p.extracted && v>.01) {
        // The pinch raises a small mound; the pore mouth pulls open and blanches.
        const lift=press ? (.4+.6*contact.force)*v : v;
        glow(ctx,x,y-size*.75,size*(1.75+.8*lift),size*(1.45+.6*lift),'#fff5e3b0');
        glow(ctx,x,y+size*.62,size*(1.7+.7*lift),size*(.7+.34*lift),'#9c432c4d');
        glow(ctx,x,y,size*(1.5+.55*lift),size*(1.45+.5*lift),'#ffe6d36b');
      }
      ctx.save();ctx.translate(x,y);ctx.rotate(.68*Math.sin(variant*2+p.x*6));
      const open=1+Math.min(.46,v*.52);
      ctx.scale((.75+variant*.043)*Math.cos(state.view.angle*.84)*(p.extracted?1:open),1.08);
      ctx.drawImage(poreStamp(tone,variant),-size*2.5,-size*2.5,size*5,size*5);ctx.restore();
      if(!p.extracted) {
        const tip=caps[tone];
        if(p.progress>.01) above.push(()=>{
          const press=['press','ring'].includes(state.tool), vacuum=state.tool==='vacuum';
          const grow=Math.max(0,(v-.22)/.78);
          const tremor=press && p.busy && input.down ? Math.sin(p.clock*19+p.seed*40)*2.4*v*(1-v) : 0;
          const lean=vacuum?(input.x-x)*v*.84:press?(p.seed-.5)*14*grow+tremor:0;
          const loops=press?(p.broken ? .45:1.3+p.seed)*grow*Math.min(1,v*1.25):0;
          filament(x,y,size*(press&&!p.broken ? (.58+.28*emergence(v)):1),heightOf(p),loops,tip,lean);
        });
      }
      for(const d of p.debris) above.push(()=>{
        const fall=Math.min(1,d.age/FALL);
        ctx.save();ctx.translate(x,y);ctx.rotate(d.angle*fall);ctx.globalAlpha=d.alpha;
        if(d.kind==='plug') {
          const len=5+14*d.amount;
          const recoil=d.snapped ? Math.sin(fall*Math.PI)*4:0;
          if(fall<.8) {
            ctx.strokeStyle='#fff2bf';ctx.lineWidth=Math.max(.22,r*(1-fall));ctx.beginPath();ctx.moveTo(0,0);
            ctx.quadraticCurveTo(r*.52,-recoil,0,-fall*r*1.8-recoil);ctx.stroke();
          }
          filament(0,-fall*r*1.8-recoil,Math.min(r,3.4),len*(1-.48*fall),d.curl,d.tip||caps[2],fall*len*.32+d.lean*(1-fall));
        } else {
          const rad=(d.kind==='pus'?9:3.7)*(.2+.8*fall);
          const color=d.kind==='pus'?'#ffdf92':'#ae3029';
          dot(ctx,0,-rad,rad,color);dot(ctx,rad*.5,-rad*2,rad*.61,color);
          glow(ctx,-rad*.25,-rad*1.3,rad*.75,rad*.7,'#ffffffbe');
        }
        ctx.restore();
      });
    }
    above.forEach(paint=>paint());
  }
  // 0→1 extrusion: a pointed tip first pokes out, then the body slowly swells.
  function emergence(v) {
    v=Math.max(0,Math.min(1,v));
    if(v<.24){const u=v/.24;return .15*u*u*(3-2*u);}
    const u=(v-.24)/.76;return .15+.85*Math.pow(u,.78);
  }
  function heightOf(p) {
    const v=p.progress, base=5+portion(p,state.tool)*14;
    if(state.tool==='vacuum') return base*v*v*(1+.07*Math.sin(35*v));
    return base*emergence(v);
  }

  function drawPatch() {
    const a=state.patch;
    if(!a) return;
    const {x,y,w,h}=stripFrame(a),edge=a.edge*w;
    ctx.save();ctx.translate(x,y);
    ctx.save();ctx.beginPath();ctx.rect(-w,-2*h,w+edge,4*h);ctx.clip();ctx.scale(w,h);
    const fabric=ctx.createLinearGradient(-1,0,1,0);
    ['#e8d7ca','#fffaf4','#e3d2c2','#fff','#e4d2c6','#fffaf4','#ddc5b8'].forEach((c,i)=>fabric.addColorStop(i/6,c));
    ctx.globalAlpha=a.sizing ? .66:Math.min(1,.79+.21*a.t/STRIP_WAIT);
    ctx.fillStyle=fabric;ctx.fill(stripShape);ctx.clip(stripShape);
    ctx.scale(1/w,1/h);ctx.strokeStyle='#a776592b';ctx.lineWidth=.55;
    ctx.beginPath();for(let i=-w-h;i<w+h;i+=4){ctx.moveTo(i,-h);ctx.lineTo(i+h,h);ctx.moveTo(i,h);ctx.lineTo(i+h,-h);}ctx.stroke();ctx.restore();
    if(a.edge<1) {
      ctx.save();ctx.translate(edge,0);ctx.transform(-.57,-.48,0,.89,0,0);
      ctx.beginPath();ctx.rect(0,-2*h,w-edge,4*h);ctx.clip();
      ctx.save();ctx.translate(-edge,0);ctx.scale(w,h);ctx.fillStyle='#e2c6b2';ctx.fill(stripShape);ctx.restore();
      for(const q of a.items) {
        const u=q.u*w-edge,v=q.v*h;
        cone(ctx,{...q,x:u,y:v},q.amount*(4+3*q.seed),1.45);
      }
      ctx.restore();
      for(const q of a.items) {
        const gap=q.u*w-edge;
        if(gap>21) continue;
        const v=q.v*h;
        ctx.lineWidth=2.4-gap*.1;ctx.strokeStyle='#ffedbde0';ctx.beginPath();
        ctx.moveTo(edge+gap,v);ctx.quadraticCurveTo(edge,v+gap*.21,edge-.57*gap,.89*v-.48*gap);ctx.stroke();
      }
    }
    ctx.fillStyle='#ed5983';ctx.fillRect(edge-5,-h*.42,10,h*.84);
    ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.fillStyle='#673830';
    if(a.sizing) {
      for(const sign of [-1,1]) {
        dot(ctx,w*sign,0,15,'#fff');dot(ctx,w*sign,0,13,'#dc4879');
        ctx.fillStyle='white';ctx.fillText('↔',w*sign,4);
      }
      ctx.fillStyle='#673830';ctx.fillText('✥ 移动',0,4);
    }
    ctx.fillText(a.sizing?(a.handle?'拉两端调宽':`可调整 ${Math.max(0,(a.lockAt-performance.now())/1000).toFixed(1)}s`):a.ready?'← 从粉色边缘撕开':`晾干 ${(STRIP_WAIT-a.t).toFixed(1)}s`,0,-h-10);
    ctx.restore();
  }

  function drawParticles() {
    for (const q of state.particles) {
      const a = Math.max(0, q.life / q.max);
      ctx.save();
      ctx.globalAlpha = q.type === 'steam' ? a * 0.6 : a;
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawVacuum(x,y) {
    fitNozzle(x,y);
    const {nx,ny,nz}=nozzle||{nx:0,ny:0,nz:1};
    const r=radius('vacuum'), angle=Math.atan2(ny,nx), short=r*Math.max(.51,nz);
    const dx=nx*37,dy=-Math.min(86,y-15)+ny*10;
    const w=Math.min(39,r*.68),level=state.tank.length/state.capacity;
    ctx.save();ctx.translate(x,y);
    const rim=new Path2D();rim.ellipse(0,0,short,r,angle,0,Math.PI*2);
    ctx.fillStyle='#b8f3ff33';ctx.fill(rim);ctx.lineWidth=6;ctx.strokeStyle='#56332644';ctx.stroke(rim);
    ctx.lineWidth=3;ctx.strokeStyle=nozzle?'#defcff':'#ffabb1';ctx.stroke(rim);
    const glass=ctx.createLinearGradient(-r,0,r,0);
    ['#3d67799c','#e1fbff90','#b4f5ff0a','#c5f9ff55','#4b687bb0'].forEach((v,i)=>glass.addColorStop(i/4,v));
    const half=Math.hypot(short*Math.cos(angle),r*Math.sin(angle));
    ctx.fillStyle=glass;ctx.beginPath();ctx.moveTo(-half,0);ctx.lineTo(dx-w,dy);ctx.lineTo(dx+w,dy);ctx.lineTo(half,0);ctx.closePath();ctx.fill();
    ctx.fillStyle='#466579d9';ctx.beginPath();ctx.roundRect(dx-w-3,dy-12,2*w+6,14,5);ctx.fill();
    ctx.fillStyle='#d5f6ff';ctx.fillRect(dx-w,dy-5,w*2,2);
    ctx.fillStyle='#dffbff92';ctx.strokeStyle='#f2fdff';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.roundRect(dx-w,dy,w*2,39,8);ctx.fill();ctx.stroke();
    ctx.fillStyle='#daae69b0';ctx.fillRect(dx-w+3,dy+36-33*level,2*w-6,33*level);
    const now=performance.now();
    for(const [i,q] of state.tank.entries()) {
      const t=Math.min(1,(now-q.at)/360), u=dx+(q.seed-.5)*(2*w-9), v=dy+34-30*(i+1)/state.capacity;
      const px=(q.x-x)*(1-t)+u*t,py=(q.y-y)*(1-t)+v*t-10*Math.sin(t*Math.PI);
      dot(ctx,px,py,q.kind==='pus'?3.6:1.5,q.kind==='blood'?'#a54232':q.kind==='pus'?'#fff0a6':'#996032');
      if(q.kind==='plug')dot(ctx,px,py+1.4,1.1,'#ffdfa0');
    }
    ctx.restore();
  }
  function drawLens() {
    const tracking=input.down && !input.spent && ['press','ring','tweezers','needle'].includes(state.tool);
    const p=lens?.p || (tracking && input.target);
    if(!p || state.review || state.done || state.patch)return;
    const pos=project(p);
    if(pos.hidden)return;
    const x=pos.x,y=pos.y+shiftAt(pos.x)*Math.max(0,1-Math.abs(pos.y-contact.y)/48);
    const r=Math.min(78,W*.178,H*.185),lx=x<cx?W-r-9:r+9,ly=r+36;
    const crop=Math.max(31,r/2.05),sy=Math.max(crop,Math.min(H-crop,y-(lens?5:12)));
    ctx.save();
    if(lens && !(tracking && input.target))ctx.globalAlpha=Math.min(1,(FALL+LINGER-lens.age)/.14);
    ctx.save();ctx.beginPath();ctx.arc(lx,ly,r,0,Math.PI*2);ctx.clip();
    ctx.drawImage(canvas,(x-crop)*DPR,(sy-crop)*DPR,2*crop*DPR,2*crop*DPR,lx-r,ly-r,2*r,2*r);
    ctx.lineWidth=6;ctx.strokeStyle='white';ctx.stroke();ctx.restore();
    const label=p.spot && p.poked && p.debris.some(d=>d.kind==='pus') ? '已挤出 · 待擦净' : state.tool==='ring' && input.down ? `力度 ${Math.round(contact.force*100)}%` : `余 ${Math.round(100*p.remaining/p.mass)}% · 本次 ${input.used.size} 颗`;
    ctx.fillStyle='#503440df';ctx.fillRect(lx-55,ly+r+4,110,22);
    ctx.fillStyle='#fff';ctx.font='12px sans-serif';ctx.textAlign='center';ctx.fillText(label,lx,ly+r+19);ctx.restore();
  }
  function drawCursor() {
    if (state.tool==='vacuum' && !input.down && state.tank.some(q=>performance.now()-q.at<360)) {drawVacuum(input.x,input.y);return;}
    if (state.tool==='tweezers' && input.spent && (input.down || lens)) return;
    if (state.review || (!input.inside && !input.down) || state.done) return;
    const t = TOOLS.find((x) => x.id === state.tool);
    if (!t) return;
    const zoom = state.view.zoom;
    if (['press','ring','vacuum','tweezers'].includes(t.id)) {
      const p=input.down ? input.target : nearestPore(input.x,input.y,2.5);
      const pos=t.id==='tweezers' && p ? project(p) : input;
      const f=contact.tool===t.id ? contact.force : 0;
      const h=p ? heightOf(p) : 0;
      const x=pos.x, y=pos.y+(input.down ? shiftAt(pos.x) : 0);
      ctx.save();ctx.translate(x,y);ctx.lineCap='round';
      if (t.id==='vacuum') {
        ctx.restore();drawVacuum(pos.x,pos.y);ctx.save();
      } else if(t.id!=='tweezers') {
        paintInstrument(ctx,t.id,f,radius(t.id));
      } else for(const side of [-1,1]) {
        ctx.save();ctx.scale(side,1);
        const pinch=t.id==='tweezers';
        const gap=pinch ? (p?.r || 4)*.78+8*(1-Math.min(1,f*2) ) : radius(t.id)+6-10*f;
        ctx.translate(gap,pinch?-h:0);
        ctx.rotate(pinch ? .29 : .96);
        const metal=ctx.createLinearGradient(-6,0,6,0);
        ['#536477','#fafcff','#b9c9d3','#6a7889'].forEach((v,i)=>metal.addColorStop(i/3,v));
        ctx.fillStyle=metal;
        ctx.fill(new Path2D(pinch?'M-1 2 L-5 -78 L6 -78 L3 -10 L1 2Z':'M-4 0 L-6 -68 L6 -68 L4 0Z'));
        if(!pinch) {
          ctx.fillStyle='#fff4ee';ctx.beginPath();ctx.ellipse(0,0,10,6,0,0,7);ctx.fill();
          glow(ctx,0,2,10,6,'#cc937a99');
        }
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    if(t.id==='strip' && state.patch) return;
    ctx.save();ctx.translate(input.x,input.y);ctx.rotate(-.32);
    ctx.globalAlpha=input.down ? .76:.6;
    ctx.shadowColor='#653c3255';ctx.shadowBlur=6;
    if(t.id==='tissue' || t.id==='steam') {
      const towel=t.id==='steam';
      ctx.scale(radius(t.id)/48,radius(t.id)/48);ctx.fillStyle=towel?'#f8d8ca':'#fffdfa';
      ctx.beginPath();ctx.roundRect(-55,-39,110,78,towel?18:4);ctx.fill();
      ctx.shadowBlur=0;ctx.strokeStyle=towel?'#ce9b86':'#c0cedd';
      ctx.stroke(new Path2D('M-49 -32 H49 V32 H-49Z M-48 24 H48'));
      if(!towel) {ctx.save();ctx.scale(.25,.33);for(const q of state.stains)stain(ctx,q);ctx.restore();ctx.fillStyle='#d7e0e9';ctx.fill(new Path2D('M30 -39 L55 -15 L30 -15Z'));}
      else for(let i=-43;i<46;i+=5) ctx.fillRect(i,-28,1,48);
    } else if(t.id==='swab' || t.id==='needle') {
      ctx.rotate(.98);ctx.fillStyle='#8597aa';
      ctx.fill(new Path2D('M0 0 L-3 -45 H3 Z'));ctx.fillRect(-4,-100,8,58);
      ctx.fillStyle='#fafafa';ctx.fillRect(-2,-99,2,55);
      if(t.id==='swab') {ctx.fillStyle='#fffaf0';ctx.beginPath();ctx.ellipse(0,-3,radius(t.id),radius(t.id)*1.38,0,0,7);ctx.fill();}
    } else if(t.id==='toner') {
      ctx.fillStyle='#89dbff';ctx.fill(new Path2D('M0 -35 Q-34 8 0 9 Q34 8 0 -35'));
      glow(ctx,-6,-8,7,10,'#ffffff');
    } else {
      ctx.fillStyle='#fff';ctx.scale(60,30);ctx.fill(stripShape);
    }
    ctx.restore();
  }

  /* ---------- 反馈 ---------- */
  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(40, 180);
      state.particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        life: rand(0.5, 0.9), max: 0.9, size: rand(2, 5), color: color
      });
    }
  }

  function addShake(v) { state.shake = Math.max(state.shake, v); }

  function toast(msg) {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    wrap.appendChild(el);
    while (wrap.children.length > 3) wrap.removeChild(wrap.firstChild);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 320);
    }, 1500);
  }

  /* ---------- 音效 ---------- */
  let audioCtx = null;
  function beep(freq, dur, type) {
    if (!state.soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.value = 0.06;
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + dur);
    } catch (e) {}
  }

  /* ---------- HUD ---------- */
  function icon(id){return `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;}
  function refreshHUD() {
    $('left').textContent=state.total-state.cleansed;
    $('clean').textContent=state.cleansed;
    const residue=state.pores.filter(p=>p.debris.length).length;
    $('residue').hidden=!residue || state.total!==state.cleansed;
    $('residue').textContent=`待擦净 ${residue} 处`;
    $('soundBtn').innerHTML=icon(state.soundOn?'mute':'sound')+(state.soundOn?'静音':'开声音');
    const tool=TOOLS.find(t=>t.id===state.tool);
    $('gesture').lastElementChild.textContent=tool?'转动视角':'拖动旋转';
    $('mainAction').innerHTML=tool?`<strong>${tool.ico}</strong>${tool.name}`:icon('care')+'进入护理';
    $('paper').hidden=state.tool!=='tissue'||!state.stains.length;
    $('paper').textContent=`🧻 查看污渍 · ${state.stains.length}`;
    tankLabel();
    renderTools();
    renderCustomers();
    renderOptions();
  }

  function renderTools() {
    $('toolGrid').innerHTML=TOOLS.map(t=>`<button data-tool="${t.id}" class="tool-btn ${t.id===state.tool?'active':''}"><strong>${t.ico}</strong>${t.name}</button>`).join('');
  }
  function renderCustomers() {
    $('customerRow').innerHTML=CUSTOMERS.map((c,i)=>`<button data-cust="${i}" class="customer-btn ${i===state.customerIdx?'active':''}">${c.name}<br>${c.stars}</button>`).join('');
  }

  function renderOptions() {
    const box = $('toolOptions');
    const t = TOOLS.find((x) => x.id === state.tool);
    $('gesture').setAttribute('aria-pressed',String(!t));
    canvas.classList.toggle('view-mode',!t);
    if (!t) { box.innerHTML = '<div class="opt-title">拖动转头</div>上滑仰头，下滑低头。选工具后，再点一次该工具或点「转头」即可切回。'; return; }
    let html = '<div class="opt-title">' + t.ico + ' ' + t.name + '</div><div>' + t.tip + '</div>';
    if (t.id === 'vacuum') {
      const p = state.options.suction || 2;
      html += '<div class="opt-row">'
        + [1, 2, 3].map((n) => '<button class="opt-btn' + (p === n ? ' active' : '') + '" data-suction="' + n + '">' + ['弱档', '标准', '强效'][n - 1] + '</button>').join('')
        + '</div>';
      html += '<div class="opt-note">'
        + (p === 3 ? '强效吸力最猛，但很伤皮肤，泛红会飙升'
          : p === 2 ? '标准档位，平衡吸力和皮肤负担'
          : '弱档最温和，适合敏感肌')
        + '</div>';
    }
    if (t.id === 'press') html += '<div class="opt-note">角栓越硬越要先热敷，干挤容易泛红</div>';
    if (t.id === 'tweezers') html += '<div class="opt-note">按住黑头后慢慢往上拖，蒸软后能拔出一整根</div>';
    if (t.id === 'strip') html += '<div class="opt-note">' + (state.patch ? (state.patch.ready ? '从右边向左撕开' : '停手 2 秒后固定，再晾干 2.5 秒') : '点击鼻头贴上鼻贴') + '</div>';
    box.innerHTML = html;
  }

  function finish() {
    if (state.done) return;
    state.done = true;
    const total = state.total || 1;
    const rootRatio = state.roots / total;
    let stars = 3;
    if (state.irritation > 50 || rootRatio < 0.45) stars = 2;
    if (state.irritation > 85 || rootRatio < 0.18) stars = 1;
    const c = CUSTOMERS[state.customerIdx];
    $('resultStars').textContent = ['⭐☆☆', '⭐⭐☆', '⭐⭐⭐'][stars - 1];
    $('resultTitle').textContent = stars === 3 ? '焕然一新！' : stars === 2 ? '清理完成～' : '勉强清理完了…';
    $('resultStats').innerHTML =
      '<div class="stat">清理黑头<b>' + state.cleansed + ' / ' + state.total + '</b></div>'
      + '<div class="stat">拔出完整的根<b>' + state.roots + ' 个</b></div>'
      + '<div class="stat">皮肤泛红<b>' + Math.round(state.irritation) + '%</b></div>'
      + '<div class="stat">顾客<b>' + c.name + ' · ' + c.tag + '</b></div>';
    $('resultModal').hidden = false;
    beep(660, 0.1);
    setTimeout(() => beep(880, 0.14), 120);
    save();
    refreshHUD();
  }

  /* ---------- 工具选择 ---------- */
  function selectTool(id) {
    if(id===state.tool && !state.review && !state.patch) return enterView();
    const t = TOOLS.find((x) => x.id === id);
    if (!t) return;
    release();
    if(state.patch) return toast('请先撕完鼻贴');
    if(state.review) $('inspectClose').click();
    state.tool = id;
    state.patch = null;
    lastTool=id;
    if(id==='strip')resetFrame(1.65);
    beep(660, 0.04);
    const guide=distance && navigator.maxTouchPoints && id!=='strip' ? '指尖上方瞄准 · ' : '';
    $('hintBar').textContent = guide + t.name + '：' + t.tip;
    refreshHUD();
    save();
  }

  /* ---------- 事件绑定 ---------- */
  function lockTextGestures() {
    // 移动端长按会触发选中/放大镜/系统菜单（iOS 放大条纹、微信「拷贝·搜一搜」），统一拦掉
    const stop = (e) => { e.preventDefault(); };
    document.addEventListener('contextmenu', stop, true);
    document.addEventListener('selectstart', stop, true);
    document.addEventListener('dragstart', stop, true);
    document.addEventListener('gesturestart', stop, true);
    document.addEventListener('gesturechange', stop, true);
    document.addEventListener('dblclick', (e) => { if (e.target.closest && e.target.closest('canvas')) e.preventDefault(); }, true);
    // iOS Safari 的缩放会先发 touchmove（多指），用 passive:false 拦住；单指操作不受影响
    document.addEventListener('touchmove', (e) => {
      if (e.touches.length > 1) e.preventDefault();
    }, { passive: false });
    // 长按图片/按钮不弹菜单
    document.addEventListener('longpress', stop, true);
  }

  function bindEvents() {
    lockTextGestures();
    window.addEventListener('blur',()=>release());
    document.querySelector('.view-ctrls').addEventListener('click',e=>{
      if(state.patch) { e.stopPropagation();toast('请先撕完鼻贴'); }
    },true);
    $('recipe').onsubmit = e => { e.preventDefault(); startCustomer(state.customerIdx); };
    $('toolGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('.tool-btn');
      if (btn) {panel();selectTool(btn.dataset.tool);}
    });

    $('toolOptions').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-suction]');
      if (!btn) return;
      state.options.suction = Number(btn.dataset.suction);
      beep(560, 0.04);
      refreshHUD();
    });

    $('customerRow').addEventListener('click', (e) => {
      const btn = e.target.closest('.customer-btn');
      if (!btn) return;
      const i = Number(btn.dataset.cust);

      if (i === state.customerIdx && !state.done) { toast('正在护理这位顾客哦'); return; }
      startCustomer(i);
    });

    $('gesture').onclick=()=>{if(state.patch)return toast('请先撕完鼻贴');if(state.tool==='view') panel('angles');else enterView();};
    $('mainAction').onclick=()=>state.tool==='view'?selectTool(lastTool):panel('tools');
    $('near').onclick=()=>{if(state.patch)return;resetFrame(nearZoom());panel();};
    $('close').onclick=()=>panel();
    document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>panel(b.dataset.open));
    $('distance').value=distance;
    $('distance').oninput=e=>{distance=+e.target.value;previewOffset();save();};
    for(const b of document.querySelectorAll('[data-dir]')) b.onclick=()=>{direction=+b.dataset.dir;panel('position');save();};
    $('rotLeft').onclick=()=>turn(-.14,0);
    $('rotRight').onclick=()=>turn(.14,0);
    $('rotUp').onclick=()=>turn(0,.14);
    $('rotDown').onclick=()=>turn(0,-.14);
    $('rotReset').onclick=()=>{if(!state.patch){resetFrame(1);panel();}};
    $('zoomIn').onclick=()=>zoomTo(state.view.zoom+.4);
    $('zoomOut').onclick=()=>zoomTo(state.view.zoom-.4);
    canvas.onwheel=e=>{e.preventDefault();if(!state.patch)zoomTo(state.view.zoom-Math.sign(e.deltaY)*.22);};

    $('soundBtn').addEventListener('click', () => {
      state.soundOn = !state.soundOn;
      refreshHUD();
      save();
      if (state.soundOn) beep(700, 0.06);
    });

    $('retryCustomer').addEventListener('click', () => {
      $('resultModal').hidden = true;
      startCustomer(state.customerIdx);
    });

    $('nextCustomer').addEventListener('click', () => {
      const next=(state.customerIdx+1)%CUSTOMERS.length;
      $('resultModal').hidden = true;
      startCustomer(next);
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        panel();
      }
    });
  }

  /* ---------- 主循环 ---------- */
  let lastTs = 0;
  function loop(ts) {
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function init() {
    resize();
    bindEvents();
    const idx = state.customerIdx >= 0 && state.customerIdx < CUSTOMERS.length ? state.customerIdx : 0;
    startCustomer(idx);

    requestAnimationFrame(loop);
  }

  window.__bhDebug = { get lens(){return lens},contact,head, state: state, project: project, input: input, extract: extractPore, finish: finish };
  init();
})();
