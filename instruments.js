function paintInstrument(c,id,f,r) {
  const sheen=(x,y,X,Y,colors)=>{
    const g=c.createLinearGradient(x,y,X,Y);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
  };
  c.save();
  if(id==='press') for(const side of [-1,1]) {
    c.save();c.scale(side,1);c.translate(r+16*(1-f),4-4*f);c.rotate(.53-.21*f);
    c.scale(1-.11*f,1+.18*f);
    const pad=new Path2D('M0 1 C0 -16 20 -19 36 -17 L120 -17 Q150 -33 220 -25 L660 -12 L660 65 L140 53 Q115 23 85 21 L33 17 C13 18 0 13 0 1Z');
    c.shadowBlur=9-6*f;c.shadowColor='#813e3199';c.shadowOffsetY=4;
    c.fillStyle=sheen(0,-18,0,18,['#d98468','#ffe1c5','#ffc4a4','#e88770','#ab5245']);c.fill(pad);
    c.shadowColor='transparent';c.strokeStyle='#af5c495e';c.lineWidth=.9;c.stroke(pad);
    c.fillStyle=sheen(4,0,33,0,['#fff7e8','#ffc9bf','#ee9890','#ffd1bf']);
    const nail=new Path2D('M7 -8 Q10 -14 24 -13 C36 -13 37 7 24 8 Q8 9 7 3Z');c.fill(nail);c.stroke(nail);
    c.strokeStyle='#fff8ecda';c.lineWidth=2;c.stroke(new Path2D('M10 3 Q8 -5 11 -8 M15 -10 Q21 -12 25 -10'));
    c.lineWidth=.8;c.strokeStyle='#a95e4c70';c.stroke(new Path2D('M47 -10 Q52 -2 47 10 M51 -6 Q54 -2 51 5'));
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
