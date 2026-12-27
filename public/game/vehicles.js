// STEEL RAIDERS • vehicle foundry. Local +Z is forward. Measurements in metres.
window.Vehicles=(()=>{
'use strict';
const T=THREE,V=T.Vector3, PI=Math.PI, TAU=2*PI, sides=[-1,1];
const colors=[0xe4a130,0xab3f2d,0x718154,0x5085a0,0xe8dbc1,0x525267,...TankSkins.map(s=>s.base)];
const paints=['Sunstorm','Oxide Red','Ranger','Cold Steel','Bone White','Blackout',...TankSkins.map(s=>s.name)];
const rubber=0x29272b,iron=0x515358,dark=0x343337,ash=0x77746c,trim=0xbab09e,edge=0xd4c6a4,rust=0x974229,gold=0xf2b33b,snow=0xfff1cd,red=0xcd3921,black=0x17171a,amber=0xff7728,blue=0x65edff,green=0x939057;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t;
function tint(c,k){return (clamp(((c>>16)&255)*k,0,255)<<16)|(clamp(((c>>8)&255)*k,0,255)<<8)|(clamp((c&255)*k,0,255)|0)}
function point(parent,x=0,y=0,z=0){const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
function ref(g,k,o){Object.defineProperty(g.userData,k,{value:o,writable:true,configurable:true});return o}
let seed=7107;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const bytes=new Uint8Array(128*128*4);
for(let i=0;i<bytes.length;i+=4){
 let c=215+rand()*40;if(rand()<.045)c*=.45+rand()*.4;
 if(rand()<.002)for(let j=0;j<Math.min(7,i/4);j++)bytes[i-4*j]=bytes[i+1-4*j]=bytes[i+2-4*j]=129;
 bytes[i]=bytes[i+1]=bytes[i+2]=c;bytes[i+3]=255;
}
const grain=new T.DataTexture(bytes,128,128,T.RGBAFormat);
grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.generateMipmaps=true;grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;grain.needsUpdate=true;
const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.69,metalness:.23,map:grain});
const lit=new T.MeshBasicMaterial({vertexColors:true}),fabric=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const burnt=new T.MeshLambertMaterial({vertexColors:true,color:0x504b4a}),cold=new T.MeshBasicMaterial({color:0x2b2527});
const shadowData=new Uint8Array(64*64*4);
for(let y=0;y<64;y++)for(let x=0;x<64;x++){
 const px=(x-31.5)/31.5,pz=(y-31.5)/31.5,dist=Math.pow(px**4+pz**4,.25);
 const j=(y*64+x)*4,falloff=clamp((1-dist)*2.46,0,1);
 shadowData[j]=shadowData[j+1]=shadowData[j+2]=255;shadowData[j+3]=Math.round(255*falloff*falloff*(3-2*falloff));
}
const shadowMap=new T.DataTexture(shadowData,64,64);
shadowMap.minFilter=shadowMap.magFilter=T.LinearFilter;shadowMap.needsUpdate=true;
const contactMat=new T.MeshBasicMaterial({color:0x271718,map:shadowMap,transparent:true,opacity:.63,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1});
function contact(root,parent,w,d){
 const mesh=ref(root,'contact',new T.Mesh(new T.PlaneGeometry(w,d),contactMat));
 mesh.rotation.x=-PI/2;mesh.position.y=.064;mesh.renderOrder=-4;parent.add(mesh);
}
const colorCache=new Map(),up=new V(0,1,0);
class Batch{
 constructor(){this.p=[];this.n=[];this.c=[];this.uv=[];this.ix=[];this.m=new T.Matrix4()}
 at(x,y,z,rx,ry,rz,build){
  const old=this.m;this.m=old.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z));
  build(this);this.m=old;
 }
 face(ps,col,reverse=false){
  if(reverse)ps=ps.slice().reverse();
  let c=colorCache.get(col);if(!c){c=new T.Color(col);colorCache.set(col,c)}
  const base=this.p.length/3,vs=ps.map(p=>new V(...p).applyMatrix4(this.m));
  const n=vs[1].clone().sub(vs[0]).cross(vs[2].clone().sub(vs[0])).normalize(),ny=Math.abs(n.y),nx=Math.abs(n.x),nz=Math.abs(n.z);
  for(let j=0;j<vs.length;j++){
   const a=vs[j];this.p.push(a.x,a.y,a.z);this.n.push(n.x,n.y,n.z);this.c.push(c.r,c.g,c.b);
   this.uv.push((nx>nz&&nx>ny?a.z:a.x)*.67,(ny>nx&&ny>nz?a.z:a.y)*.67);
   if(j>1)this.ix.push(base,base+j-1,base+j);
  }
 }
 loft(rings,col){
  const n=rings[0].length;this.face(rings[0],tint(col,.81),true);
  for(let i=1;i<rings.length;i++){
   const a=rings[i-1],b=rings[i],color=i===2?tint(col,1.24):col;
   for(let j=0;j<n;j++){let k=(j+1)%n;this.face([a[j],a[k],b[k],b[j]],color)}
  }
  this.face(rings[rings.length-1],col);
 }
 box(x,y,z,w,h,d,col,rx=0,ry=0,rz=0){
  const ring=a=>[[-w/2,a,-d/2],[-w/2,a,d/2],[w/2,a,d/2],[w/2,a,-d/2]];
  this.at(x,y,z,rx,ry,rz,b=>b.loft([ring(-h/2),ring(h/2)],col));
 }
 plate(x,y,z,w,h,d,col,cut=.1,taper=0,shift=0){
  const ring=(a,b,c,off)=>{
   const t=Math.max(.001,Math.min(cut,a*.9,b*.9)),l=z+off;
   return [[x-a+t,c,l-b],[x-a,c,l-b+t],[x-a,c,l+b-t],[x-a+t,c,l+b],[x+a-t,c,l+b],[x+a,c,l+b-t],[x+a,c,l-b+t],[x+a-t,c,l-b]];
  };
  const e=Math.min(h*.18,.046,w*.04,d*.04),tw=w/2*(1-taper),td=d/2*(1-taper);
  this.loft([ring(w/2,d/2,y-h/2,0),ring(tw,td,y+h/2-e,shift),ring(tw-e,td-e,y+h/2,shift)],col);
 }
 cyl(x,y,z,r,h,col,n=12,top=r,axis='y'){
  this.at(x,y,z,axis==='z'?PI/2:0,0,axis==='x'?-PI/2:0,b=>{
   const ring=(a,R)=>Array.from({length:n},(_,j)=>[Math.sin(TAU*j/n)*R,a,Math.cos(TAU*j/n)*R]);
   b.loft([ring(-h/2,r),ring(h/2,top)],col);
  });
 }
 pipe(a,b,r,c,n=8,top=r){
  const A=new V(...a),B=new V(...b),mid=A.clone().lerp(B,.5),delta=B.sub(A),l=delta.length(),old=this.m;
  this.m=this.m.clone().multiply(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up,delta.normalize())).setPosition(mid));
  this.cyl(0,0,0,r,l,c,n,top);this.m=old;
 }
 z(x,y,z,r,l,c,n=12,top=r){this.cyl(x,y,z,r,l,c,n,top,'z')}
 x(x,y,z,r,l,c,n=12,top=r){this.cyl(x,y,z,r,l,c,n,top,'x')}
 geo(){
  const g=new T.BufferGeometry();for(const [k,a,n] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['uv',this.uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,n));
  g.setIndex(this.ix);g.computeBoundingSphere();return g;
 }
 bake(parent,mat=metal){
  if(!this.ix.length)return null;
  const mesh=new T.Mesh(this.geo(),mat);parent.add(mesh);mesh.castShadow=mesh.receiveShadow=mat!==lit;return mesh;
 }
}
function pod(b,x,y,z,w,h,d,c){
 b.plate(x,y,z,w,h,d,c,.055);b.box(x,y+h*.43,z,w*1.035,.059,d*1.04,tint(c,1.14));
 for(const a of sides){b.box(x+a*w*.31,y+.012,z,.043,h+.045,d+.026,iron);b.box(x+a*w*.31,y+.02,z-d/2-.021,.076,.1,.026,trim)}
}
function grille(b,x,y,z,w,h,d,n=7){
 b.box(x,y,z,w,h,d,black);
 for(let i=0;i<n;i++)b.box(x,y+h*.52,z-d*.45+i*.9*d/(n-1),w*.97,.046,d*.42/n,ash,.24);
}
const digits=['1110111','0010010','1011101','1011011','0111010','1101011','1101111','1010010','1111111','1111011'];
function number(b,s,x,y,z,size,c){
 for(let i=0;i<s.length;i++){
  const d=digits[Number(s[i])],cx=x+(.5*(s.length-1)-i)*.77*size;
  [[0,.45,1],[.25,.23,0],[-.25,.23,0],[0,0,1],[.25,-.23,0],[-.25,-.23,0],[0,-.45,1]].forEach(([a,l,h],j)=>{
   if(d[j]==='1') b.box(cx+a*size,y+l*size,z,(h?.53:.124)*size,(h?.115:.38)*size,.012,c)
  });
 }
}
function teeth(b,x,y,z,w,h,side){
 b.box(x,y,z,.027,h,w,black);const p=x+side*.016;
 for(let j=0;j<7;j++){
  const a=z-w*.5+w*j/7,t=w/7,dy=h*(.28+.12*Math.sin(j*.8));
  b.face([[p,y+h*.45,a],[p,y+h*.45,a+t*.99],[p,y-h*.45+dy,a+t*.82]],snow,side<0);
  b.face([[p,y-h*.45,a],[p,y-h*.45,a+t*.97],[p,y-h*.45+dy*.91,a+t*.46]],edge,side>0);
 }
 b.box(x,y+.66*h,z+.24*w,.044,.063,.29*w,red,.24);
}
const temp=new T.Object3D();
function runningGear(root,b,span,half,tw,r,wheels,skin){
 const link=new Batch(),wheel=new Batch(),total=4*half+TAU*r,count=Math.ceil(total/(r*.63)),pitch=total/count;
 link.box(0,0,0,tw,.17,pitch*.92,iron);link.box(0,.078,0,tw*.805,.072,pitch*.63,rubber);
 link.box(0,.106,-pitch*.33,tw*1.032,.067,pitch*.13,ash);
 for(const s of sides)link.box(s*tw*.446,.069,0,tw*.085,.067,pitch*.85,trim);
 const wr=r*.88;wheel.x(0,0,0,wr,tw*.86,rubber,14);
 for(const s of sides){
  wheel.x(s*tw*.42,0,0,wr*.812,.075,ash);wheel.x(s*tw*.45,0,0,wr*.67,.068,dark);
  wheel.x(s*tw*.54,0,0,wr*.31,.11,iron,10);wheel.x(s*(tw*.54+.06),0,0,wr*.186,.042,trim,6);
  if(skin){
   wheel.x(s*(tw*.54+.085),0,0,wr*.205,.045,skin.accent,8);
   wheel.x(s*(tw*.54+.112),0,0,wr*.116,.024,skin.ink,6);
   for(let j=0;j<14;j++){
    const a=j*TAU/14;
    wheel.box(s*(tw*.45+.042),wr*.737*Math.cos(a),wr*.737*Math.sin(a),.037,wr*.083,wr*.334,skin.base,a)
   }
  }
  for(let j=0;j<5;j++){const a=j*TAU/5;wheel.box(s*tw*.5,wr*.443*Math.cos(a),wr*.443*Math.sin(a),tw*.096,wr*.47,wr*.123,ash,a)}
  b.box(s*span,r+.11,0,tw*.53,r*1.38,half*2.07,dark);b.box(s*span,r*1.92+.09,0,tw*.89,.19,half*2.13,black);
 }
 const tracks=new T.InstancedMesh(link.geo(),metal,count*2),rolls=new T.InstancedMesh(wheel.geo(),metal,wheels*2);
 for(const inst of [tracks,rolls]){
  root.add(inst);inst.castShadow=inst.receiveShadow=true;inst.instanceMatrix.setUsage(T.DynamicDrawUsage);
  inst.boundingSphere=new T.Sphere(new V(0,r,0),half+r+span+tw);
 }
 const gear={tracks,rolls,count,pitch,total,phase:0,span,half,tw,r,wheels};ref(root,'gear',gear);driveGear(gear,0,0,null,1);
}
function driveGear(g,travel,steer,S,hp){
 const {tracks,rolls,count,pitch,total,span,half,r,wheels}=g,mid=r+.126;
 for(let j=0;j<2;j++){
  const sign=j===0?1:-1,front=S?clamp(S[j]||0,-.38,.38):0,rear=S?clamp(S[j+2]||0,-.38,.38):0,dist=travel-sign*steer,broken=hp<.28&&j===1;
  for(let i=0;i<count;i++){
   let d=((pitch*i+dist)%total+total)%total,theta=0,z,y;
   if(d<2*half){z=-half+d;y=r}
   else if((d-=2*half)<PI*r){theta=d/r;z=half+r*Math.sin(theta);y=r*Math.cos(theta)}
   else if((d-=PI*r)<2*half){z=half-d;y=-r;theta=PI}
   else{theta=PI+(d-2*half)/r;z=-half+r*Math.sin(theta);y=r*Math.cos(theta)}
   const fall=broken&&z<-half*.57&&y>.05;
   temp.position.set(sign*span+(fall?-.21:0),mid+y+mix(rear,front,clamp(.5+z/(2*half),0,1))-(fall?.5:0),z);
   temp.rotation.set(theta,fall?.33:0,fall?-.48:0);temp.scale.setScalar(broken&&z<-half&&y<.1?.001:1);
   temp.updateMatrix();tracks.setMatrixAt(j*count+i,temp.matrix);
  }
  for(let i=0;i<wheels;i++){
   const t=i/(wheels-1),buckled=broken&&i===0;
   temp.position.set(sign*span,mid+mix(rear,front,t),mix(-half,half,t));temp.rotation.set(dist/(r*.88),0,buckled?-.48:0);
   temp.scale.setScalar(buckled?.82:1);temp.updateMatrix();rolls.setMatrixAt(j*wheels+i,temp.matrix);
  }
 }
 temp.scale.setScalar(1);tracks.instanceMatrix.needsUpdate=true;rolls.instanceMatrix.needsUpdate=true;
}
function commander(b,x,y,z,coat){
 b.cyl(x,y,z,.357,.08,iron);b.cyl(x,y+.05,z,.285,.04,black);b.box(x,y+.235,z-.277,.575,.43,.087,coat,-.24);
 b.box(x,y+.246,z-.326,.38,.208,.058,tint(coat,.65),-.24);
 b.cyl(x,y+.181,z,.217,.32,0x64432e,8,.18);b.cyl(x,y+.332,z,.201,.105,red,9,.186);
 b.cyl(x,y+.47,z,.147,.24,0x8a5d3c,10,.171);b.cyl(x,y+.599,z,.196,.17,0x423c31,12,.163);
 b.cyl(x,y+.698,z,.162,.077,0x746043,12,.085);b.box(x,y+.61,z,.055,.241,.356,0x9a754b);
 b.box(x,y+.556,z,.345,.083,.34,black);
 for(const s of sides){
  b.x(x+s*.18,y+.516,z,.102,.065,dark);b.x(x+s*.21,y+.516,z,.072,.028,ash);
  b.z(x+s*.083,y+.556,z+.155,.092,.048,gold);b.z(x+s*.083,y+.556,z+.188,.072,.028,0x4292a3);
  b.z(x+s*.083-.015,y+.584,z+.205,.027,.013,snow,6);
  b.pipe([x+s*.168,y+.241,z],[x+s*.274,y+.091,z+.154],.079,0x795a39);
 }
}
function banner(root,x,y,z,c){
 const pole=new Batch(),b=new Batch();pole.cyl(x,y+.87,z,.022,1.75,iron,7);pole.cyl(x,y+.15,z,.056,.31,ash,7);pole.cyl(x,y+1.76,z,.043,.102,gold,7);pole.bake(root);
 const flag=point(root,x,y+1.685,z),pos=(u,t,eps=0)=>[-u*.88,-.5*t-.11*u+.06*Math.sin(8*u),-u*.43+.055*Math.sin(7*u)+eps];
 for(let j=0;j<10;j++){
  const u=j/10,t=(j+1)/10,end=j===9?.73:1;
  b.face([pos(u,0),pos(t,0),pos(t,end),pos(u,1)],c);
  if(j<9){
   const a=j<5?.12+.105*j:.645-.104*(j-5),d=j<5?a+.105:a-.104;
   for(const s of sides)b.face([pos(u,a,.01*s),pos(t,d,.01*s),pos(t,d+.155,.01*s),pos(u,a+.155,.01*s)],snow);
  }
 }
 const mesh=b.bake(flag,fabric);mesh.castShadow=false;
 const posAttr=mesh.geometry.attributes.position;ref(root,'flag',{flag,posAttr,base:new Float32Array(posAttr.array)});
}
function make(type=0,paint=0){
 const id=paint-6,skin=TankSkins[id];
 const root=new T.Group(),u=root.userData,p=colors[paint]||colors[0],d=skin?.dark??tint(p,.68),stripe=skin?.light??(paint===4?dark:snow);
 const b=new Batch(),l=new Batch(),t=new Batch(),e=new Batch(),a1=new Batch(),a2=new Batch(),g=new Batch(),fl=new Batch(),crew=new Batch();
 u.type=type;u.travel=0;ref(root,'exhausts',[]);ref(root,'spinners',[]);ref(root,'parts',[]);
 const span=[1.56,1.4,1.73,1.57,1.52][type],half=[2.52,2.32,2.68,2.43,2.58][type],tw=type===2?1:.84,r=type===1?.505:type===2?.67:.593;
 const hw=span+tw/2,deck=2*r+.45,len=half+r,glow=skin?.light??(type===4?blue:amber),accent=skin?.accent??(type===4?0x60e8ff:paint===1?gold:red);
 u.paint=paint;
 runningGear(root,b,span,half,tw,r,type===2?6:5,skin);
 b.plate(0,.86,0,span*1.64,.91,len*1.97,dark,.24,.025);
 b.plate(0,deck-.32,0,2*hw-.18,.55,len*1.972,d,.35,.063,-.06);
 b.plate(0,deck-.035,0,hw*1.48,.22,len*1.81,p,.28,.07,-.14);
 b.box(0,deck-.083,len-.53,2.27,.21,1.02,p,.31);
 b.box(0,deck-.365,len-.04,2.42,.19,.16,ash);
 // The lower glacis, towing eyes, maintenance bolts, and armored driver viewport.
 b.plate(0,deck-.67,len-.147,2.338,.762,.488,iron,.156,.079,-.062);
 b.box(0,deck-.67,len+.073,1.489,.444,.115,dark,.062);
 for(let j=-3;j<=3;j++){
  const X=j*.181;
  b.box(X,deck-.67,len+.139,.118,.416,.085,ash,.06);
  b.box(X,deck-.668,len+.184,.087,.185,.042,iron,.06);
 }
 for(const s of sides){
  b.z(s*.962,deck-.539,len+.06,.166,.208,trim,8);b.z(s*.962,deck-.539,len+.174,.094,.038,black,8);
  b.box(s*.875,deck-.231,len-.039,.133,.211,.103,d,.246);
  if(!skin){
   b.box(s*.71,deck-.024,len-.561,.109,.049,.982,stripe,.31);
   b.box(s*.598,deck-.024,len-.561,.032,.047,.982,stripe,.31);
  }
  b.box(s*.972,deck+.091,len-1.156,.41,.108,.578,d,.018);
  for(let j=-1;j<=1;j++)b.box(s*.972,deck+.147,len-1.156+j*.13,.284,.041,.061,iron,.24);
 }
 b.plate(0,deck+.125,len-1.15,.935,.183,.521,iron,.118,.146);
 b.box(0,deck+.154,len-.899,.633,.102,.078,black);
 l.box(0,deck+.162,len-.854,.509,.047,.025,0x8fced1);
 b.box(0,deck+.247,len-1.14,.719,.051,.388,p);
 b.box(0,deck-.866,-len-.19,1.956,.143,.072,black);
 for(let j=-4;j<=4;j++)b.box(.212*j,deck-.869,-len-.237,.107,.156,.029,0xf4a126,0,0,.49);
 for(const s of sides){
  b.z(s*.959,deck-.653,-len-.199,.116,.174,trim,8);
  b.z(s*.959,deck-.653,-len-.292,.061,.023,black,8);
 }
 b.box(0,deck-.632,-len+.04,span*1.49,.65,.18,dark);
 b.plate(0,deck-.857,-len+.025,span*1.53,.19,.39,iron,.07);
 b.box(0,deck-.49,-len-.075,1.55,.32,.105,black);
 for(let i=0;i<15;i++)b.box((i-7)*.093,deck-.49,-len-.137,.045,.31,.055,ash,.02,0,.07);
 for(const s of sides){
  const x=s*span,out=s*(hw+.055),z=-len;
  b.plate(x,deck-.062,0,tw+.17,.175,len*1.96,iron,.13);
  for(let i=0;i<5;i++){
   const q=(i-2)*len*.373,A=i===0&&s===1||i===2&&s===-1?a1:i===1||i===3&&s===1?a2:b;
   const col=i===1?d:(i===3&&type===3?accent:p),w=len*.364;
   A.plate(x,deck+.044,q,tw+.12,.125,w,col,.076);
   A.box(out,deck-.212,q,.155,.567,w,col,.018*(i%2),0,s*.038);
   A.box(out+s*.084,deck-.463,q,.024,.052,w-.04,skin?.accent??ash);
   for(const m of sides){
    A.x(out+s*.091,deck-.021,q+m*(w/2-.12),.048,.048,trim,6);
    A.cyl(x+m*.28,deck+.127,q-w*.36,.045,.044,ash,6);
   }
   // Small bare steel chips and oxidised scratches in high-wear areas.
   const az=q+.43*w;
   for(let j=0;j<6;j++){
    const px=x+.66*(rand()-.5),pz=az-rand()*.29,cl=rand()<.46?ash:d,sz=.012+rand()*.06;
    A.face([[px,deck+.108,pz],[px+sz,deck+.108,pz+.039],[px+sz*1.3,deck+.108,pz+.018]],cl);
   }
   A.box(x+.19*s,deck+.11,q-w*.431,.317,.012,.022,trim);
   if(!skin&&(i===2||i===1))A.box(out+s*.092,deck-.208,q,.032,.49,.125,stripe,.31);
  }
  if(!skin)teeth(b,s*(hw+.147),deck-.238,.753*len,1.1,.335,s);
  b.box(x,deck-.01,len-.137,tw*.83,.292,.155,dark);l.box(x,deck-.016,len-.05,tw*.55,.143,.045,skin?.light??0xffedb9);
  b.box(x,deck-.02,z+.109,tw*.79,.26,.153,dark);l.box(x,deck-.022,z+.024,tw*.53,.097,.045,0xff4325);
  if(!skin){
   b.box(x,deck+.108,len*.711,.163,.017,.8,stripe);
   b.box(x+s*.19,deck+.108,len*.711,.052,.018,.8,stripe);
  }
  const ex=s*.956;
  e.z(ex,deck-.234,z+.309,.248,.88,iron,12,.212);e.z(ex,deck-.234,z-.132,.247,.196,ash);
  e.z(ex,deck-.234,z-.234,.206,.022,black);l.z(ex,deck-.234,z-.247,.153,.022,glow);
  l.z(ex,deck-.234,z-.261,.078,.023,0xffd88b);
  u.exhausts.push(point(root,ex,deck-.234,z-.261));
  e.pipe([ex,deck-.29,z+.19],[s*.79,deck+.25,z+.526],.108,rust);
  e.pipe([s*.79,deck+.25,z+.526],[s*.79,deck+.25,z+1.22],.102,ash);
  for(let j=0;j<4;j++){
   const zz=z+.565+j*.21;
   e.box(.519*s,deck+.24,zz,.36,.25,.16,iron,.01,0,s*.43);
   e.box(.508*s,deck+.368,zz,.33,.07,.155,trim,.01,0,s*.43);
   e.cyl(.75*s,deck+.346,zz,.047,.09,rust,7);
  }
  pod(s===1?a1:b,x,deck+.304,z+1.24,tw*.84,.354,1.027,skin?.dark??(s===1?green:d));
  b.box(x,deck+.186,z+.48,tw*.79,.161,.39,iron);
  b.box(x,deck+.28,z+.48,.151,.031,.36,gold);
  if(type===1||type===3){
   for(let j=0;j<2;j++){
    const X=x+s*(j-.5)*.28;
    b.pipe([X,deck+.19,z+.82],[X,deck+.83+.15*j,z+.263],.128,iron);
    b.cyl(X,deck+.951+.15*j,z+.263,.139,.268,ash,9);b.cyl(X,deck+1.089+.15*j,z+.263,.102,.028,black,9);
   }
  }
  if(type===3){
   b.box(.96*s,.785,len+.149,2.11,.86,.24,dark,.24,s*.19);
   b.box(.96*s,.69,len+.245,2.11,.53,.167,accent,.24,s*.19);
   for(let j=0;j<4;j++)b.z((j*.514+.251)*s,.66,len+.60-.096*j,.205,.745,trim,5,.01);
  }
  if(type===4){
   b.plate(x,deck+.234,.68,tw*.83,.286,3.7,skin?.dark??dark,.285,.21,-.23);
   l.box(x,deck+.39,.62,.105,.032,2.88,skin?.light??blue);
  }
 }
 e.plate(0,deck+.145,-len+.816,.753,.367,1.248,iron,.103,.14);
 grille(e,0,deck+.347,-len+.822,.606,.064,1.05);
 for(let i=0;i<6;i++)e.box(0,deck+.39,-len+.37+i*.153,.41,.019,.029,rust);
 b.cyl(0,deck+.147,.274,1.21,.215,dark,18);b.cyl(0,deck+.266,.274,1.136,.122,ash,18);
 const y=deck+.688,turret=ref(root,'turret',point(root,0,y,.27)),gun=ref(root,'gun',point(turret,0,.02,.77));
 const tube=ref(root,'tube',point(gun)),rooftop=type===2?.685:type===4?.38:.505;
 const W=[2.87,2.1,3.35,2.77,3.14][type],D=[2.75,2.23,2.95,2.46,3.31][type];
 t.plate(0,-.169,0,W,.47,D,skin?.ink??dark,.45,.051);
 t.plate(0,.078,-.033,W+.04,(rooftop-.085)*1.9,D,p,.48,type===4?.38:.175,-.096);
 t.plate(0,rooftop-.066,-.144,W*.73,.166,D*.717,d,.226,.04);
 t.box(0,.007,-D/2-.009,W*.635,.578,.218,iron);
 t.box(0,.01,-D/2-.092,W*.573,.458,.129,p);
 number(t,['07','21','88','13','04'][type],0,.016,-D/2-.167,.323,stripe);
 for(const s of sides){
  t.box(s*W*.21,.01,-D/2-.165,.097,.346,.018,stripe,0,0,-.28);
  t.plate(s*W*.408,.094,.137,.46,.53,D*.69,p,.129,.171);
  if(skin&&type>=2)t.box(s*(W*.408+.222),.14,.137,.096,.435,D*.69-.342,d);
  if(!skin)t.box(s*(W*.408+.222),.086,-.112,.038,.326,.141,stripe,.28);
  for(let j=0;j<4;j++)t.x(s*(W*.408+.235),-.071,j*.346-.62,.041,.048,trim,6);
  t.box(s*.741,.171,D*.36,.55,.275,.277,dark);
  fl.box(s*.741,.183,D*.36+.148,.381,.087,.036,skin?.light??(type===4?blue:0xffbd55));
  if(type===0||type===1){
   const px=s*(W*.42+.105),py=type===1?.67:.429;
   t.plate(px,py,-.31,.67,.606,1.425,skin?.dark??iron,.075,.018);
   t.box(px,py+.285,-.31,.698,.106,1.401,p);
   for(const ax of sides)for(const ay of sides){
    t.z(px+.156*ax,py+.141*ay,.428,.127,.142,black,8);
    t.z(px+.156*ax,py+.141*ay,.541,.092,.201,skin?.accent??red,8,.016);
    t.z(px+.156*ax,py+.141*ay,-1.05,.114,.087,ash,8);
    t.z(px+.156*ax,py+.141*ay,-1.1,.078,.032,black,8);
   }
  }
  if(type===2){
   for(let j=0;j<4;j++){
    t.pipe([s*1.319,.274,-.91+j*.456],[s*1.607,.824,-1.1+j*.456],.166,dark,9);
    t.cyl(s*1.616,.832,-1.1+j*.456,.141,.083,rust);
   }
  }
 }
 commander(crew,.372,rooftop+.025,-.23,p);
 t.cyl(-.443,rooftop+.068,-.19,.317,.117,iron);
 t.plate(-.443,rooftop+.177,-.193,.424,.163,.451,p,.07);
 fl.box(-.443,rooftop+.188,.042,.32,.093,.027,0x71d3da);
 t.cyl(.736,rooftop+.51,-.648,.013,1.1,black,6);t.cyl(.736,rooftop+1.076,-.648,.028,.067,trim,6);
 banner(root,-span+.029,deck+.487,-len+1.171,skin?.base??(paint===1?black:red));
 u.roofY=y;const mlen=[3.87,3.29,4.012,2.246,4.444][type];
 if(type===0||type===2){
  const r=type===2?.291:.154;
  g.z(0,0,mlen*.48,r,mlen,iron,14,r*.84);
  g.z(0,0,.48,r*1.93,1.48,dark,12,r*1.57);
  g.z(0,0,.59,r*2.033,.68,p,12,r*1.862);
  for(const z of [1.168,1.356,2.04,mlen-.58])g.z(0,0,z,r*1.253,.123,skin?.accent??ash);
  g.z(0,0,mlen-.414,r*1.49,.739,tint(p,.89),12,r*1.68);
  g.z(0,0,mlen-.126,r*1.831,.251,iron,12,r*1.73);
  g.z(0,0,mlen+.007,r*1.351,.029,black,12);
  for(const s of sides)for(let j=0;j<3;j++)g.box(s*r*1.47,0,mlen-.324-j*.153,r*.283,r*.98,.095,black);
 }else if(type===1||type===3){
  const n=type===1?6:3;
  for(const s of sides){
   const off=s*(type===1?.584:.327),bar=new Batch(),pivot=point(tube,off,0,0);u.spinners.push(pivot);
   g.z(off,0,.438,.36,1.152,iron,10);g.z(off,0,.858,.377,.344,p,10);
   for(let j=0;j<n;j++){
    let x=.18*Math.sin(TAU*j/n),y=.18*Math.cos(TAU*j/n),rad=type===1?.075:.143;
    bar.z(x,y,mlen*.54,rad,mlen*.925,ash,8);bar.z(x,y,mlen+.031,rad*.772,.062,black,8);
   }
   for(const z of [1.18,mlen-.48,mlen-.18])bar.z(0,0,z,type===1?.277:.339,.15,z>mlen-.3?d:iron);
   bar.bake(pivot);
  }
 }else{
  g.plate(0,0,.559,1.016,.688,1.238,iron,.223,.16);
  const electron=new Batch();
  for(const s of sides){
   g.box(s*.237,0,2.57,.236,.274,3.88,iron);g.box(s*.237,.149,2.68,.17,.052,3.57,p);
   electron.box(s*.119,0,2.57,.053,.176,3.84,skin?.light??blue);
   for(let j=0;j<6;j++)g.box(s*.235,0,1.151+j*.38,.41,.464,.177,dark);
  }
  electron.bake(tube,lit);
 }
 ref(root,'muzzle',point(tube,0,0,mlen+.095));
 const spec={id,skin,type,deck,len,span,tw,hw,W,D,rooftop,mlen};
 if(skin)fitSkinKit({...spec,b,l,t,fl,g});
 b.bake(root);l.bake(root,lit);t.bake(turret);fl.bake(turret,lit);g.bake(tube);
 ref(root,'engine',e.bake(root));ref(root,'crew',crew.bake(turret));ref(root,'armor',[a1.bake(root),a2.bake(root)]);
 if(skin)paintSkin(root,spec);
 // Preserve the live ballistics pivots while replacing mechanical detail at distance.
 const lod=ref(root,'lod',new T.LOD()),near=new T.Group(),far=new T.Group();
 for(const child of root.children.slice())near.add(child);
 contact(root,near,hw*3.06,len*2.73);root.add(lod);lod.addLevel(near,0);lod.addLevel(far,91,.09);far.visible=false;
 const chassis=new Batch(),upper=new Batch(),simpleGun=new Batch();
 chassis.plate(0,deck-.52,0,hw*1.94,1.197,len*1.935,d,.331,.068);
 for(const s of sides){
  chassis.box(s*span,.727,0,tw+.042,1.307,len*1.971,rubber);
  chassis.box(s*span,deck-.21,0,tw+.116,.572,len*1.937,p);
  if(skin)chassis.box(s*span,deck-.355,0,tw+.14,.18,len*1.935,accent);
  chassis.box(s*span,deck-.06,-len,.47,.174,.104,red);
  chassis.box(s*span,deck-.06,len,.47,.174,.104,snow);
  if(type<2)upper.box(s*W*.46,.394,-.3,.611,.508,1.376,dark);
 }
 chassis.box(0,deck+.198,-len+.86,1.83,.61,1.43,iron);
 if(type===3)chassis.box(0,.78,len+.2,4.12,1.066,.275,accent);
 upper.plate(0,.014,-.02,W,.89,D,p,.48,.18,-.063);
 upper.box(.37,.722,-.176,.467,.499,.449,dark);
 const farT=ref(root,'farT',point(far)),farG=ref(root,'farG',point(farT,0,.02,.77));
 simpleGun.box(0,0,mlen*.53,type===2?.57:type===1?.937:.352,type===2?.51:.341,mlen,iron);
 chassis.bake(far);upper.bake(farT);simpleGun.bake(farG);farT.position.copy(turret.position);
 return root;
}
function heavy(type){
 const root=new T.Group(),u=root.userData,b=new Batch(),l=new Batch(),k=type-5;
 const length=[24,17,16,22,16][k],width=[10,11,14,12,13][k],deck=[4.6,3.86,3.8,5.4,4.03][k];
 const hl=length/2,hw=width/2,scorp=type===7,lev=type===8,orb=type===9,conv=type===5;
 const p=[0x97674a,0x95382c,0xac6731,0xb08a4d,0x43546c][k],a=orb?blue:0xff5426,mid=type===7?3.37:orb?4.26:hw-1;
 u.type=type;u.travel=0;
 ref(root,'parts',[]);ref(root,'exhausts',[]);ref(root,'turret',point(root,0,deck+1.8,0));ref(root,'gun',point(u.turret));ref(root,'muzzle',point(u.gun,0,0,5));
 if(!scorp)runningGear(root,b,mid,hl-1.63,orb?2.38:2.04,1.385,lev||conv?8:6);
 b.plate(0,2,0,mid*1.91,2.71,length-.45,dark,1.2,.095);
 b.plate(0,deck-1.12,0,mid*2.19,2.39,length-.9,p,1.31,.095);
 b.plate(0,deck-.082,-.11,mid*2.24,.35,length-.64,ash,.88,.024);
 b.plate(0,deck+.077,-.41,mid*2.17,.19,length-1.17,iron,.72);
 b.box(0,2.295,hl-.12,mid*1.44,.7,.366,black);l.box(0,2.338,hl+.083,mid*1.25,.23,.066,a);
 b.box(0,1.444,hl-.27,mid*1.69,.823,.625,iron,.29);
 for(let j=-5;j<=5;j++)b.z(j*.501,1.418,hl+.242,.222,.612,trim,5,.023);
 for(const s of sides){
  const x=mid*s;
  b.plate(x,deck-.316,0,2.46,.72,length-.49,p,.33,.057);
  for(let i=0;i<8;i++){
   const z=(i-3.5)*(length-.95)/8;
   b.plate(x,deck+.096,z,2.23,.212,(length-1.41)/8,i%3===0?iron:p,.11);
   b.box(x+1.107*s,deck-.72,z,.396,1.678,(length-1.41)/8,i%3===0?iron:p,0,0,s*.065);
   b.box(x+1.323*s,deck-.72,z,.042,1.164,.268,i%2?gold:trim,.39);
   b.x(x+1.36*s,deck-.144,z-.544,.1,.116,trim,6);
   b.x(x+1.36*s,deck-.144,z+.544,.1,.116,trim,6);
  }
  if(!scorp)teeth(b,s*(mid+1.366),deck-.852,hl*.58,hl*.54,1.098,s);
  for(let j=0;j<3;j++)pod(b,x*.992,deck+.625,(j-1)*2.48,1.36,.811,2.18,j%2?green:dark);
  b.z(x*.65,2.843,-hl+.331,.634,1.51,ash);b.z(x*.65,2.843,-hl-.468,.53,.117,black);
  l.z(x*.65,2.843,-hl-.535,.434,.118,a);u.exhausts.push(point(root,x*.65,2.843,-hl-.611));
  if(!scorp&&!orb){
   for(let j=0;j<(lev?3:2);j++){
    const X=x*.908,Z=-hl+1.45+j*1.471,H=lev?5.89-j*.55:2.756-j*.49;
    b.cyl(X,deck+.476*H,Z,.538,H,iron,10,.391);
    for(let z of [.22,.72,.96])b.cyl(X,deck+H*z,Z,.5,.184,z===.72?gold:ash);
    b.cyl(X,deck+.998*H,Z,.38,.138,black);
   }
  }
  if(orb){
   b.plate(s*5.37,4.11,-1.76,2.4,1.18,9.2,p,.67,.29,-.74);
   b.box(s*5.577,5.177,-3.34,.54,4.45,3.65,iron,-.43,0,-s*.38);
   l.box(s*6.049,5.971,-3.45,.207,2.837,3.06,a,-.43,0,-s*.38);
   for(let j=0;j<4;j++){b.cyl(s*5.761,4.779,j*1.28-3.497,.509,.372,black);l.cyl(s*5.761,5.031,j*1.28-3.497,.361,.202,a)}
  }
 }
 if(conv||lev){
  const Y=deck+1.45,Z=conv?.23:-1.34;
  b.plate(0,Y,Z,5.1,2.86,4.47,p,.51,.163);
  b.plate(0,Y+.635,Z,4.93,.69,4.34,black,.34);
  b.plate(0,Y+1.246,Z,5.36,.598,4.671,ash,.39);
  for(let i=-3;i<=3;i++)l.box(i*.567,Y+.71,Z+2.201,.427,.321,.039,0xffcc6c);
  for(const s of sides)for(let j=-2;j<=2;j++)l.box(s*2.486,Y+.71,Z+j*.624,.056,.317,.467,0xffcc6c);
  b.cyl(0,Y+2.74,Z,.111,3.116,trim);b.box(0,Y+3.53,Z,2.45,.191,.144,iron);
  b.box(.85,Y+2.76,Z,1.49,.134,.131,ash);l.cyl(0,Y+4.34,Z,.144,.262,red);
  if(lev)for(const s of sides)for(let i=0;i<3;i++){
   b.pipe([s*(2.5+i*.862),deck+.33,-1.14],[s*(2.97+i*.86),deck+4.21,1.66],.376,iron);
   b.pipe([s*(2.97+i*.86),deck+4.21,1.66],[s*(3.027+i*.86),deck+4.812,2.12],.427,ash);
  }
 }else if(scorp){
  ref(root,'legs',[]);
  for(const s of sides)for(let i=0;i<4;i++){
   const leg=point(root,s*2.61,2.48,(i-1.5)*2.89),h=new Batch();u.legs.push(leg);
   h.pipe([0,0,0],[3.61*s,2.628,0],.744,iron,8,.611);
   h.pipe([1.1*s,.9,0],[3.61*s,2.628,0],.89,p,7,.752);
   h.z(3.61*s,2.628,0,.811,1.467,dark,9);h.z(3.61*s,2.628,0,.47,1.56,gold,9);
   h.pipe([3.61*s,2.625,0],[4.464*s,-2.421,0],.77,p,7,.129);
   h.pipe([3.997*s,.34,0],[4.464*s,-2.421,0],.456,iron,7,.136);h.bake(leg);
  }
  const tail=ref(root,'tail',point(root,0,2.36,-5.06)),h=new Batch(),li=new Batch();
  const arc=[[0,0,0],[0,1.86,-3.9],[0,5.44,-5.18],[0,8.69,-3.97],[0,10.77,-.791],[0,10.78,2.66],[0,9.86,5.327]];
  for(let j=1;j<arc.length;j++){
   h.pipe(arc[j-1],arc[j],.973-j*.04,j%2?p:iron,8,.873-j*.04);
   const [,y,z]=arc[j];h.x(0,y,z,.948,1.966,dark);h.x(0,y,z,.577,2.12,trim);li.x(0,y,z,.3,2.18,a);
  }
  h.box(0,9.6,5.77,3.9,2.137,3.464,p,.36);
  for(let j=-2;j<=2;j++)for(let i=0;i<2;i++){
   h.z(j*.697,9.014+i*.706,7.315,.317,.685,black);
   li.z(j*.697,9.014+i*.706,7.662,.226,.072,a);
  }
  h.bake(tail);li.bake(tail,lit);
 }else{
  b.plate(0,deck+.84,-.81,4.88,1.483,5.798,p,.91,.21);
  b.plate(0,deck+1.8,-.977,3.993,.647,4.36,iron,.79,.108);
  b.cyl(0,deck+2.28,-1.24,1.321,.53,dark,16);
  b.plate(0,deck+2.73,-1.15,2.917,.868,2.512,p,.369,.15);
  for(const s of sides){b.z(.571*s,deck+2.788,1.6,.211,3.563,iron);l.z(.571*s,deck+2.788,3.397,.154,.077,a)}
 }
 for(const s of sides){
  const X=s*(conv?3.22:scorp?4.107:orb?4.166:3.021),Z=conv?s*5.74:scorp?5.61:lev?5.74:3.067,Y=deck+(lev?2.825:conv?2.96:1.879);
  b.cyl(X,deck+.421,Z,1.988,1.069,iron,12,1.753);b.cyl(X,deck+.839,Z,1.831,.283,black);
  const part=point(root,X,Y,Z),q=part.userData;u.parts.push(part);q.radius=lev?2.8:2.34;
  const turret=ref(part,'turret',point(part)),gun=ref(part,'gun',point(turret,0,.07,.643)),tube=ref(part,'tube',point(gun));
  const gunner=new Batch(),h=new Batch(),lamp=new Batch(),energy=new Batch();
  gunner.cyl(0,-(Y-deck-.8)*.5,0,1.414,Y-deck-.64,iron,12);
  gunner.cyl(0,-.701,0,1.853,.297,p,12);
  gunner.plate(0,0,0,3.651,1.979,4.287,p,.493,.185);
  gunner.plate(0,1.026,-.356,2.757,.343,2.936,iron,.333,.08);
  gunner.cyl(0,1.268,-.56,.791,.27,ash,10);
  for(const y of [-.34,.32]){
   lamp.box(0,y,-2.154,2.643,.145,.16,a);
   for(const j of sides)lamp.box(j*1.721,y,0,.222,.137,3.232,a);
  }
  let len=lev?6.584:5.55;
  if(scorp){
   h.box(0,0,1.642,2.34,1.120,2.74,dark);
   for(const j of sides){
    h.pipe([j*.828,0,2.003],[j*1.643,0,4.216],.788,p,7,.547);
    h.pipe([j*1.643,0,4.216],[j*.516,0,6.48],.671,trim,7,.041);
   }
   h.z(0,0,3.816,.442,2.623,iron);energy.z(0,0,5.168,.361,.124,a);
  }else if(orb){
   len=6.544;h.box(0,0,1.292,2.095,1.617,2.314,iron);
   for(const j of sides){
    h.box(j*.614,0,4.17,.647,.891,4.72,dark);
    h.box(j*.614,.454,4.17,.561,.072,4.621,ash);
    energy.box(j*.271,0,4.17,.102,.58,4.84,a);
    for(let i=0;i<5;i++)h.box(j*.612,0,2.69+i*.523,.849,1.074,.237,p);
   }
  }else{
   for(const j of (lev?[0]:sides)){
    const x=j*.661,r=lev?.777:.37;h.z(x,0,len*.5,r,len,ash,12,r*.842);
    h.z(x,0,1.489,r*1.507,2.368,iron,12,r*1.28);h.z(x,0,1.961,r*1.504,.661,p);
    h.z(x,0,len-.636,r*1.34,1.321,iron);h.z(x,0,len-.858,r*1.359,.274,gold);
    h.z(x,0,len+.064,r,.136,black);energy.z(x,0,len+.15,r*.66,.045,a);
   }
  }
  gunner.bake(turret);h.bake(tube);lamp.bake(turret,lit);energy.bake(tube,lit);
  ref(part,'muzzle',point(tube,0,0,len+.255));
 }
 const reactor=point(root,0,deck+1.719,-hl+2.808),core=ref(root,'core',point(reactor));reactor.userData.radius=2.539;
 u.parts.push(reactor);
 const shell=new Batch(),c=new Batch();
 shell.cyl(0,-1.31,0,2.013,.72,iron,14);shell.cyl(0,1.273,0,1.797,.519,dark,14);
 shell.cyl(0,1.564,0,1.444,.277,trim,14);shell.cyl(0,1.712,0,1.121,.143,black);
 c.cyl(0,1.825,0,.811,.169,a);c.cyl(0,0,0,1.388,2.535,a,18);
 for(let i=0;i<8;i++){
  const theta=i*PI/4,x=Math.sin(theta)*1.547,z=Math.cos(theta)*1.547;
  shell.box(x,0,z,.443,2.573,.346,iron,0,theta);shell.box(x,0,z,.495,1.39,.398,gold,0,theta);
 }
 shell.bake(core);c.bake(core,lit);
 contact(root,root,width*1.38,length*1.27);b.bake(root);l.bake(root,lit);return root;
}
function update(root,dt=0,{speed=0,turn=0,throttle=0,recoil=0,hp=1,time=0,travel,suspension,air=0}={}){
 const u=root.userData,dead=hp<=0;
 if(dead!==!!u.destroyed){
  u.destroyed=dead;
  root.traverse(o=>{if(!o.isMesh||o===u.contact)return;
   if(dead){ref(o,'oldMat',o.material);o.material=o.material===lit?cold:burnt}
   else if(o.userData.oldMat)o.material=o.userData.oldMat;
  });
 }
 if(u.contact)u.contact.visible=air<.14;
 const g=u.gear;
 u.travel=Number.isFinite(travel)?travel:u.travel+speed*dt;
 if(g){
  g.phase+=turn*dt*g.span;
  if((!u.lod||!u.lod.getCurrentLevel()||dead)&&(!dead||!u.wrecked))driveGear(g,u.travel,g.phase,suspension,hp);
  u.wrecked=dead;
 }
 if(u.armor){
  u.armor[0].visible=hp>.72;u.armor[1].visible=hp>.51;u.crew.visible=!dead;
  u.engine.position.y=dead?-.18:Math.sin(time*77)*(.009+Math.abs(throttle)*.025);
  u.tube.position.z=-recoil*(u.type===2?.6:.34);
  for(const sp of u.spinners)sp.rotation.z+=dt*(recoil*33+.2);
  const f=u.flag;
  f.flag.visible=hp>.3;
  if(f.flag.visible){
   for(let i=0;i<f.base.length;i+=3){const z=f.base[i+2];f.posAttr.array[i]=f.base[i]+z*.167*Math.sin(z*9+time*(5+Math.abs(speed)*.42))}
   f.posAttr.needsUpdate=true;
  }
  if(dead){u.gun.rotation.x=.35;u.turret.rotation.z=-.118;u.turret.position.y=u.roofY-.25}
  else {if(u.roofY===undefined)u.roofY=u.turret.position.y;u.turret.rotation.z=0;u.turret.position.y=u.roofY}
  u.farT.position.copy(u.turret.position);u.farT.rotation.copy(u.turret.rotation);u.farG.rotation.copy(u.gun.rotation);
 }else{
  for(let i=0;i<2;i++){const k=u.parts[i].userData;k.turret.rotation.y=u.turret.rotation.y;k.gun.rotation.x=u.gun.rotation.x;k.tube.position.z=-recoil*.72}
  if(u.legs)for(let i=0;i<u.legs.length;i++){
   const leg=u.legs[i],ph=u.travel*.692+i*PI;
   leg.rotation.x=dead?0:Math.sin(ph)*.22;leg.position.y=dead?1.1:2.48+Math.max(0,Math.cos(ph))*.51;
  }
  if(u.tail)u.tail.rotation.x=Math.sin(time*1.6)*.063;
  if(u.core)u.core.rotation.y=time*1.54;
 }
}
function dispose(root){root.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.isMesh)o.geometry.dispose()})}
return {make,heavy,colors,paints,update,dispose};
})();
