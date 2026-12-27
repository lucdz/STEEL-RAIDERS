/* STEEL RAIDERS — commander tactics, racing and encounters. */
window.Modes=(()=>{
'use strict';
const {sin,cos,hypot,atan2,abs,PI,sqrt}=Math, tau=2*PI;
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h)),delta=a=>a-tau*Math.floor(a/tau+.5);
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z),dir=(a,b)=>atan2(b.x-a.x,b.z-a.z);
const off=(a,y,r)=>({x:a.x+sin(y)*r,z:a.z+cos(y)*r}),rnd=(a,b)=>a+Math.random()*(b-a);
const live=t=>t&&!t.dead&&t.hp>0, pad=n=>('0'+n).slice(-2);
const names=['Viper','Kestrel','Rivet','Rook','Nomad','Kraken','Badger','Mako','Vandal'];
const bosses=['Behemoth','Scorpion','Leviathan','Overlord'];
function bot(t,i){
 t.ai={i,side:i%2?1:-1,skill:rnd(.79,1.05),think:0,change:rnd(3,7),choose:0,target:null,
  range:([90,64,115,32,139][t.type]||100)*rnd(.86,1.14),shot:rnd(3.5,6.5),burst:0,special:rnd(13,25),
  goal:null,evade:0,back:0,probe:1,x:t.x,z:t.z,noise:rnd(0,tau),hp:t.hp,retreat:0,avoid:0};
 return t;
}
function start(g){
 const s=g.state={phase:1,place:1,progress:0,escorts:[],heavy:null,finale:0,salvoAt:4.2,pattern:0,waveAt:11,charge:0};
 const player=(x,z,yaw)=>g.spawn(g.type,x,z,yaw,0,'Raider',true);
 if(g.mode==='ffa'){
  player(0,-170,0);
  [[-196,-73],[198,-60],[-106,116],[6,220],[204,179]].forEach(([x,z],i)=>{
   const a=bot(g.spawn([1,0,2,4,3][i],x,z,atan2(-x,-z),i+1,names[i]),i).ai;
   a.opening=[{x:-70,z:-92},{x:82,z:-67},null,null,{x:110,z:58}][i];
  });
 }else if(g.mode==='gp'){
  const route=g.world.route,y=dir(route[0],route[1]);
  const grid=n=>off(off(route[0],y,-19-Math.floor(n/2)*11),y+PI/2,n%2?4.7:-4.7);
  function init(t,n){t.race={slot:n,passed:0,next:0,step:0,place:n+1,progress:0,reviveAt:0,
   lane:n%2?4.6:-4.6,cut:false,lastGate:0,lastMove:0,lastX:t.x,lastZ:t.z}}
  let p=grid(8),i=0;
  init(player(p.x,p.z,y),8);s.place=9;
  for(let n=0;n<10;n++){
   if(n===8)continue;
   p=grid(n);let t=bot(g.spawn([0,3,2,4,1,0,3,4,1][i],p.x,p.z,y,i+1,names[i]),i);
   init(t,n);t.ai.pace=rnd(.75,.93);i++;
  }
 }else if(g.mode==='convoy'){
  player(0,-340,0);s.heavy=bot(g.spawn(5,0,-285,0,1,'Iron Convoy'),4);s.heavy.coreLocked=true;
  s.escorts=[[-16,-17],[16,-18],[-17,17],[17,19]].map(([x,z],i)=>{
   let t=bot(g.spawn([0,1,2,3][i],x,-285+z,i<2?PI:0,1,names[i]),i);
   t.ai.guard={x,z};t.ai.shot=4+i*1.35;t.ai.special=24+i*8;return t;
  });
  s.salvoAt=9;s.endZ=290;
 }else{
  player(0,-135,0);s.heavy=bot(g.spawn(g.boss+6,0,38,PI,1,bosses[g.boss]),0);s.heavy.coreLocked=true;
 }
}
function acquire(g,t){
 const a=t.ai;let best=null,rank=1e6;
 function check(b,decoy){
  if(!live(b)||b===t||b.team===t.team)return;
  let d=dist(t,b),y=dir(t,b);
  if((b.hidden>0&&d>24)||d>605)return;
  if(g.mode==='gp'&&(d>82||abs(delta(y-t.yaw))>1.6))return;
  let k=d+cos(b.yaw-y-PI)*22-(1-b.hp/(b.maxHp||b.hp))*36+abs(delta(y-t.turretYaw))*7;
  if(a.target===b)k-=21;if(decoy)k-=112;
  if(g.mode==='ffa'&&b===g.player&&g.time<19)k+=65;
  if(k<rank){best=b;rank=k}
 }
 for(let b of g.tanks)check(b,false);
 if(g.decoy)check(g.decoy,true);
 a.target=best;a.choose=g.time+rnd(.53,1.1);return best;
}
// Test the ballistic arc against hills, ruins, friendlies and burned-out hulls.
function clear(g,t,b,dx,dz,drop,y0){
 let d2=dx*dx+dz*dz,rise=b.y+1.4-y0;if(d2<25)return true;
 function hit(o,wreck){
  const ox=o.x-t.x,oz=o.z-t.z,u=(ox*dx+oz*dz)/d2;
  if(u<.01||u>.985)return false;
  const lx=ox-u*dx,lz=oz-u*dz,r=o.r+.18;
  if(lx*lx+lz*lz>r*r)return false;
  if(wreck===2)return true;
  return (wreck?o.y:g.world.height(o.x,o.z))+(wreck?2.5:o.h)>y0+rise*u+drop*u*(1-u);
 }
 for(let o of g.world.obstacles)if(!o.dead&&o.kind!=='wood'&&o.kind!=='barrel'&&hit(o,0))return false;
 for(let o of g.tanks)if(o!==t&&o!==b&&(o.dead||o.team===t.team)&&hit(o,o.dead?1:2))return false;
 let steps=Math.min(16,Math.ceil(sqrt(d2)/11));
 for(let j=1;j<steps;j++){
  const u=j/steps;
  if(g.world.height(t.x+dx*u,t.z+dz*u)>y0+rise*u+drop*u*(1-u)-.14)return false;
 }
 return true;
}
// Intercept relative motion before adding the elevation needed for shell drop.
function train(g,t,b){
 let a=t.ai,dx=b.x-t.x,dz=b.z-t.z,d=hypot(dx,dz),v=t.stats.velocity||130;
 let vx=b.vx||0,vz=b.vz||0,k=v*v-vx*vx-vz*vz,p=dx*vx+dz*vz;
 let flight=clamp((p+sqrt(Math.max(0,p*p+k*d*d)))/Math.max(1,k),0,3.1);
 dx+=vx*flight*a.skill;dz+=vz*flight*a.skill;
 let aimD=hypot(dx,dz),y0=t.y+(t.type>=5?5.75:2.3);
 flight=Math.max(0,aimD-(t.type>=5?6:4))/v;
 let drop=t.type===4?0:4.905*flight*flight,q=g.time*1.8+a.noise;
 let spread=(b===g.player?1.15:1)*(.008+.021*(1-a.skill))*(g.mode==='gp'?2:1);
 t.aimYaw=atan2(dx,dz)+sin(q)*spread;
 t.aimPitch=clamp(atan2(b.y+1.44-y0+drop,Math.max(1,aimD-3.5))+.46*spread*cos(q*1.19),-.32,.48);
 a.aligned=abs(delta(t.aimYaw-t.turretYaw))<clamp(2.2/Math.max(1,d),.016,.2)&&abs(t.aimPitch-t.pitch)<.05;
 a.sees=clear(g,t,b,dx,dz,drop,y0);return d;
}
function engage(g,t,b,d){
 const a=t.ai,gp=g.mode==='gp',player=b===g.player,escort=g.mode==='convoy';
 if(escort&&d>145)return;
 if(!a.aligned||!a.sees||d>(t.type===3?78:gp?76:t.type===4?288:210)||t.stun>0||(player&&g.mode==='ffa'&&g.time<14))return;
 if(!gp&&g.time>a.special&&!t.special&&(t.type!==3||d<36)&&(t.type!==4||d<41)){
  g.fire(t,true,b);a.special=g.time+rnd(17,30);
 }
 if(g.time<a.shot||t.reload>0)return;
 g.fire(t,false,b);
 if(t.type===1&&++a.burst<(gp?3:5)){a.shot=g.time+.11;return}
 a.burst=0;
 let delay=gp?rnd(4.4,7.2):escort?rnd(4.8,6.7):player?rnd(2.8,4.4):rnd(1.55,2.65);
 a.shot=g.time+delay*(t.type===2||t.type===4?1.15:1);
}
function cover(g,t,b){
 let goal=null,score=94;
 for(let o of g.world.obstacles){
  if(o.dead||o.r<2.4||o.h<2.6||o.kind==='barrel'||abs(o.x-t.x)>66||abs(o.z-t.z)>66)continue;
  let p=off(o,dir(b,o),o.r+t.r+3.8);
  if(hypot(p.x,p.z)>389)continue;
  let cost=dist(t,p)-Math.min(o.r,9)+Math.max(0,dist(t,b)-dist(p,b))*.9;
  if(cost<score){goal=p;score=cost}
 }
 return goal;
}
function dodge(g,t){
 let a=t.ai;
 if(a.evade>g.time)return;
 for(let p of g.shots){
  if(p.dead||p.owner===t||p.owner?.team===t.team)continue;
  const x=p.x-t.x,z=p.z-t.z,vx=p.vx-t.vx,vz=p.vz-t.vz;
  const eta=-(vx*x+vz*z)/(vx*vx+vz*vz+1);
  if(eta<.17||eta>1.16||abs(p.y-t.y)>25||hypot(x+vx*eta,z+vz*eta)>4.6||Math.random()<.24)continue;
  a.evade=g.time+eta+.14;a.evadeSign=sin(t.yaw)*vz-cos(t.yaw)*vx>0?-1:1;
  a.stop=abs(t.speed)>12&&abs(cos(atan2(vx,vz)-t.yaw))<.64;return;
 }
}
function tactics(g,t,b,d){
 let a=t.ai,y=dir(b,t),hp=t.hp/t.maxHp,now=g.time;
 if(now>=a.change){
  a.change=now+rnd(4.5,8.2);a.side=sin(y-b.yaw)>0?1:-1;
  if(Math.random()<.23)a.side*=-1;
 }
 if((hp<.47&&t.hp<a.hp-.4||hp<.28&&d<57)&&now>a.retreat+2){
  a.cover=cover(g,t,b);a.retreat=now+rnd(3.8,6.2);
 }
 a.hp=t.hp;
 if(g.mode==='ffa'&&now<5&&a.opening)return a.opening;
 if(a.retreat>now)return a.cover||off(t,y,48);
 if(a.guard){
  let h=g.state.heavy,lane={x:h.x+a.guard.x,z:h.z+a.guard.z};
  if(dist(t,h)>94||d>113)return lane;
  if(a.guard.z>0&&d>58)return {x:lane.x,z:h.z+Math.min(14,Math.max(-25,b.z-h.z))};
 }
 if(!a.sees&&d<1.25*a.range)return off(b,y+a.side*.76,Math.max(24,d*.8));
 if(d>a.range*1.32)return off(b,y+a.side*.55,a.range*.73);
 if(t.type===3&&d<29&&!t.special)return {x:b.x,z:b.z};
 let angle=cos(y-b.yaw)<-.38?.24:.64;
 return off(b,y+a.side*angle,clamp(d+.48*(a.range-d),.70*a.range,1.12*a.range));
}
// A short swept corridor finds the first obstruction. Keep to one side until clear.
function steer(g,t,p,pace,race=false){
 const a=t.ai,i=t.input,n=g.time,heavy=t.type>=5;
 let d=dist(t,p),yaw=dir(t,p),speed=abs(t.speed),range=clamp(speed*.96+9,11,33);
 if(hypot(t.x,t.z)>396&&!race)yaw=atan2(-t.x,-t.z);
 if(a.probe<=n){
  if(hypot(t.x-a.x,t.z-a.z)<1.45&&d>10&&!t.stun&&a.back<n-1.4){a.back=n+.88;a.side*=-1}
  a.probe=n+1.45;a.x=t.x;a.z=t.z;
 }
 if(a.back>n){i.brake=false;i.steer=-a.side;i.throttle=-.9;i.boost=false;return}
 if(n>=a.avoid){
  const f=sin(yaw),c=cos(yaw);let min=range,correction=0;
  function check(o,pad){
   let dx=o.x-t.x,dz=o.z-t.z,forward=dx*f+dz*c,side=dx*c-dz*f;
   let width=t.r+o.r+pad;
   if(forward<0||forward>min+o.r||abs(side)>width||forward-o.r>Math.min(range,d))return;
   min=forward-o.r;
   correction=(side>=0?-1:1)*clamp(atan2(width-abs(side)+1.8,Math.max(1,min))+.15,.21,1.35);
  }
  for(let o of g.world.obstacles)if(!o.dead&&o.kind!=='wood'&&!(heavy&&Number.isFinite(o.hp)))check(o,1.15);
  for(let other of g.tanks)if(other!==t&&(!other.dead||!race)&&(!race||other.dead||other.speed<t.speed+1))check(other,.52);
  a.correction=correction;a.avoid=n+rnd(.16,.28);
 }
 yaw+=a.correction||0;
 let err=delta(yaw-t.yaw),turn=abs(err);
 i.steer=clamp(err*2.5-t.turn*.26,-1,1);i.brake=turn>.94&&speed>7.5;
 i.throttle=pace*(turn>1.6?0:turn>.95?.35:turn>.52?.62:1);
 if(!race)i.throttle*=clamp((d-2)/10,0,1);
 i.boost=!heavy&&turn<.19&&d>(race?21:85)&&t.boost>(race?.21:.55)&&!a.correction;
 if(a.evade>n&&!race){
  i.brake=a.stop;i.steer=a.evadeSign;i.throttle=a.stop?0:1;i.boost=!a.stop;
 }
}
function drive(g,t,racing){
 const a=t.ai,n=g.time;
 if(n>=a.think){
  a.think=n+rnd(.078,.135);
  let b=(n>=a.choose||!live(a.target)||a.target.hidden>0)?acquire(g,t):a.target;
  if(b){
   let d=train(g,t,b);engage(g,t,b,d);
   if(!racing){a.goal=tactics(g,t,b,d);dodge(g,t)}
  }else{
   t.aimYaw=t.yaw;t.aimPitch=0;a.goal=a.guard?off(g.state.heavy,0,a.guard.z):{x:0,z:0};
  }
 }
 if(!racing&&a.goal)steer(g,t,a.goal,a.retreat>n?1:.87);
}
// Gate 01 is the start/finish line. Passing 01, then two sets of 02..10,01 wins.
function raceTarget(g,t){
 let {route,road}=g.world,r=t.race,goal=route[r.next];
 if(!r.passed||!road?.length||r.cut)return off(goal,dir(t,goal)+PI/2,r.lane*.55);
 let len=road.length,per=len/10,base=((r.next+9)%10)*per;
 const sample=i=>road[(base+i)%len];
 let d=Infinity,near=r.step;
 for(let i=Math.max(0,r.step-2);i<=per;i++){
  let nd=dist(t,sample(i));if(nd<d){d=nd;near=i}
 }
 r.step=near;
 let j=near,look=14+Math.max(0,t.speed)*.69;
 while(j<per&&dist(t,sample(j))<look)j++;
 if(j===per&&dist(t,goal)>23&&abs(delta(dir(t,goal)-t.yaw))>1.5)return goal;
 let lane=r.lane*(.74+.24*sin(g.time*.35+t.ai.noise));
 let p=off(sample(j),dir(sample(j),sample(j+1))+PI/2,lane);
 for(let b of g.world.boosts){
  if(dist(b,p)<9&&dist(b,t)<37&&abs(delta(dir(t,b)-t.yaw))<.32){p=b;break}
 }
 return p;
}
function revive(g,t){
 let r=t.race,route=g.world.route,k=r.next,prev=route[(k+9)%10],goal=route[k],yaw=dir(prev,goal);
 let pos=r.passed?off(prev,yaw,8):off(route[0],dir(route[0],route[1]),-21);
 if(!r.passed)yaw=dir(route[0],route[1]);
 pos=off(pos,yaw+PI/2,r.lane);
 g.revive(t,pos.x,pos.z,yaw);r.reviveAt=0;r.step=0;r.lastMove=g.time;r.lastX=t.x;r.lastZ=t.z;
}
function race(g){
 let route=g.world.route,n=g.time,s=g.state,p=g.player;
 for(let t of g.tanks){
  let r=t.race;
  if(t.dead){
   if(!r.reviveAt)r.reviveAt=n+2;
   if(n>=r.reviveAt)revive(g,t);
   else continue;
  }
  let d=dist(t,route[r.next]);
  if(d<19.5){
   r.passed++;r.next=(r.next+1)%10;r.step=0;r.lastGate=n;
   if(r.passed>20){
    let won=t===p;
    if(won)r.place=s.place=1;
    g.finish(won,won?'Checkered flag':'Race over',won?'First across the line in '+n.toFixed(1)+' seconds':t.name+' finished first  /  Position '+p.race.place+' of 10');return;
   }
   r.cut=(r.next===3||r.next===7)&&Math.random()<.48;
   if(t===p&&r.passed===11)g.toast('FINAL LAP');
   d=dist(t,route[r.next]);
  }
  let length=dist(route[(r.next+9)%10],route[r.next]);
  r.progress=r.passed+clamp(1-d/length,-.95,.999);
  if(t===p)continue;
  if(hypot(t.x-r.lastX,t.z-r.lastZ)>5){r.lastX=t.x;r.lastZ=t.z;r.lastMove=n}
  if(n-r.lastMove>7.5||n-r.lastGate>39){revive(g,t);r.lastGate=n}
  drive(g,t,true);
  let gap=clamp((p.race.progress-r.progress)*.038,-.07,.09);
  let pace=clamp(Math.min(t.ai.pace,p.stats.speed/t.stats.speed*(.63+.19*t.ai.skill))+gap,.37,1);
  steer(g,t,raceTarget(g,t),pace,true);
 }
 let ranked=g.tanks.slice().sort((a,b)=>b.race.progress-a.race.progress);
 ranked.forEach((t,i)=>{t.race.place=i+1});s.place=p.race.place;s.progress=p.race.passed;
}
function remaining(h){return Number(h.parts[0].hp>0)+Number(h.parts[1].hp>0)}
function heavyShot(g,h,delay){
 const a=h.ai;
 if(g.time>=a.think){
  a.think=g.time+.09;
  let target=acquire(g,h);if(!target)return null;
  let d=train(g,h,target);
  if(a.sees&&a.aligned&&g.time>a.shot&&d<265&&remaining(h)&&!h.reload&&!h.stun){
   g.fire(h,false,target);a.shot=g.time+delay*(remaining(h)===1?1.46:1);
  }
 }
 return live(a.target)?a.target:null;
}
function convoy(g){
 const s=g.state,h=s.heavy,n=g.time,esc=s.escorts.filter(live);
 if(h.z>=s.endZ){g.finish(false,'Convoy escaped','The fortress reached the extraction point.');return}
 let guns=remaining(h);
 h.coreLocked=!!(esc.length||guns);
 if(!h.coreLocked&&s.phase!==3){g.toast('REACTOR EXPOSED');s.phase=3}
 else if(!esc.length&&guns)s.phase=2;
 let i=h.input; i.throttle=.76;i.steer=clamp(delta(atan2(-h.x,18)-h.yaw)*1.75,-1,1);i.brake=false;i.boost=false;
 const b=heavyShot(g,h,5.6);
 if(b&&dist(h,b)<230&&guns&&n>s.salvoAt&&!h.stun){
  let u=dir(h,b),p={x:b.x+(b.vx||0)*.78,z:b.z+(b.vz||0)*.78};
  for(let j=0;j<guns;j++){
   let at=off(p,u+PI/2,(j-(guns-1)/2)*11);
   g.warn(at.x,at.z,10,1.85+.26*j,45,h,'artillery');
  }
  s.salvoAt=n+10;
 }
 for(let t of esc){
  let a=t.ai;
  // The lead pair screens the road, then wheels around to replace fallen rearguards.
  if(a.guard.z>0&&s.escorts[a.i-2].hp>0&&g.player.z<h.z-6&&t.hp===t.maxHp){
   let lane={x:h.x+a.guard.x,z:h.z+a.guard.z+7};
   t.aimYaw=t.yaw;t.aimPitch=0;
   steer(g,t,lane,clamp((lane.z-t.z)*.048+.17,.18,.76));
  }else drive(g,t,false);
 }
}
function strike(g,h,b){
 const s=g.state,k=g.boss,n=g.time,phase=s.phase,arms=remaining(h);
 let yaw=dir(h,b),vel=hypot(b.vx||0,b.vz||0),run=vel>3?atan2(b.vx,b.vz):yaw;
 let x=b.x+(b.vx||0)*.94,z=b.z+(b.vz||0)*.94;
 const warn=(p,r,delay,dmg,kind)=>g.warn(p.x,p.z,r,delay,dmg,h,kind);
 let p={x,z};s.pattern++;
 let rate=[7.4,7.9,9.3,7.6][k]-phase*.86;
 if(k===0){
  // A rolling broadside walks down the escape lane. Close with a ground pound.
  if(dist(h,b)<32&&s.pattern%2===0){
   warn(h,29,1.45,103,'slam');g.fx('ring',h.x,h.y+1,h.z,0xff6611,1.8);
  }else{
   for(let i=-1;i<=phase;i++)warn(off(p,run,i*12),9.5,1.42+(i+1)*.31,55,'artillery');
   if(arms&&phase>=2&&s.pattern%2===0)g.fire(h,true,b);
  }
 }else if(k===1){
  // Tail-launched tracking missiles and a fan of impact zones ahead of the claws.
  if(arms&&s.pattern%2===1)g.fire(h,true,b);
  for(let i=-phase;i<=phase;i++){
   let at=off(p,yaw+PI/2,i*10);warn(at,8.4,1.5+abs(i)*.18,47,'missile');
  }
  if(phase>1){s.charge=n+2.4;s.rush=off(b,yaw,12)}
 }else if(k===2){
  // Staggered siege rings converge on the predicted firing position.
  let count=4+phase;
  for(let j=0;j<count;j++){
   let a=off(p,j*tau/count+s.pattern,17+phase*2);
   warn(a,12.8,1.83+.12*j,70,'artillery');
  }
  warn(p,14,2.6,96,'artillery');
  if(phase===3)warn(off(p,run,39),13,2.92,84,'artillery');
 }else{
  // Crossing energy lances leave a narrow lateral dodge window.
  for(let j=-2;j<=2;j++)warn(off(p,yaw,j*12),8,1.47+(j+2)*.12,49,'energy');
  if(phase>1)for(let j of [-2,-1,1,2])warn(off(p,yaw+PI/2,j*12),8,2.45,43,'energy');
  if(phase===3)warn(h,32,1.75,65,'emp');
 }
 s.salvoAt=n+rate;
}
function titan(g){
 let s=g.state,h=s.heavy,n=g.time,k=g.boss,guns=remaining(h);
 h.coreLocked=guns>0;
 let phase=!guns||h.hp/h.maxHp<.39?3:guns===1||h.hp/h.maxHp<.73?2:1;
 if(phase>s.phase){
  s.phase=phase;g.toast(h.name.toUpperCase()+'  /  PHASE '+phase);
  g.fx('ring',h.x,h.y+1,h.z,k===3?0x66deff:0xff8a35,2.6);
  s.salvoAt=Math.max(s.salvoAt,n+2);
 }
 if(!h.coreLocked&&!s.exposed){s.exposed=true;g.toast('CORE EXPOSED  /  FIRE AT WILL')}
 let b=heavyShot(g,h,[2.35,3.8,4.1,2.75][k]-.21*phase);
 if(!b||h.stun){h.input.throttle=0;h.input.brake=true;return}
 let y=dir(b,h),side=sin(n*.21)>0?1:-1,r=[48,31,100,67][k];
 let goal=off(b,y+side*[.59,.88,.39,.85][k],r);
 if(hypot(goal.x,goal.z)>370)goal={x:b.x*.72,z:b.z*.72};
 if(s.charge>n)goal=s.rush;
 steer(g,h,goal,.67+.1*phase);
 if(n>s.salvoAt)strike(g,h,b);
 if(k===3&&n>=s.waveAt){
  g.drone(h,true);if(phase>=2&&guns)g.drone(h,true);
  s.waveAt=n+16-phase;
 }
}
function finale(g){
 let s=g.state,h=s.heavy,n=g.time;
 if(!s.finale){s.finale=n;s.bang=n;s.count=0;g.toast('REACTOR BREACH')}
 if(n>s.bang&&s.count<10){
  let k=s.count++,p=off(h,k*2.4,rnd(2,h.r)),big=k===9;
  g.fx('explosion',p.x,h.y+rnd(1,6),p.z,null,big?5.5:rnd(1.05,2.15));
  if(big)g.fx('ring',h.x,h.y+1,h.z,0xffb536,5);
  s.bang=n+.17;
 }
 if(n-s.finale>2.5)g.finish(true,g.mode==='convoy'?'Convoy destroyed':'Titan slain',
  g.mode==='convoy'?'All escorts, towers and the reactor destroyed.':h.name+' fell in '+n.toFixed(1)+' seconds.');
}
function update(g,dt){
 if(g.ended)return;
 if(g.mode==='gp'){race(g);return}
 const p=g.player,s=g.state;
 if(s.heavy?.dead){finale(g);return}
 if(p.dead){
  if(g.time-(p.deathTime||0)>.97){
   let cause=p.killer&&p.killer!==p?'Destroyed by '+p.killer.name:'Your tank was destroyed.';
   g.finish(false,'Tank destroyed',cause);
  }
  return;
 }
 if(g.mode==='ffa'){
  let count=0;
  for(let t of g.tanks)if(t!==p&&live(t)){drive(g,t,false);count++}
  if(!count)g.finish(true,'Last tank standing','All five rival commanders are down.');
 }else if(g.mode==='convoy')convoy(g);
 else titan(g);
}
function hud(g){
 const p=g.player,s=g.state,h=s.heavy;
 if(g.mode==='ffa'){
  const alive=g.tanks.filter(live);
  const near=alive.filter(t=>t!==p&&!t.hidden).sort((a,b)=>dist(p,a)-dist(p,b))[0];
  return {label:'FREE FOR ALL',value:alive.length+' ALIVE',detail:g.kills+' KILLS',target:near};
 }
 if(g.mode==='gp'){
  let r=p.race,goal=g.world.route[r.next],lap=r.passed>=11?2:1;
  return {label:'LAP '+lap+' / 2',value:r.place+' / 10',target:goal,
   detail:p.dead?'REDEPLOYING':('GATE '+pad(r.next+1)+' / 10  ·  '+Math.round(dist(p,goal))+' M')};
 }
 let arms=remaining(h),esc=s.escorts.filter(live);
 let weak=h.parts.slice(0,2).filter(live);
 const near=a=>a.sort((u,v)=>dist(p,u)-dist(p,v))[0];
 let target=near(esc)||near(weak)||h.parts[2];
 if(g.mode==='convoy')return {label:'IRON CONVOY',value:Math.max(0,Math.ceil(s.endZ-h.z))+' M',
  detail:h.coreLocked?esc.length+' ESCORTS  ·  '+arms+' TOWERS':'DESTROY REACTOR',boss:h,target};
 return {label:h.name.toUpperCase(),value:'PHASE '+s.phase,
  detail:arms?arms+' WEAPON'+(arms===1?'':'S')+' ONLINE':'DESTROY CORE',target,boss:h};
}
return {start,update,hud};
})();
