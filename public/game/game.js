const tankspecs=[
 ['Iron Fang','Assault','Heavy autocannon','Guided missiles',240,24,1.52,145,27,.64,13,12],
 ['Dust Devil','Recon','Twin rotary guns','Rocket swarm',165,34,1.96,165,7,.095,16,60],
 ['Warhammer','Super-heavy','Siege cannon','Artillery barrage',350,17,1.08,128,94,2.6,20,4],
 ['Reaper','Brawler','Scatter cannon','Ramming charge',270,28,1.71,150,11,1.55,12,6],
 ['Phantom','Experimental','Railgun','EMP blast',190,29,1.65,380,72,1.85,16,5],
 ...['Iron Convoy','Behemoth','Scorpion','Leviathan','Overlord'].map((n,i)=>[n,'Titan','Cannon','Salvo',[360,550,440,600,500][i],[6,10,16,8,13][i],[.45,.55,.96,.42,.75][i],130,32,1.8,10,18])
];
const gadgets=[
 ['Anti-tank mines',10,'Drop three proximity mines across your trail.','mine'],
 ['Magnetic harpoon',14,'Pull a hostile within 120 m toward you and jam its tracks.','hook'],
 ['Combat drone',23,'Launch an autonomous gun drone for 14 seconds.','drone'],
 ['Gravity vortex',20,'Drag nearby enemies into a crushing field for 6 seconds.','vortex'],
 ['Repair kit',24,'Restore 35% armor and fix a damaged engine or track.','repair'],
 ['Energy shield',20,'Deflect incoming damage for 5 seconds.','shield'],
 ['EMP jammer',16,'Stun hostiles and destroy incoming shells within 55 m.','emp'],
 ['Smoke screen',14,'Break enemy targeting for 8 seconds behind a cloud of smoke.','smoke'],
 ['Holographic decoy',17,'Deploy a moving false target for 12 seconds.','decoy']
];
const dayKey=()=>{let d=new Date();return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000)};
const dailyTypes=[['Scrap hunter','kills',3],['Road warrior','meters',2000],['Heavy hitter','damage',800],['Throttle down','turbo',18],['Field test','gadgets',4],['Last standing','wins',1],['Sharpshooter','hits',25]];
function defaultProfile(){
 return {type:0,paint:0,gadget:4,up:Array.from({length:5},()=>[0,0,0,0]),scrap:350,vol:.58,mute:false,quality:1,wins:0}
}
const guestKey='steelforge.raiders.v1';
function loadGuest(){
 try{return {...defaultProfile(),...JSON.parse(localStorage.getItem(guestKey)||'{}')}}catch{return defaultProfile()}
}
const profile=loadGuest();
function save(){
 if(Account.username){Account.save();return}
 try{localStorage.setItem(guestKey,JSON.stringify(profile))}catch{}
}
function contracts(){let day=dayKey();if(profile.day!==day){profile.day=day;profile.daily=[0,0,0];save()}return [0,2,4].map(i=>dailyTypes[(day*3+i)%dailyTypes.length])}
function progress(key,value){contracts().forEach(([n,k,total],i)=>{if(key!==k||profile.daily[i]>=total)return;profile.daily[i]=Math.min(total,profile.daily[i]+value);if(profile.daily[i]>=total){profile.scrap+=175;game.toast(n+'  +175 SCRAP');save()}})}
function statsFor(type,isPlayer){
 let [name,role,gun,alt,hp,speed,turn,velocity,damage,delay,cool,mag]=tankspecs[type],up=isPlayer?profile.up[type]:[0,0,0,0];
 return {name,role,gun,alt,hp:Math.round(hp*(1+.1*up[0])),speed:speed*(1+.065*up[1]),turn,velocity,damage:damage*(1+up[2]*.085),delay:delay/(1+.08*up[3]),cool,mag,range:type===3?95:445}
}
const ctrl={keys:{},stick:{x:0,y:0},mx:.5,my:.428,fire:false,alt:false,wasAim:false,rear:false,zoom:1,clear(){this.keys={};this.stick={x:0,y:0};this.fire=this.alt=this.rear=false}};
class Round{
 constructor(renderer,mode,boss){
  this.renderer=renderer;this.mode=mode;this.boss=boss;this.type=profile.type;this.paint=profile.paint;this.gadget=profile.gadget;
  this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(54,innerWidth/innerHeight,.18,1900);
  this.tanks=[];this.shots=[];this.timers=[];this.fields=[];this.state={};this.time=0;this.age=0;this.started=false;this.ended=false;
  this.kills=0;this.damage=0;this.distance=0;this.shake=0;this.danger=0;this.hit=0;this.streak=0;this.indicators=[];this.floaters=[];this.orbit=0;
  this.world=Desert.create(this.scene,mode);this.effects=new Effects(this);
  this.fx=(...args)=>this.effects.emit(...args);
  this.toast=(text)=>{this.message=text;this.messageTime=2.35};
  if(mode==='duel')DuelClient.spawn(this);else Modes.start(this);
  this.camYaw=this.player.yaw;this.camY=this.player.y;ctrl.clear();ctrl.mx=.5;ctrl.my=.428;ctrl.wasAim=false;
  this.tanks.forEach(t=>this.sync(t,.016,true));this.cameraStep(1,true);this.world.update(.001,0,this.camera);
  this.aim();this.tanks.forEach(t=>this.sync(t,.001,true));
 }
 spawn(type,x,z,yaw,team,name,isPlayer=false){
  const stats=statsFor(type,isPlayer),paint=this.mode==='duel'?DuelClient.paints[team]:isPlayer?this.paint:(this.tanks.length*3+type+1)%6;
  const model=type<5?Vehicles.make(type,paint):Vehicles.heavy(type);
  this.scene.add(model);
  let t={type,x,y:this.world.height(x,z),z,yaw,team,name,stats,model,isPlayer,hp:stats.hp,maxHp:stats.hp,speed:0,travel:0,turn:0,vx:0,vy:0,vz:0,air:0,turbo:false,r:type<5?2.25:[9,7,7,9,7][type-5],dead:false,aimYaw:yaw,aimPitch:0,turretYaw:yaw,pitch:0,bodyPitch:0,roll:0,input:{throttle:0,steer:0,boost:false,brake:false},reload:0,ammo:stats.mag,magTime:0,special:0,gadget:0,stun:0,boost:1,hidden:0,shield:0,recoil:0,ram:0,engine:0,track:0,jump:0,pad:0,burst:0,parts:[],suspension:[0,0,0,0]};
  if(type>=5)t.parts=model.userData.parts.map((m,i)=>{let hp=i===2?t.hp:type===5?125:115;return {hp,maxHp:hp,x,y:t.y+4,z,r:m.userData.radius||2.6,mesh:m}});
  if(isPlayer)this.player=t;
  this.tanks.push(t);this.sync(t,.01,true);return t
 }
 revive(t,x,z,yaw){
  Object.assign(t,{dead:false,x,y:this.world.height(x,z),z,yaw,aimYaw:yaw,turretYaw:yaw,hp:t.maxHp,speed:0,vx:0,vz:0,vy:0,air:0,stun:0,shield:3,engine:0,track:0,mark:null,ammo:t.stats.mag,reload:0,magTime:0});t.model.visible=true;this.sync(t,.01,true);
  if(t===this.player)this.cameraStep(1,true)
 }
 sound(name,x,z){let p=this.player;if(!p)return;let d=hyp(x-p.x,z-p.z);AudioFX.play(name,d,-sin(Math.atan2(x-p.x,z-p.z)-this.camYaw)*Math.min(1,d/20))}
 kick(x,z,k){let p=this.player;this.shake=Math.min(.95,this.shake+k/(1+(hyp(x-p.x,z-p.z)/15)**2))}
 later(delay,fn){this.timers.push({delay,fn})}
 finish(win,title,detail){
  if(this.ended)return;this.ended=true;
  const bonus=Math.floor(this.damage*.13+this.kills*48+Math.min(80,this.distance/35));
  const reward=(win?300:55)+bonus;if(win){profile.wins++;progress('wins',1)}
  profile.scrap+=reward;save();this.result={win,title,detail,bonus,reward};this.resultTime=0
 }
 physics(t,dt){
  if(t.dead)return;
  let p=t===this.player,s=t.stats,i=t.input,gas=t.stun?0:i.throttle||0,brake=i.brake||t.stun>0,
  boost=(i.boost&&t.boost>0&&gas>.2&&!t.boostLock)||t.pad>0||t.ram>0;
  if(t.boost<.015)t.boostLock=true;if(t.boost>.24)t.boostLock=false;
  if(boost&&!t.turbo&&p)AudioFX.play('boost');
  if(boost&&p)progress('turbo',dt);
  t.turbo=boost;t.boost=clamp(t.boost+dt*(boost?-.245:.115),0,1);
  let steer=t.stun?0:i.steer||0,grip=t.type===1?4.6:t.type===2?7.1:5.6,fast=clamp(abs(t.speed)/s.speed,0,1);
  let desired=steer*s.turn*(1-.38*fast)*(brake?1.4:1)*(t.track?.53:1)*(t.air>.3?.38:1);
  t.turn=mix(t.turn,desired,1-Math.exp(-dt*(t.type===2?4.4:7)));t.yaw+=t.turn*dt;
  let f=sin(t.yaw),c=cos(t.yaw),v=t.vx*f+t.vz*c,slip=t.vx*c-t.vz*f;
  let top=s.speed*(boost?1.52:1)*(t.engine?.68:1)*(t.track?.73:1);
  let target=t.ram>0?top*1.32:gas*top*(gas<0?.58:1),acc=s.speed*(boost?1.8:t.type>=5?1.25:.8);
  if(t.air<.08){v+=clamp(target-v,-dt*acc*(brake?2.35:gas?1:.56),dt*acc*(brake?2.35:gas?1:.56));if(brake)v*=Math.exp(-dt*2.15);slip*=Math.exp(-dt*(brake?1.65:grip*(1-.31*fast)))}
  t.vx=f*v+c*slip;t.vz=c*v-f*slip;
  t.speed=v;t.x+=dt*t.vx;t.z+=dt*t.vz;
  let radius=hyp(t.x,t.z);if(radius>424){t.x*=424/radius;t.z*=424/radius;t.vx*=.64;t.vz*=.64;if(p)this.toast('RETURN TO THE COMBAT ZONE')}
  for(let o of this.world.obstacles){
   if(o.dead||abs(o.x-t.x)>t.r+o.r||abs(o.z-t.z)>t.r+o.r||t.air>o.h)continue;
   let d=dist(o,t)||.01,l=o.r+t.r-d;if(l<=0)continue;
   if((o.kind==='wood'||o.kind==='barrel'||t.ram>0||t.type>=5)&&isFinite(o.hp)&&(abs(v)>3||t.type>=5)){this.breakObject(o,999,t);continue}
   let nx=(t.x-o.x)/d,nz=(t.z-o.z)/d;t.x+=l*nx;t.z+=l*nz;let speed=t.vx*nx+t.vz*nz;
   if(speed<0){t.vx-=nx*speed*1.1;t.vz-=nz*speed*1.1;if(speed< -9&&p){this.kick(t.x,t.z,.19);this.sound('impact',t.x,t.z)}}
  }
  if(this.mode==='gp'){
   for(let o of this.world.boosts)if(!t.pad&&dist(t,o)<o.r+t.r){t.pad=1.65;t.boost=1;if(p)this.toast('TURBO PICKUP')}
   for(let o of this.world.ramps)if(!t.jump&&abs(v)>11&&dist(t,o)<o.r+t.r){t.jump=1.65;t.vy=8.7;t.air=.12}
  }
  t.vy-=dt*19;t.air+=t.vy*dt;if(t.air<=0){if(p&&t.vy< -7)this.kick(t.x,t.z,.35);t.vy=t.air=0}
  t.travel+=dt*v;if(p){this.distance+=dt*abs(v);progress('meters',dt*abs(v))}
  this.sync(t,dt);this.effects.track(t);
  if(t.air<.1&&(abs(v)>1||abs(t.turn)>.45)&&Math.random()<dt*(p?45:15)){
   let side=(Math.random()>.5?1:-1)*1.65;
   this.fx('dust',t.x-f*2.7+c*side,t.y+.26,t.z-c*2.7-f*side,null,.5+fast*(brake?1.6:.74))
  }
 }
 sync(t,dt,initial=false){
  let f=sin(t.yaw),c=cos(t.yaw),height=this.world.height,l=t.type<5?2.28:t.r*.68,w=t.type<5?1.45:t.r*.51;
  const h=(dx,dz)=>height(t.x+c*dx+f*dz,t.z-f*dx+c*dz);
  let a=h(w,l),b=h(-w,l),d=h(w,-l),e=h(-w,-l),mid=(a+b+d+e)*.25,k=initial?1:1-Math.exp(-dt*13);
  t.y=mix(t.y,Math.max(height(t.x,t.z)-.09,mid)+t.air,k);
  let slope=Math.atan2(d+e-a-b,l*4),bank=Math.atan2(a+d-b-e,w*4);
  t.bodyPitch=mix(t.bodyPitch,slope-clamp(t.vy*.019,-.18,.18)+t.recoil*.026,k);t.roll=mix(t.roll,bank+clamp(t.turn*t.speed*.0025,-.085,.085),k);
  t.suspension=[a,b,d,e].map((y,j)=>clamp(y-mid+(j<2?1:-1)*slope*l-(j%2?-1:1)*bank*w,-.29,.29));
  let m=t.model,u=m.userData;m.position.set(t.x,t.y,t.z);m.rotation.set(t.bodyPitch,t.yaw,t.roll,'YXZ');
  if(!t.dead&&!t.stun&&this.mode!=='duel'){
   let turn=(t.type>=5?1.28:t.type===2?1.87:3.05)*dt;
   t.turretYaw+=clamp(delta(t.turretYaw,t.aimYaw),-turn,turn);t.pitch=mix(t.pitch,clamp(t.aimPitch,-.34,.58),initial?1:1-Math.exp(-dt*11))
  }
  if(u.turret)u.turret.rotation.y=t.turretYaw-t.yaw;
  if(u.gun)u.gun.rotation.x=-t.pitch-t.bodyPitch*cos(t.turretYaw-t.yaw)+t.roll*sin(t.turretYaw-t.yaw);
  Vehicles.update(m,dt,{speed:t.speed,turn:t.turn,throttle:t.input.throttle,recoil:t.recoil,hp:Math.max(0,t.hp/t.maxHp),time:this.age,air:t.air,travel:t.travel,suspension:t.suspension});
  for(let part of t.parts){let wp=part.mesh.getWorldPosition(vec());part.x=wp.x;part.z=wp.z;part.y=wp.y;if(part.hp<=0)part.mesh.visible=false}
 }

