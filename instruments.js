function paintInstrument(c,id,f,r) {
  const sheen=(x,y,X,Y,colors)=>{
    const g=c.createLinearGradient(x,y,X,Y);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
  };
  c.save();
  if(id==='press') for(const side of [-1,1]) {
    c.save();c.scale(side,1);c.translate(r*.78+12*(1-f),5-4*f);c.rotate(.53-.21*f);
    c.scale(.88-.15*f,.86+.14*f);
    const pad=new Path2D('M0 1 C0 -13 14 -18 29 -17 C44 -16 56 -12 63 -7 Q70 0 62 9 C54 16 37 19 22 17 Q0 15 0 1Z');
    // Fade the proximal end into the surrounding skin instead of drawing a long shaft.
    const patch=paintInstrument.pad ||= document.createElement('canvas');patch.width=180;patch.height=112;
    const scene=c;c=patch.getContext('2d');c.scale(2,2);c.translate(10,26);
    c.shadowBlur=9-6*f;c.shadowColor='#813e3199';c.shadowOffsetY=4;
    c.fillStyle=sheen(0,-18,0,18,['#d98468','#ffe1c5','#ffc4a4','#e88770','#ab5245']);c.fill(pad);
    c.shadowColor='transparent';c.strokeStyle='#af5c495e';c.lineWidth=.9;c.stroke(pad);
    c.fillStyle=sheen(4,0,33,0,['#fff7e8','#ffc9bf','#ee9890','#ffd1bf']);
    const nail=new Path2D('M7 -8 Q10 -14 24 -13 C36 -13 37 7 24 8 Q8 9 7 3Z');c.fill(nail);c.stroke(nail);
    c.strokeStyle='#fff8ecda';c.lineWidth=2;c.stroke(new Path2D('M10 3 Q8 -5 11 -8 M15 -10 Q21 -12 25 -10'));
    c.lineWidth=.8;c.strokeStyle='#a95e4c70';c.stroke(new Path2D('M47 -10 Q52 -2 47 10 M51 -6 Q54 -2 51 5'));
    c.globalCompositeOperation='destination-in';
    c.fillStyle=sheen(0,0,66,0,['#fff','#fff','#fff','#ffffff80','#ffffff00']);c.fillRect(-10,-26,90,56);
    c=scene;c.drawImage(patch,-10,-26,90,56);
    c.restore();
  } else {
    c.rotate(-.69);c.translate(0,-5*(1-f));
    const steel=['#47505c','#fff','#9eafbf','#435361','#e4f3ff'];
    c.fillStyle=sheen(-5,0,5,0,steel);c.fillRect(-2,r,4,23);c.beginPath();c.roundRect(-5,r+17,10,96,4);c.fill();
    c.fillStyle='#3e4c5d77';for(let i=23;i<74;i+=3)c.fillRect(-5,r+i,10,1);
    c.beginPath();c.ellipse(0,0,r,r*(.78+.22*f),0,0,7);c.lineWidth=5;c.strokeStyle='#71433699';c.stroke();
    c.lineWidth=3.6;c.strokeStyle=sheen(-r,-r,r,r,steel);c.stroke();c.lineWidth=.9;c.strokeStyle='#fff';c.stroke();
  }
  c.restore();
}
