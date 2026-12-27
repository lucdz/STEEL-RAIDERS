/* Render six independent views using one shared WebGL context. */
(()=>{
'use strict';
const byId=id=>document.getElementById(id);
const T=THREE,hex=n=>'#'+n.toString(16).padStart(6,'0');
const names=['Iron Fang','Dust Devil','Warhammer','Reaper','Phantom'];
const scene=new T.Scene(),cam=new T.PerspectiveCamera(31,1,.1,100);
let renderer;
try{renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})}
catch{byId('problem').hidden=false;return}
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.outputColorSpace=T.SRGBColorSpace;
const sky=new T.HemisphereLight(0xecf5ff,0xb8a28f,1.48);
function light(x,y,z,color,power){
 const source=new T.DirectionalLight(color,power);
 source.position.set(x,y,z);scene.add(source);return source
}
scene.add(sky);
const sun=light(4.2,9,5.8,0xfff0df,2.52);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-6,right:6,bottom:-6,top:6,near:.1,far:25});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(1024,1024);
sun.shadow.bias=-.00042;sun.shadow.normalBias=.018;
light(-5,3.5,1.2,0x9dbbff,1.13);
light(-1,4.1,-6.2,0xc9e6ff,2.42);
const ground=new T.Mesh(new T.PlaneGeometry(36,36),new T.ShadowMaterial({opacity:.34,transparent:true}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);

const views=[],modal=byId('viewer');
let type=0,selected=0,frame=0;
const initial=()=>({yaw:-.925,elevation:.352});
const angles=TankSkins.map(initial);
const tanks=[];
function tankFor(index){
 if(!tanks[index]){
  const model=Vehicles.make(type,6+index);
  model.userData.gun.rotation.x=-.055;
  model.userData.turret.rotation.y=-.038;
  Vehicles.update(model,0,{time:1.84,hp:1});
  tanks[index]=model
 }
 return tanks[index]
}
function paint(view){
 const {canvas,index}=view;
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const scale=Math.min(Math.max(devicePixelRatio,1.8),2300/w);
 const width=Math.round(w*scale),height=Math.round(h*scale);
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
 if(renderer.domElement.width!==width||renderer.domElement.height!==height)renderer.setSize(width,height,false);
 const tank=tankFor(index),{yaw,elevation}=angles[index];
 scene.add(tank);tank.rotation.y=yaw;
 const aspect=width/height,dist=17,focus=[1.61,1.62,1.79,1.49,1.59][type];
 const span=[10.42,9.74,10.9,9.73,11.25][type];
 const overhead=Math.max(0,Math.sin(elevation)-.35);
 const vertical=6.48+overhead*(3.6+3*Math.abs(Math.cos(yaw)));
 cam.fov=Math.atan(Math.max(span/aspect,vertical)*.5/dist)*360/Math.PI;
 cam.aspect=aspect;cam.position.set(0,focus+Math.sin(elevation)*dist,Math.cos(elevation)*dist);
 cam.lookAt(0,focus,0);
 const pan=[.052,.041,.05,0,.068][type]*Math.sin(yaw);
 cam.setViewOffset(width,height,pan*width,0,width,height);cam.updateProjectionMatrix();
 renderer.render(scene,cam);
 const pen=canvas.getContext('2d');
 pen.clearRect(0,0,width,height);pen.drawImage(renderer.domElement,0,0);
 scene.remove(tank)
}
function draw(){
 frame=0;
 if(modal.open)paint(detail);
 else views.forEach(paint)
}
function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
function decorate(view,index){
 const skin=TankSkins[index],{card,stage}=view;
 view.index=index;
 card.style.setProperty('--hue',hex([skin.base,skin.accent,skin.base,skin.light,skin.accent,skin.light][index]));
 card.querySelector('h2').textContent=skin.name;
 card.querySelector('.serial').textContent=String(index+1).padStart(2,'0');
 card.querySelector('.palette').innerHTML=[skin.base,skin.ink,skin.accent,skin.light].map(c=>`<i style="background:${hex(c)}"></i>`).join('');
 stage.setAttribute('aria-label',skin.name+' · '+names[type]+'. Drag or use arrow keys to rotate.')
}
function cardFor(parent,index,zoom=false){
 const card=document.createElement('article');
 card.className='card';
 card.innerHTML=`<button class="stage"><canvas></canvas><span class="serial"></span>${zoom?'':'<span class="expand"></span>'}</button><div class="label"><h2></h2><div class="palette" aria-hidden="true"></div></div>`;
 parent.append(card);
 const stage=card.querySelector('button'),canvas=card.querySelector('canvas');
 const view={card,stage,canvas,index};
 decorate(view,index);
 let drag=null,ignore=false,redraw=0;
 const update=()=>{
  if(!redraw)redraw=requestAnimationFrame(()=>{redraw=0;paint(view)})
 };
 stage.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  ignore=false;stage.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,...angles[view.index]}
 };
 stage.onpointermove=e=>{
  if(!drag||!stage.hasPointerCapture(e.pointerId))return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!ignore&&Math.abs(dx)+Math.abs(dy)<5)return;
  ignore=true;
  angles[view.index]={yaw:drag.yaw+dx*5.5/stage.clientWidth,elevation:Math.min(1.1,Math.max(.083,drag.elevation+dy*.005))};update()
 };
 stage.onlostpointercapture=()=>{drag=null};
 stage.onclick=e=>{if(!zoom&&(!ignore||e.detail===0))open(view.index);ignore=false};
 stage.onkeydown=e=>{
  if(!['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key))return;
  e.preventDefault();
  const angle=angles[view.index];
  if(e.key==='ArrowRight'||e.key==='ArrowLeft')angle.yaw+=e.key==='ArrowRight'?.3:-.3;
  else angle.elevation=Math.min(1.1,Math.max(.083,angle.elevation+(e.key==='ArrowUp'?.1:-.1)));
  update()
 };
 return view
}
function open(index){
 selected=(index+TankSkins.length)%TankSkins.length;
 decorate(detail,selected);
 byId('caption').textContent=names[type]+'  /  0'+(selected+1);
 if(!modal.open)modal.showModal();paint(detail)
}
function choose(n){
 type=(n+names.length)%names.length;
 byId('type').textContent=names[type];
 for(const tank of tanks)if(tank)Vehicles.dispose(tank);
 tanks.length=0;
 for(const view of views)decorate(view,view.index);
 schedule()
}
TankSkins.forEach((skin,i)=>views.push(cardFor(byId('grid'),i)));
const detail=cardFor(byId('focus'),0,true);
byId('prevType').onclick=()=>choose(type-1);
byId('nextType').onclick=()=>choose(type+1);
byId('back').onclick=()=>open(selected-1);
byId('forward').onclick=()=>open(selected+1);
byId('close').onclick=()=>modal.close();
byId('reset').onclick=()=>{angles.forEach((a,i)=>{angles[i]=initial()});schedule()};
modal.onclose=schedule;
modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});
window.addEventListener('resize',schedule);
draw();
})();
