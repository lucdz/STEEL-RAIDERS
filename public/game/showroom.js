// STEEL RAIDERS • maintenance bay
window.Showroom=(()=>{
'use strict';
const T=THREE,PI=Math.PI,TAU=2*PI,clip=(x,a,b)=>Math.max(a,Math.min(b,x));
let scene,renderer,camera,turn,tank,clock=0,yaw=-.833,velocity=0,hold=0,type=-1,paint=-1,dust,dustBase;
let lights=[],resources=new Set();
function keep(o){resources.add(o);return o}
function paintMap(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d');draw(ctx,w,h);
 const map=keep(new T.CanvasTexture(c));map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
function deckMap(){
 return paintMap(1024,1024,(g,w,h)=>{
  g.translate(512,512);
  const arc=(r,col,thick,a=0,b=TAU)=>{g.strokeStyle=col;g.lineWidth=thick;g.beginPath();g.arc(0,0,r,a,b);g.stroke()};
  const c=g.createRadialGradient(-50,-175,30,0,0,539);
  c.addColorStop(0,'#666768');c.addColorStop(.68,'#535250');c.addColorStop(1,'#292b2e');g.fillStyle=c;g.fillRect(-512,-512,w,h);
  for(let j=0;j<24;j++){
   g.rotate(TAU/24);g.fillStyle='#2b2d2e';g.fillRect(-1,173,2.1,346);g.fillStyle='#85817a';g.fillRect(1,187,1,288);
   g.fillStyle=j%2?'#15181d35':'#d9c4a106';g.beginPath();g.moveTo(0,0);g.arc(0,0,490,PI/2,PI/2+TAU/24);g.fill();
   for(const r of [326,436,478]){g.fillStyle='#111417';g.fillRect(-4,r-3,8,8);g.fillStyle='#8e8576';g.fillRect(-2.5,r-2.5,5,4)}
  }
  for(const [r,col,line] of [[179,'#252729',3],[182,'#767673',2],[319,'#323236',4],[323,'#84807c',2],[403,'#716e6b',3],[409,'#222529',5],[418,'#b29865',2],[448,'#191c1e',5],[458,'#241f1e',18],[476,'#666764',2],[486,'#b9853c',5],[503,'#141719',9]])arc(r,col,line);
  for(let i=0;i<96;i++){
   g.rotate(TAU/96);
   g.fillStyle='#e7a83d';g.beginPath();g.moveTo(-5,449);g.lineTo(10,449);g.lineTo(0,467);g.lineTo(-15,467);g.fill();
   if(i%4===0){g.fillStyle='#d9c49e';g.fillRect(-3,373,6,25)}
  }
  g.strokeStyle='#c2b9a678';g.lineWidth=3;
  for(let i=0;i<4;i++){
   g.rotate(PI/2);g.beginPath();g.moveTo(-135,365);g.lineTo(-112,365);g.lineTo(-112,332);g.stroke();
   g.beginPath();g.moveTo(135,365);g.lineTo(112,365);g.lineTo(112,332);g.stroke();
  }
  for(let j=0;j<27500;j++){
   g.fillStyle=j%3?'#17181928':'#ded5c31c';g.fillRect((Math.random()-.5)*w,(Math.random()-.5)*h,1+Math.random()*(j%11===0?19:3),1+Math.random()*1.8);
  }
 });
}
function factory(){
 const boxes=[],hot=[],tubes=[],tmp=new T.Object3D(),color=new T.Color();
 const box=(x,y,z,w,h,d,c,rx=0,ry=0,rz=0,light=false)=>{
  tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.updateMatrix();
  (light?hot:boxes).push([tmp.matrix.clone(),c]);
 };
 function beam(a,b,r,c,round=false){
  const s=new T.Vector3(...a),e=new T.Vector3(...b),v=e.clone().sub(s);
  tmp.position.copy(s).lerp(e,.5);tmp.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize());
  tmp.scale.set(r,v.length(),r);tmp.updateMatrix();(round?tubes:boxes).push([tmp.matrix.clone(),c]);
 }
 function batch(items,geo,mat){
  const mesh=keep(new T.InstancedMesh(keep(geo),keep(mat),items.length));
  items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.setHex(c))});mesh.receiveShadow=true;scene.add(mesh);
 }
 const basic=(c)=>keep(new T.MeshBasicMaterial({color:c}));
 const standard=(c,m=.25,r=.69)=>keep(new T.MeshStandardMaterial({color:c,metalness:m,roughness:r}));
 const add=(parent,geo,mat,x,y,z)=>{
  const m=new T.Mesh(keep(geo),mat);m.position.set(x,y,z);m.receiveShadow=true;parent.add(m);return m;
 };
 const steel=0x393f45,dk=0x21262c,iron=0x191c20,ash=0x676b69,gold=0xc58229,orange=0xffa441,pale=0xffeac0;
 const glowMap=paintMap(128,128,(ctx)=>{
  let g=ctx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#ffffff');g.addColorStop(.18,'#ffffff89');g.addColorStop(.47,'#ffffff30');g.addColorStop(1,'#ffffff00');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 });
 function glow(x,y,z,w,h,c,op){
  const s=new T.Sprite(keep(new T.SpriteMaterial({color:c,map:glowMap,opacity:op,transparent:true,blending:T.AdditiveBlending,depthWrite:false})));s.position.set(x,y,z);s.scale.set(w,h,1);scene.add(s);
 }
 // The inspection dais and its recessed maintenance pit.
 box(0,-.65,0,62,.45,59,0x25292e);
 add(scene,new T.CylinderGeometry(5.55,5.62,.289,88),standard(iron),0,-.292,0);
 add(scene,new T.CylinderGeometry(5.41,5.5,.172,88),standard(ash),0,-.156,0);
 add(scene,new T.CylinderGeometry(5.33,5.32,.13,88),standard(steel),0,-.081,0);
 const platform=add(turn,new T.CircleGeometry(5.306,96),keep(new T.MeshStandardMaterial({map:deckMap(),roughness:.68,metalness:.23})),0,-.009,0);
 platform.rotation.x=-PI/2;
 for(let j=0;j<64;j++){
  const a=j*TAU/64,s=Math.sin(a),c=Math.cos(a);
  box(5.504*s,-.231,5.504*c,.371,.095,.114,j%4===0?pale:gold,0,a,0,j%4===0);
  if(j%4===0){box(5.861*s,-.396,5.861*c,1.041,.085,.198,steel,0,a);box(5.861*s,-.348,5.861*c,.725,.037,.116,orange,0,a,0,true)}
 }
 for(let i=-9;i<=9;i++){
  box(i*2.85,-.42,0,.042,.021,54,iron);box(0,-.42,i*2.85,53,.021,.042,iron);
 }
 for(const s of [-1,1]){
  box(s*6.47,-.402,0,.083,.045,30,gold);
  box(s*6.72,-.402,0,.033,.045,30,gold);
  for(let i=0;i<17;i++)box(s*6.115,-.39,i*1.5-12,.289,.043,.098,ash);
 }
 // Ribbed hangar doors, overhead transfer rail and industrial light bars.
 box(0,7,-11.28,56,17,.65,iron);
 for(let i=-3;i<=3;i++){
  const x=i*7.9;
  box(x,4.01,-10.88,7.462,9.15,.28,dk);
  for(let j=0;j<19;j++)box(x,.078+j*.444,-10.7,7.422,.346,.145,j%2?0x2e3439:0x35383b,.063);
  for(const s of [-1,1]){
   const xx=x+s*3.613;
   box(xx,6.11,-10.433,.47,13.8,.636,steel);
   box(xx,5.942,-10.038,.561,13.827,.162,dk);
   box(xx,2.361,-9.925,.417,1.432,.129,gold);
   for(let n=0;n<5;n++)box(xx,1.841+n*.264,-9.84,.485,.124,.08,iron,0,0,-.4);
  }
  box(x,7.04,-10.198,6.666,.421,.722,iron);
  box(x,6.932,-9.806,5.861,.129,.144,0xffdeb0,0,0,0,true);
  glow(x,6.928,-9.638,7.497,2.197,0xffca81,.399);
  box(x,4.06,-10.429,6.84,1.092,.472,0x171b21);
  for(let j=-3;j<=3;j++){
   box(x+j*.918,4.09,-10.166,.849,.806,.088,j%3?0x373937:0x54514a);
   box(x+j*.918,4.066,-10.117,.825,.046,.035,dk);
  }
  for(let j=0;j<2;j++)beam([x-3.323,8.68+j*2.37,-9.978],[x+3.323,11.05-j*2.37,-9.978],.177,ash);
 }
 for(const y of [8.37,10.84])box(0,y,-9.74,52,.421,.45,steel);
 box(0,8.454,-9.433,51,.204,.314,gold);
 for(let j=0;j<3;j++)beam([-23,5.595+j*.254,-10.095],[23,5.595+j*.254,-10.095],.181,j===0?0x854426:iron,true);
 box(0,13.58,0,66,.588,52,iron);
 for(let j=0;j<9;j++){
  box(0,12.727,j*3.3-10.561,51,.726,.351,steel);
  if(j%2===1)box(0,12.331,j*3.3-10.561,12.74,.161,.451,pale,0,0,0,true);
 }

 const placard=paintMap(512,256,(ctx,w,h)=>{
  ctx.fillStyle='#332e28';ctx.fillRect(0,0,w,h);ctx.fillStyle='#b27936';ctx.fillRect(0,0,12,h);ctx.fillRect(w-12,0,12,h);
  ctx.font='900 169px Impact,Arial Black,sans-serif';ctx.textAlign='center';ctx.fillStyle='#d3b582';ctx.fillText('07',256,181);
  ctx.fillStyle='#2f2a22';ctx.fillRect(0,111,w,7);ctx.fillStyle='#e1c9a4';ctx.font='bold 24px monospace';ctx.fillText('M A I N T E N A N C E',256,224);
  for(let j=0;j<2400;j++){ctx.fillStyle='#11182042';ctx.fillRect(Math.random()*512,Math.random()*256,Math.random()*8,2)}
 });
 add(scene,new T.PlaneGeometry(4.411,2.205),keep(new T.MeshBasicMaterial({map:placard})),0,3.759,-9.843);
 for(const s of [-1,1]){
  const x=s*6.34;
  box(s*15.397,6.311,0,1,16.659,48,dk);
  for(let j=0;j<10;j++)box(s*14.496,5.95,3.96*j-13,.54,15,.38,iron);
  // Floor-mounted service lamps and protective rails.
  box(x,2.587,-4.885,.655,6.05,.682,dk);
  box(x,2.953,-4.47,.126,4.915,.187,0xffc56f,0,0,0,true);
  box(x+s*.202,2.953,-4.47,.049,4.915,.18,orange,0,0,0,true);
  glow(x,3.018,-4.32,1.862,7.184,0xff972e,.49);
  box(x,5.987,-4.885,.863,.683,.839,iron);
  box(x,6.084,-4.397,.571,.311,.134,pale,0,0,0,true);
  glow(x,6.083,-4.226,2.1,1.941,0xffcb8f,.488);
  box(x,1.326,-4.811,.943,.746,.881,steel);
  for(let j=0;j<3;j++){
   const px=s*(4.278+j*2.302),z=-6.66;
   box(px,.705,z,.108,2.298,.121,gold);box(px,.041,z,.212,.874,.223,dk);
  }
  for(const y of [1.77,.867])box(s*6.559,y,-6.66,4.725,.119,.122,gold);
  for(let j=0;j<7;j++){
   const X=s*(7.482+j%3*1.477),Z=-6.112+Math.floor(j/3)*1.485,Y=j===6?1.342:.22;
   box(X,Y,Z,1.396,1.113,1.321,j%3?0x4c5243:0x534633);
   box(X,Y+.526,Z,1.435,.198,1.392,ash);
   for(const k of [-1,1])box(X+k*.492,Y,Z,.108,1.211,1.411,dk);
   box(X,Y+.087,Z+.684,.41,.126,.049,0xaf9663);
  }
  for(let j=0;j<4;j++){
   const px=s*(8.14+j*.86);
   beam([px,-.34,.81],[px,1.09,.81],.731,0x633c30,true);
   for(const y of [-.111,.674])beam([px,y,.81],[px,y+.089,.81],.768,iron,true);
  }
  beam([s*4.96,-.4,-7.044],[s*4.96,8.941,-7.044],.211,0x555047,true);
  for(let i=0;i<4;i++)box(4.964*s,1.246+i*1.89,-7.043,.33,.198,.332,iron);
  // Recessed amber lamps cast short pools of light under the doors.
  for(let j=0;j<3;j++){
   const X=s*(1.266+j*2.56);
   box(X,.041,-8.316,1.818,.832,1.374,iron);
   box(X,.472,-8.199,1.555,.134,.142,orange,0,0,0,true);
   glow(X,.557,-8.128,3.676,1.5,0xff8726,.586);
  }
 }
 batch(boxes,new T.BoxGeometry(),new T.MeshStandardMaterial({metalness:.27,roughness:.72}));
 batch(hot,new T.BoxGeometry(),new T.MeshBasicMaterial());
 batch(tubes,new T.CylinderGeometry(.5,.5,1,10),new T.MeshStandardMaterial({metalness:.36,roughness:.68}));
 const sky=new T.HemisphereLight(0xcde2ff,0xb0896a,.93);
 const key=new T.DirectionalLight(0xffe5c8,2.84);key.position.set(3.15,8.76,4.62);key.castShadow=true;
 Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.1,far:24});key.shadow.camera.updateProjectionMatrix();
 key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.00036;key.shadow.normalBias=.023;keep(key.shadow);
 const fill=new T.DirectionalLight(0xa8c9ff,1.38);fill.position.set(-7,2.9,2.5);
 const amber=new T.DirectionalLight(0xff963b,2.32);amber.position.set(-3.2,4.31,-6.871);
 scene.add(sky,key,fill,amber);
 for(const s of [-1,1]){let light=new T.PointLight(0xff963d,30,8);light.position.set(s*5.137,3.553,-3.741);scene.add(light);lights.push(light)}
 dustBase=Float32Array.from({length:470*3},(_,j)=>j%3===0?Math.random()*22-11:j%3===1?Math.random()*11:Math.random()*13-8);
 const dustGeo=keep(new T.BufferGeometry());dustGeo.setAttribute('position',new T.BufferAttribute(dustBase.slice(),3));
 dust=new T.Points(dustGeo,keep(new T.PointsMaterial({size:.031,color:0xffce82,transparent:true,opacity:.46,blending:T.AdditiveBlending,depthWrite:false})));
 scene.add(dust);
}
function init(r){
 if(scene&&renderer===r)return;
 if(scene)dispose();
 renderer=r;scene=new T.Scene();scene.background=new T.Color(0x161a20);scene.fog=new T.FogExp2(0x1e2022,.021);
 camera=new T.PerspectiveCamera(35,1,.1,89);camera.position.set(0,6.77,15.37);camera.lookAt(0,1.5,0);
 turn=new T.Group();scene.add(turn);factory();
}
function set(t,p){
 if(!scene||tank&&t===type&&paint===p)return;
 if(tank){turn.remove(tank);Vehicles.dispose(tank)}
 if(t!==type){yaw=-.856;hold=1.25;velocity=0}
 type=t;paint=p;tank=Vehicles.make(t,p);turn.add(tank);tank.userData.gun.rotation.x=-.047;
}
function spin(dx){if(Number.isFinite(dx)){yaw+=dx*.01;velocity=clip(dx*.172,-2.1,2.1);hold=2.2}}
function draw(dt=.016){
 if(!scene)return;if(!tank)set(0,0);
 const w=innerWidth,h=innerHeight,portrait=w<=600&&h>=w;
 const rack=portrait?0:w<=690||h<=450?295:clip(w*.3,328,420),width=w-rack;
 const units=Math.max(11.42/width,portrait?6.95/Math.max(h*.41-50,180):Math.max(10.57/h,6.267/Math.max(170,h-175)));
 const cx=width*.5,cy=h*(portrait?.267:.478);
 camera.fov=Math.atan(units*h*.5/16.25)*360/PI;
 camera.setViewOffset(w,h,w/2-cx,h/2-cy,w,h);camera.updateProjectionMatrix();
 dt=clip(dt,0,.08);clock+=dt;hold-=dt;velocity*=Math.exp(-dt*5.32);
 yaw+=(velocity-(hold<0?.151:0))*dt;
 turn.rotation.y=yaw;tank.userData.turret.rotation.y=.062*Math.sin(clock*.456);
 Vehicles.update(tank,dt,{time:clock,hp:1});lights[0].intensity=31+Math.sin(clock*2.647)*1.324;
 const pos=dust.geometry.attributes.position;
 for(let i=0;i<pos.count;i++){
  pos.setX(i,dustBase[i*3]+Math.cos(i+clock*.36)*.68);
  pos.setY(i,dustBase[i*3+1]+Math.sin(i*.4+clock*.568)*.47);
 }
 pos.needsUpdate=true;
 renderer.render(scene,camera);
}
function dispose(){
 if(tank)Vehicles.dispose(tank);
 for(const r of resources)r.dispose();resources.clear();lights=[];
 tank=turn=scene=camera=renderer=dust=dustBase=null;type=paint=-1;velocity=clock=0;
}
return {init,set,draw,spin,dispose};
})();
