// Coordinates in face radii. The front UVs match the original hand-painted skin.
function buildHead() {
  const T=window.THREE;
  if(!T || !document.createElement('canvas').getContext('webgl2')) return null;
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,12);
  camera.position.z=5;
  const profile=[[-1.65,0],[-1.52,.61],[-1.34,.85],[-1.08,.95],[-.68,.985],[-.12,.94],[.25,.861],[.52,.737],[.83,.41],[.98,.18],[1.035,0]];
  function width(y) {
    const i=profile.findIndex(([v])=>v>=y);
    if(i<1) return 0;
    const [v,w]=profile[i-1], [end,r]=profile[i];
    return w+(r-w)*(y-v)/(end-v);
  }
  function surface(x,y,front=true) {
    const w=width(y), radial=Math.sqrt(Math.max(0,w*w-x*x));
    if(!front) return -.51-1.18*radial;
    const g=(u,v,a,b)=>Math.exp(-(((Math.abs(x)-u)/a)**2+((y-v)/b)**2));
    return -.51+radial*(.97+.32*g(0,.025,.173,.165)+.195*g(0,-.28,.125,.45)
      +.139*g(.212,.081,.085,.098)-.05*g(.16,.17,.061,.041)-.096*g(.43,-.45,.26,.14)
      +.064*g(.47,-.67,.32,.105)+.075*g(.51,-.08,.235,.2)+.123*g(0,.52,.36,.13)
      +.28*g(0,.852,.34,.22)+.22*g(0,.72,.63,.39));
  }
  const geo=new T.BufferGeometry(), vertices=[],uv=[],faces=[];
  const rows=180,cols=288;
  for(let i=0;i<=rows;i++) {
    const y=-1.65+i/rows*2.685;
    for(let j=0;j<=cols;j++) {
      const front=j<=cols/2;
      const phi=front ? (j/cols-.25)*2*Math.PI : Math.PI*(.5+(j-cols/2-1)/(cols/2-1));
      const x=width(y)*Math.sin(phi);
      vertices.push(x,-y,surface(x,y,front));
      uv.push(.5+(front?x:1.1)/3,.5-y/3.6);
      const n=i*(cols+1)+j;
      if(i<rows && j<cols && j!==cols/2) faces.push(n,n+cols+1,n+1,n+1,n+cols+1,n+cols+2);
    }
  }
  geo.setIndex(faces);geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({roughness:.73});
  const mesh=new T.Mesh(geo,mat);scene.add(mesh,new T.HemisphereLight(0xfffaf9,0xffeaea,2.25));
  const key=new T.DirectionalLight(0xfffaf6,1.27);key.position.set(-2,3,4);scene.add(key);
  const ray=new T.Raycaster(),normal=new T.Vector3();
  function hit(x,y,w,h) {
    ray.setFromCamera({x:2*x/w-1,y:1-2*y/h},camera);
    const q=ray.intersectObject(mesh,false)[0];
    if(!q) return null;
    normal.copy(q.normal||q.face.normal).transformDirection(mesh.matrixWorld);
    return {nx:normal.x,ny:-normal.y,nz:normal.z};
  }
  // Anchor the lower neck at the shoulders. Upper rings follow the skull.
  const rig=new T.Group();scene.add(rig);rig.add(mesh);mesh.position.z=.25;
  function mantle(color) {
    const geometry=new T.CylinderGeometry(1,1,1,64,24,true);
    const obj=new T.Mesh(geometry,new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.93}));
    scene.add(obj);return obj;
  }
  const locks=mantle(0x42282a),neck=mantle(0xd08b72);
  const v=new T.Vector3();
  function drape(obj,hair) {
    const g=obj.geometry,pos=g.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const t=Math.floor(i/65)/24,phi=i%65/64*Math.PI*2;
      const r=hair ? 1.13*Math.sqrt(1-Math.pow(Math.max(0,1-t*3),2))+.09*t : .4+.55*t**4;
      const x=r*Math.sin(phi),y=hair?2.04-4.09*t:-.32-1.6*t;
      const z=hair?-.98+.23*r*Math.cos(phi):-.56+.34*Math.cos(phi);
      const weight=hair?1-.85*t*t:1-t*t*(3-2*t);
      v.set(x,y,z+.25).applyQuaternion(rig.quaternion).add(rig.position);
      pos.setXYZ(i,x+(v.x-x)*weight,y+(v.y-y)*weight,z+(v.z-z)*weight);
    }
    pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
  }
  function render(texture,out,a,cx,cy,scale,pitch,hair) {
    const {width:w,height:h}=out.canvas;
    renderer.setSize(w,h,false);
    if(!mat.map) {mat.map=new T.CanvasTexture(texture);mat.map.colorSpace=T.SRGBColorSpace;mat.needsUpdate=true;}
    mat.map.needsUpdate=true;
    Object.assign(camera,{left:-cx/scale,right:(w-cx)/scale,top:cy/scale,bottom:(cy-h)/scale});
    camera.updateProjectionMatrix();
    rig.rotation.set(-pitch,a,0,'YXZ');rig.position.set(0,-.23*Math.sin(pitch),-.25);
    locks.material.color.set(hair);drape(locks,true);drape(neck,false);
    renderer.render(scene,camera);out.drawImage(renderer.domElement,0,0);
  }
  return {mesh,surface,render,hit};
}