 collisions(){
  for(let i=0;i<this.tanks.length;i++)for(let j=i+1;j<this.tanks.length;j++){
   let a=this.tanks[i],b=this.tanks[j];if(a.dead&&b.dead||this.mode==='gp'&&(a.dead||b.dead)||abs(a.y-b.y)>6)continue;
   let d=dist(a,b)||.01,o=a.r+b.r-d;if(o<=0)continue;
   let nx=(a.x-b.x)/d,nz=(a.z-b.z)/d,weight=a.dead||a.type>=5?0:b.dead||b.type>=5?1:.5;
   a.x+=nx*o*weight;a.z+=nz*o*weight;b.x-=nx*o*(1-weight);b.z-=nz*o*(1-weight);
   let dv=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
   if(dv<0){
    a.vx-=dv*nx*weight*1.3;a.vz-=dv*nz*weight*1.3;b.vx+=dv*nx*(1-weight)*1.3;b.vz+=dv*nz*(1-weight)*1.3;
    for(let [x,y] of [[a,b],[b,a]])if(x.ram>0&&!y.dead&&x.team!==y.team){x.ram=0;this.fx('explosion',y.x,y.y+1,y.z,null,1.45);this.hurt(y,135,x);y.stun=Math.max(y.stun,1.2)}
    if(dv< -13){this.sound('impact',a.x,a.z);this.fx('spark',(a.x+b.x)/2,a.y+1,(a.z+b.z)/2);if(a.isPlayer||b.isPlayer)this.shake=.33}
   }
  }
 }
 cameraStep(dt,initial=false){
  let p=this.player,cam=this.camera,reverse=ctrl.rear||ctrl.keys.KeyC;
  let edge=ctrl.wasAim?(ctrl.mx<.055?(.055-ctrl.mx)*31:ctrl.mx>.945?(.945-ctrl.mx)*31:0):0;
  if(!reverse)this.orbit=edge?this.orbit+edge*dt:this.orbit*Math.exp(-dt*2.7);
  let y=p.yaw+(reverse?PI:this.orbit);
  this.camYaw+=delta(this.camYaw,y)*(initial||reverse!==this.wasReverse?1:1-Math.exp(-dt*5.6));this.wasReverse=reverse;
  let f=sin(this.camYaw),c=cos(this.camYaw),k=initial?1:1-Math.exp(-dt*6);
  this.camY=mix(this.camY,p.y,k);
  let zoom=ctrl.zoom*Math.max(1,Math.min(1.44,1.36/cam.aspect)),length=(13.1+(p.turbo?1.25:0))*zoom,yOffset=7.35*zoom;
  for(let ob of this.world.obstacles){
   if(ob.dead||ob.h<3||abs(ob.x-p.x)>length+ob.r||abs(ob.z-p.z)>length+ob.r)continue;
   let depth=(p.x-ob.x)*f+(p.z-ob.z)*c,side=abs((ob.x-p.x)*c-(ob.z-p.z)*f);
   if(depth<1||depth>length+ob.r||side>ob.r+1)continue;
   if(ob.h>2+depth*.36)length=Math.max(3.4,Math.min(length,depth-Math.sqrt((ob.r+1)**2-side**2)-.3))
  }
  let x=p.x-f*length,z=p.z-c*length,h=Math.max(this.camY+yOffset,this.world.height(x,z)+1.6),j=this.shake;
  cam.position.set(x+rand(-j,j)*.23,h+rand(-j,j)*.28,z+rand(-j,j)*.23);
  let rise=clamp((this.world.height(p.x+f*22,p.z+c*22)-p.y)/22,-.135,.135);
  this.slope=mix(this.slope||0,rise,k);
  let tilt=.212-this.slope*.66+Math.max(0,12*zoom-length)*.058;
  cam.rotation.set(-tilt+rand(-j,j)*.018,this.camYaw+PI,rand(-j,j)*.013,'YXZ');
  let fov=54+(p.turbo?6:0)+Math.max(0,1.28-cam.aspect)*12;
  cam.fov=mix(cam.fov,fov,k);cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
 }
 aim(){
  let p=this.player,cam=this.camera,origin=cam.position,dir=vec(ctrl.mx*2-1,1-ctrl.my*2,.5).unproject(cam).sub(origin).normalize(),chosen=null,best=Infinity;
  let pt=origin.clone().addScaledVector(dir,420);
  const candidates=[];
  for(let t of this.tanks)if(t!==p&&!t.dead&&!t.hidden){
   if(t.parts.length){for(let part of t.parts)if(part.hp>0)candidates.push([t,part,part])}
   else candidates.push([t,{x:t.x,y:t.y+1.7,z:t.z},null])
  }
  for(let [t,target,part] of candidates){
   let wp=vec(target.x,target.y,target.z),screen=wp.clone().project(cam);if(screen.z>=1||screen.z<0)continue;
   let diff=hyp(((screen.x+1)*.5-ctrl.mx)*innerWidth,((1-screen.y)*.5-ctrl.my)*innerHeight),
   radius=Math.min(95,Math.max(23,(part?2.6:2.1)*innerHeight/wp.distanceTo(origin)))+(touchUI?18:6);
   if(diff<radius&&diff<best){best=diff;chosen=t;pt=wp;this.aimPart=part}
  }
  if(!chosen){
   this.aimPart=null;
   for(let d=15;d<420;d+=2){let x=origin.x+d*dir.x,z=origin.z+d*dir.z,h=origin.y+d*dir.y;if(h<this.world.height(x,z)+.13){pt.set(x,h,z);break}}
  }
  this.lock=chosen;this.aimAt=pt;
  let range=dist(pt,p),seconds=range/p.stats.velocity;
  if(chosen){pt.x+=chosen.vx*seconds*.77;pt.z+=chosen.vz*seconds*.77}
  p.aimYaw=Math.atan2(pt.x-p.x,pt.z-p.z);p.aimPitch=Math.atan2(pt.y-p.y-2.3+(p.type===4?0:4.905*seconds*seconds),Math.max(2,dist(pt,p)));
 }
 tick(dt){
  let p=this.player;this.age+=dt;
  this.shake*=Math.exp(-dt*6.5);
  for(let key of ['danger','hit','messageTime'])this[key]=Math.max(0,(this[key]||0)-dt);
  if(this.ended){this.resultTime+=dt;if(this.resultTime>1.4)UI.open('result');return}
  if(!this.started){this.cameraStep(dt);this.aim();this.sync(p,dt);return}
  this.time+=dt;
  if((this.time%3)<dt)save();
  let keys=ctrl.keys;
  p.input.throttle=clamp(+(!!keys.KeyW)-(+!!keys.KeyS)-ctrl.stick.y,-1,1);
  p.input.steer=clamp(+(!!keys.KeyA)-(+!!keys.KeyD)-ctrl.stick.x,-1,1);
  p.input.brake=!!keys.Space;p.input.boost=!!(keys.ShiftLeft||keys.ShiftRight);
  for(let t of this.tanks){
   let reloading=t.magTime>0;
   for(let key of ['reload','magTime','special','gadget','stun','shield','hidden','ram','engine','track','jump','pad','burst','flash'])t[key]=Math.max(0,(t[key]||0)-dt);
   if(reloading&&!t.magTime){t.ammo=t.stats.mag;if(t===p)AudioFX.play('ready')}
   t.recoil=Math.max(0,t.recoil-dt*(t.type===1?8:3.7));
   if(t.dead||t.hp/t.maxHp<.48){
    let k=t.type>=5?2:1,x=t.x-sin(t.yaw)*2,z=t.z-cos(t.yaw)*2;
    if(Math.random()<dt*11)this.fx('smoke',x,t.y+1.7,z,0x262324,k*(t.dead?1.65:.84));
    if(t.dead||t.hp/t.maxHp<.25){this.fx('fire',x,t.y+1.6,z,null,k);if(Math.random()<dt*4)this.effects.cloudAt(x,t.y+2,z,1,4,0,.13,1.5,0xff8a24,2,true)}
    if(!t.dead&&Math.random()<dt*3)this.effects.cloudAt(x,t.y+.9,z,0,.2,0,.22,.5,0x24190f,1,false,9)
   }
  }
  for(let i=this.timers.length-1;i>=0;i--){let item=this.timers[i];if((item.delay-=dt)<=0){this.timers.splice(i,1);item.fn()}}
  Modes.update(this,dt);
  for(let t of this.tanks)this.physics(t,dt);
  this.collisions();this.cameraStep(dt);this.aim();
  if(!p.dead){
   this.pendingShot=Math.max(0,(this.pendingShot||0)-dt);
   if(ctrl.fire||this.pendingShot&&abs(delta(p.turretYaw,p.aimYaw))<.044)this.fire(p);
   if(ctrl.alt)this.fire(p,true,this.lock)
  }
  this.shotStep(dt);this.fieldStep(dt);
  for(let list of [this.floaters,this.indicators])for(let i=list.length-1;i>=0;i--)if((list[i].life-=dt)<=0)list.splice(i,1)
 }
 render(dt){
  this.world.update(dt,this.age,this.camera);this.effects.update(dt);this.renderer.render(this.scene,this.camera);
  UI.draw(this)
 }
 dispose(){
  for(let t of this.tanks){t.model.removeFromParent();Vehicles.dispose?.(t.model)}
  this.world.dispose?.();this.effects.map.dispose();disposeTree(this.scene)
 }
}
