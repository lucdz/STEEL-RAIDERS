/* Four original paint masks share a single atlas per livery. All artwork is
   generated locally, including the stencils on the armor and rocket pods. */
window.paintSkin=(()=>{
'use strict';
const T=THREE,cache=new Map(),hex=n=>'#'+n.toString(16).padStart(6,'0');
const side=[12,8,2024,184],top=[12,207,2024,324],nose=[12,548,1000,464],badge=[1032,548,1004,464];

function finish(id,skin){
 if(cache.has(id))return cache.get(id);
 const c=document.createElement('canvas');c.width=2048;c.height=1024;
 const ctx=c.getContext('2d'),[base,dark,ink,accent,light]=['base','dark','ink','accent','light'].map(k=>hex(skin[k]));
 let seed=7871+id,rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const rect=(x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h)};
 const poly=(col,...xy)=>{
  ctx.beginPath();ctx.moveTo(xy[0],xy[1]);
  for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);
  ctx.closePath();ctx.fillStyle=col;ctx.fill()
 };
 const stroke=(col,width,...xy)=>{
  ctx.beginPath();ctx.moveTo(xy[0],xy[1]);
  for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);
  ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()
 };
 const circle=(x,y,r,col)=>{ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=col;ctx.fill()};
 function star(x,y,r){
  ctx.save();ctx.translate(x,y);
  for(let j=0;j<6;j++){
   poly(light,-.065*r,0,-.052*r,-r,0,-r*1.1,.052*r,-r,.065*r,0);
   stroke(light,r*.085,-r*.25,-r*.81,0,-r*.54,r*.25,-r*.81);ctx.rotate(Math.PI/3)
  }
  circle(0,0,r*.23,light);circle(0,0,r*.105,accent);ctx.restore()
 }
 function skull(x,y,h){
  ctx.save();ctx.translate(x,y);ctx.scale(h/200,h/200);
  poly(light,-78,-60,-42,-98,42,-98,78,-60,85,-5,61,33,40,38,40,84,19,96,-19,96,-40,84,-40,38,-61,33,-85,-5);
  for(const s of [-1,1]){
   poly(ink,s*11,-15,s*68,-37,s*59,3,s*31,15,s*13,9);
   poly(accent,s*22,-10,s*57,-25,s*43,-8);
   rect(s*15-3,62,7,42,ink)
  }
  poly(ink,0,12,-13,40,13,40);ctx.restore()
 }
 function mark(x,y,h){
  // A slanted racing '07' cut from polygons so saved paint is font independent.
  ctx.save();ctx.translate(x,y);ctx.scale(h/200,h/200);ctx.transform(1,0,-.21,1,0,0);
  poly(light,-142,-70,-112,-98,-18,-98,6,-70,6,70,-18,98,-112,98,-142,70);
  rect(-92,-55,49,110,ink);
  poly(light,26,-98,154,-98,154,-55,93,98,38,98,105,-53,26,-53);ctx.restore()
 }
 function draw(area,kind){
  const [x,y,w,h]=area;
  ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.rect(-4,-4,w+8,h+8);ctx.clip();rect(-5,-5,w+10,h+10,base);
  const mid=w/2,short=kind==='nose'||kind==='badge',flank=kind==='side';
  switch(id){
   case 0: {
    // Irregular mirrored tiger stripes and enamel eyes.
    const pitch=short?218:248;
    for(let i=-1;i<=w/pitch+1;i++){
     const xx=i*pitch+rand()*62,reach=h*(.48+.4*rand());
     poly(accent,xx-57,-5,xx+114,-5,xx+22,reach*.57,xx-27,reach,xx-5,reach*.41);
     poly(ink,xx-36,-6,xx+78,-6,xx+12,reach*.48,xx-30,reach,xx-10,reach*.47);
     poly(ink,xx+152,h+6,xx+56,h+6,xx+86,h*.72,xx+162,h*(.2+.3*rand()),xx+121,h*.69);
     poly(dark,xx+195,h+8,xx+163,h+8,xx+174,h*.75,xx+212,h*.63)
    }
    if(short){
     for(const s of [-1,1]){
      ctx.save();ctx.translate(mid,h*.47);ctx.scale(s,1);
      poly(ink,40,46,147,-54,438,-152,364,-14,267,67,132,68);
      poly(light,109,26,366,-86,310,-8,206,29);
      poly(accent,149,20,329,-66,287,-8,208,18);
      poly(ink,228,-23,267,-41,233,14);ctx.restore()
     }
    }
    if(flank){
     poly(ink,0,16,362,49,170,h,0,h);
     for(let j=0;j<6;j++){
      const xx=8+j*52;
      poly(light,xx,36+j*4,xx+45,40+j*4,xx+21,128-j*7)
     }
    }
    break
   }
   case 1: {
    const step=short?144:161;
    for(let y=-step;y<h+step;y+=step*.78){
     for(let x=-step;x<w+step;x+=step){
      const xx=x+rand()*100,yy=y+rand()*59;
      const col=[dark,'#829ebe','#8bd2ee',light,light,'#abcdde',base,ink][Math.floor(rand()*8)];
      poly(col,xx,yy,xx+step*.7,yy-4,xx+step*1.48,yy+105,xx+step*.77,yy+147,xx-66,yy+109)
     }
    }
    if(short||flank){
     const r=h*.43;
     poly(ink,mid-r*1.42,h+10,mid-r*.9,-10,mid+r*1.42,-10,mid+r*.9,h+10);
     star(mid,h*.5,r*.86)
    }
    if(!short)for(const s of [1,2,3])poly(accent,s*78,0,s*78+40,0,s*78+136,h,s*78+96,h);
    break
   }
   case 2: {
    if(kind==='nose'){
     rect(mid-203,-4,406,h+8,light);rect(mid-24,-4,48,h+8,ink);
     for(const s of [-1,1])rect(mid+240*s-10,-5,20,h+10,light)
    }else{
     rect(-4,h*.22,w+8,h*.52,light);rect(-4,h*.44,w+8,h*.093,ink);
     const cell=h/(flank?3:5);
     for(let i=0;i<6;i++)for(let j=0;j<6;j++){
      const xx=w-(i+1)*cell*1.25,yy=j*cell;
      poly((i+j)%2?ink:light,xx+yy*.34,yy,xx+yy*.34+cell*1.26,yy,xx+(yy+cell)*.34+cell*1.26,yy+cell+1,xx+(yy+cell)*.34,yy+cell+1)
     }
     if(kind==='badge'||flank){
      const x=flank?mid:w*.412;
      poly(ink,x-h*.91,h+4,x-h*.68,-4,x+h*.91,-4,x+h*.68,h+4);
      mark(x,h*.5,h*.78)
     }
    }
    break
   }
   case 3: {
    for(let j=-1;j<w/240;j++){
     const a=j*240;
     poly(j%2?dark:'#983bdf',a,-5,a+148,-5,a+335,h+5,a+187,h+5)
    }
    for(const s of [-1,1]){
     ctx.save();ctx.translate(0,s<0?h:0);ctx.scale(1,s);
     const col=s<0?accent:light;
     const p=[-10,.16*h,w*.21,.16*h,w*.21+h*.25,.416*h,mid-h*.3,.416*h,mid-h*.1,.216*h,w*.715,.216*h,w*.715+h*.14,.356*h,w+10,.356*h];
     stroke(ink,h*.24,...p);stroke(col,h*.095,...p);
     for(const x of [w*.12,w*.65,w*.87]){
      const y=h*(x<w*.2?.16:x<w*.7?.216:.356);
      circle(x,y,h*.112,ink);circle(x,y,h*.069,col)
     }
     ctx.restore()
    }
    if(short){
     const r=h*.42,cy=h*.5;
     poly(ink,mid-r,cy,mid,cy-r,mid+r,cy,mid,cy+r);
     poly(light,mid+24,cy-r*.8,mid-99,cy+23,mid-12,cy+23,mid-39,cy+r*.8,mid+104,cy-28,mid+12,cy-28)
    }
    break
   }
   case 4: {
    const pitch=short?175:154;
    for(let j=0;j<9;j++){
     for(let i=-1;i<w/pitch+1;i++){
      const xx=i*pitch+(j%2)*pitch*.5,yy=h+28-j*pitch*.48;
      for(const [k,col] of [[0,ink],[9,j%3===0?accent:'#32bea0'],[16,dark],[33,base]]){
       poly(col,xx-pitch*.5+k,yy-116,xx+pitch*.5-k,yy-116,xx+pitch*.46-k,yy-61,xx,yy-k,xx-pitch*.46+k,yy-61)
      }
     }
    }
    if(short){
     for(const s of [-1,1]){
      ctx.save();ctx.translate(mid,h*.5);ctx.scale(s,1);
      poly(ink,7,27,257,-108,436,-160,362,1,161,89,44,76);
      poly(accent,27,51,104,-47,415,-152,375,-98,176,-16);
      poly(light,91,27,335,-57,267,21,156,42);poly(ink,196,-9,233,-24,207,37);ctx.restore()
     }
    }
    rect(-4,h*.89,w+8,h*.043,accent);break
   }
   case 5: {
    rect(-5,-5,w+10,h+10,ink);
    for(let i=-1;i<w/184+1;i++){
     const a=i*184;
     poly(dark,a,-7,a+85,-7,a+152,h+6,a+26,h+6);
     poly(light,a+32,-4,a+125,-4,a+110,h*.39,a+137,h*.86,a+62,h*.51);
     poly('#a99479',a+32,-4,a+57,-4,a+77,h*.44,a+137,h*.86,a+62,h*.51)
    }
    if(short||flank){
     circle(mid,h*.51,h*.58,ink);
     circle(mid,h*.51,h*.49,accent);circle(mid,h*.51,h*.466,ink);
     skull(mid,h*.5,h*.78)
    }
    break
   }
  }
  // Bare metal flecks along the exposed panel edges.
  for(let j=0;j<w*h/130;j++){
   const x=rand()*w,y=rand()*h;
   ctx.globalAlpha=.13+rand()*.27;
   rect(x,y,(rand()**6)*9+1,1+rand()*2,rand()<.5?'#141719':'#f4e6bc')
  }
  ctx.restore()
 }
 draw(side,'side');draw(top,'top');draw(nose,'nose');draw(badge,'badge');
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const mat=new T.MeshStandardMaterial({map,roughness:.61,metalness:.19,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 if(id===3){mat.emissiveMap=map;mat.emissive.set(0xb5b5b5)}
 cache.set(id,mat);return mat
}

return (root,{id,skin,type,deck,len,span,tw,hw,W,D})=>{
 const material=finish(id,skin),u=root.userData,groups=new Map();
 // Use the same transform as each removable skirt, so a blown panel takes
 // its paint with it. Coordinates run from the front of the tank to the rear.
 function patch(owner,area,point,cut=0,offset=0,scale=1){
  if(!groups.has(owner))groups.set(owner,{positions:[],uv:[],indices:[]});
  const {positions,uv,indices}=groups.get(owner),start=positions.length/3;
  const [x,y,w,h]=area;
  const coords=cut?[[cut,0],[1-cut,0],[1,cut],[1,1-cut],[1-cut,1],[cut,1],[0,1-cut],[0,cut]]:[[0,0],[1,0],[1,1],[0,1]];
  for(const [a,b] of coords){
   positions.push(...point(a,b));
   uv.push((x+(offset+scale*a)*w)/2048,1-(y+b*h)/1024)
  }
  for(let i=2;i<coords.length;i++)indices.push(start,start+i-1,start+i)
 }
 for(const s of [-1,1]){
  for(let i=0;i<5;i++){
   const z=(i-2)*len*.373,w=len*.364,owner=(i===0&&s===1||i===2&&s===-1)?u.armor[0]:(i===1||i===3&&s===1)?u.armor[1]:root;
   const rot=new T.Euler(.018*(i%2),0,s*.038,'YXZ');
   patch(owner,side,(a,b)=>{
    const p=new T.Vector3(s*.079,(.5-b)*.552,(.5-a)*(w-.017)).applyEuler(rot);
    return [p.x+s*(hw+.055),p.y+deck-.212,p.z+z]
   },0,id===2&&s<0?(i+1)/5:(4-i)/5,id===2&&s<0?-.2:.2);
   patch(owner,top,(a,b)=>[s*(span+(.5-b)*(tw+.068)),deck+.108,z+(.5-a)*(w-.052)],.065,(4-i)/5,.2)
  }
  if(type<2){
   const px=W*.42+.105,py=type===1?.67:.429;
   patch(u.turret,badge,(a,b)=>[s*(px+.338),py+.205-b*.483,-.31+(.5-a)*1.267],.045,id===2&&s<0?1:0,id===2&&s<0?-1:1);
   patch(u.turret,top,(a,b)=>[s*(px+(.5-b)*.68),py+.341,-.31+(.5-a)*1.382],0,.2,.5)
  }else{
   patch(u.turret,badge,(a,b)=>[s*(W*.408+.273),.343-b*.402,.137+(.5-a)*(D*.69-.39)],.055,id===2&&s<0?1:0,id===2&&s<0?-1:1)
  }
 }
 patch(root,nose,(a,b)=>{
  const z=(b-.5)*1.006,y=.107;
  return [(a-.5)*2.247,deck-.083+y*Math.cos(.31)-z*Math.sin(.31),len-.53+y*Math.sin(.31)+z*Math.cos(.31)]
 });
 for(const [owner,data] of groups){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));
  geo.setIndex(data.indices);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,material);
  mesh.receiveShadow=true;mesh.name='Livery • '+skin.name;
  owner.add(mesh)
 }
};
})();
