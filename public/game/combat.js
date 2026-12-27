Object.assign(Round.prototype,{
 enemy(t,range=500,angle=false){
  let best=range,target=null;
  for(let o of this.tanks){
   if(o.dead||o.hidden||o.team===t.team)continue;
   let d=dist(t,o),off=abs(delta(t.turretYaw,Math.atan2(o.x-t.x,o.z-t.z)));
   if(d<=range&&(!angle||off<1.1)&&d*(1+off*.16)<best){best=d*(1+off*.16);target=o}
  }
  return target
 },
 breakObject(o,damage,attacker){
  if(o.dead||!isFinite(o.hp))return;o.hp-=damage;if(o.hp>0)return;
  o.dead=true;let h=this.world.height(o.x,o.z);
  if(o.kind==='building'&&o.mesh){
   let start=o.mesh.position.y;
   for(let i=0;i<25;i++)this.later(i*.035,()=>{o.mesh.position.y=start-o.h*(i/24)**2;o.mesh.rotation.z=i*.018;if(i===24)o.mesh.visible=false})
  }else if(o.mesh)o.mesh.visible=false;
  this.effects.chunks(o.x,h+1,o.z,24,Math.min(2.5,o.r*.32+1),o.kind==='wood'?0x92502c:0x51463d);
  for(let i=0;i<9;i++)this.fx('dust',o.x+rand(-o.r,o.r),h+1,o.z+rand(-o.r,o.r),null,2.2);
  if(o.kind==='barrel'){this.fx('explosion',o.x,h+1,o.z,null,1.7);this.splash(o.x,h+1,o.z,12,85,attacker,null,true)}
  else this.sound('impact',o.x,o.z)
 },
 splash(x,y,z,r,damage,attacker,skip,friendly=false){
  for(let t of this.tanks){
   if(t.dead||t===skip||(!friendly&&t.team===attacker?.team))continue;
   let d=Math.max(0,hyp(t.x-x,t.z-z,(t.y-y)*.55)-t.r);
   if(d<r)this.hurt(t,damage*(1-d/r*.83),attacker)
  }
  for(let o of this.world.obstacles)if(!o.dead&&isFinite(o.hp)&&hyp(o.x-x,o.z-z)<r+o.r)this.breakObject(o,damage,attacker)
 },
 hurt(t,amount,attacker,part=null,tag=''){
  if(!t||t.dead||amount<=0||this.ended)return;
  if(t===this.decoy){t.hp-=amount;if(t.hp<=0)t.dead=true;return}
  if(t.shield>0){this.fx('spark',t.x,t.y+2,t.z,0x74f7ff,.5);return}
  let p=this.player;
  if(t===p&&attacker!==p)amount*=this.mode==='ffa'?.70:this.mode==='gp'?.54:.49;
  if(t.type>=5){
   let weapons=t.parts.slice(0,2).filter(o=>o.hp>0);
   if(!part&&weapons.length)part=weapons.sort((a,b)=>dist(a,attacker||p)-dist(b,attacker||p))[0];
   if(!part&&t.type===5&&!t.coreLocked){if(attacker===p)this.toast('AIM AT THE EXPOSED REACTOR');return}
   if(!part)part=t.parts[2];
   if(part===t.parts[2]&&t.coreLocked){
    if(t.type===5){if(attacker===p)this.toast('REACTOR LOCKED  /  CLEAR ESCORTS & TOWERS');return}
    amount=Math.min(amount*.53,Math.max(0,t.hp-t.maxHp*.32))
   }else if(part!==t.parts[2]&&part.hp>0){
    let systemDamage=Math.min(amount,part.hp);part.hp-=amount;
    if(attacker===p&&t.type===5){this.damage+=systemDamage;progress('damage',systemDamage)}
    if(part.hp<=0){part.hp=0;part.mesh.visible=false;this.fx('explosion',part.x,part.y,part.z,null,2);this.toast('WEAPON SYSTEM DESTROYED')}
    tag='WEAK POINT';amount=t.type===5?0:Math.min(systemDamage*.73,Math.max(0,t.hp-t.maxHp*.32))
   }else if(!t.coreLocked){amount*=1.41;tag='CORE'}
  }
  let prev=t.hp,loss=Math.min(prev,amount);
  t.hp=Math.max(0,t.hp-amount);if(t.parts.length)t.parts[2].hp=t.hp;
  if(attacker===p&&t!==p){
   this.hit=.19;this.damage+=loss;progress('damage',loss);progress('hits',1);
   this.floaters.push({x:part?.x??t.x,y:(part?.y??t.y+3)+1,z:part?.z??t.z,life:.86,text:(tag?tag+'  ':'')+(loss>0?Math.ceil(loss):'HIT')})
  }
  if(t===p){
   this.danger=.55;this.shake=Math.min(.74,this.shake+amount/85);
   if(attacker)this.indicators.push({angle:Math.atan2(attacker.x-t.x,attacker.z-t.z),life:1.2});
   if(t.hp<=t.maxHp*.25&&prev>t.maxHp*.25){this.toast('CRITICAL ARMOR');AudioFX.play('alarm')}
  }
  t.flash=.12;
  if(Math.floor(prev/t.maxHp*4)>Math.floor(t.hp/t.maxHp*4))this.effects.chunks(t.x,t.y+2,t.z,6,.85);
  if(t.hp<=0){
   t.dead=true;t.speed=t.vx=t.vz=0;t.deathTime=this.time;t.killer=attacker;t.hidden=t.shield=0;
   this.fx('explosion',t.x,t.y+1.5,t.z,null,t.type>=5?3.8:1.75);
   this.later(.46,()=>this.fx('explosion',t.x+1,t.y+2,t.z-1,null,1.1));this.sync(t,.02);
   if(attacker===p&&t!==p){this.kills++;progress('kills',1);this.toast(t.name+'  /  ELIMINATED')}
   if(this.mode==='gp')t.model.visible=false
  }
 },
 fire(t,special=false,target=null){
  if(t.dead||t.stun||this.ended)return false;
  let s=t.stats,u=t.model.userData,kind=t.type,p=t===this.player,heavy=kind>=5;
  if(special){
   if(t.special>0)return false;
   t.special=s.cool;
   target=target||(p?this.lock:null)||this.enemy(t,420);
   if(kind===2){
    let h=target||(p?this.aimAt:null)||{x:t.x+sin(t.turretYaw)*60,z:t.z+cos(t.turretYaw)*60};
    let x=h.x+(h.vx||0)*1.3,z=h.z+(h.vz||0)*1.3;
    for(let i=0;i<7;i++)this.warn(x+(i?13*cos(i*1.05):0),z+(i?13*sin(i*1.05):0),10,1.15+i*.19,68,t,'artillery')
   }else if(kind===3){t.ram=2.7;t.shield=1.38;this.sound('boost',t.x,t.z);this.fx('ring',t.x,t.y+.2,t.z,0xff9e2f,1.5)}
   else if(kind===4)this.pulse(t,76,61,4);
   else{
    let n=kind===1?9:heavy?4:3;
    for(let j=0;j<n;j++)this.later(j*.105,()=>{
     if(t.dead||t.stun)return;
     let wp=u.tail?u.tail.localToWorld(vec((j%5-2)*.69,9.35,7.73)):vec(t.x,t.y+(heavy?6:3.5),t.z),yaw=t.turretYaw+rand(-.27,.27),v=67;
     this.fx('fire',wp.x,wp.y,wp.z,0xffa143,1.5);
     this.shots.push({x:wp.x,y:wp.y,z:wp.z,vx:sin(yaw)*v,vy:12+Math.random()*7,vz:cos(yaw)*v,owner:t,target,rocket:true,damage:kind===1?14:heavy?25:34,splash:5.6,life:6,age:0,range:430,dead:false});this.sound('missile',t.x,t.z)
    })
   }
   if(p)this.toast(s.alt+'  /  ACTIVE');return true
  }
  if(t.reload>0||t.magTime>0||!t.ammo)return false;
  if(p&&abs(delta(t.turretYaw,t.aimYaw))>.045&&!ctrl.rear){this.pendingShot=.38;return false}
  if(p)this.pendingShot=0;
  let muzzle=u.muzzle;
  if(heavy){let active=t.parts.slice(0,2).filter(q=>q.hp>0);if(!active.length)return false;muzzle=active[t.ammo%active.length].mesh.userData.muzzle||active[0].mesh}
  let pos=muzzle?muzzle.getWorldPosition(vec()):vec(t.x,t.y+2.4,t.z),yaw=t.turretYaw,angle=t.pitch;
  if(p&&!ctrl.rear&&abs(delta(yaw,t.aimYaw))<.035&&this.aimAt){
   let d=dist(this.aimAt,pos),t0=d/s.velocity;
   if(d>1){yaw=Math.atan2(this.aimAt.x-pos.x,this.aimAt.z-pos.z);angle=clamp(Math.atan2(this.aimAt.y-pos.y+(kind===4?0:4.905*t0*t0),d),-.34,.55)}
  }
  t.reload=s.delay;t.ammo--;t.recoil=kind===1?.4:1;
  if(t.ammo===0){
   t.magTime=t.reload=Math.max(1.95,s.delay*1.25);t.magLength=t.magTime;
   if(p)this.later(t.reload-.49,()=>AudioFX.play('reload'))
  }
  let rapid=kind===1,rail=kind===4,scatter=kind===3;
  for(let i=0;i<(scatter?9:1);i++){
   let err=scatter?.075:rapid?.012:0,a=yaw+rand(-err,err),pitch=angle+rand(-err,err)*.59,v=s.velocity;
   this.shots.push({x:pos.x,y:pos.y,z:pos.z,vx:sin(a)*cos(pitch)*v,vz:cos(a)*cos(pitch)*v,vy:sin(pitch)*v,owner:t,damage:s.damage,rapid,rail,scatter,splash:kind===2?8:heavy?6:kind===0?3.3:0,life:s.range/v,age:0,dead:false})
  }
  let k=rapid?.45:kind===2?1.8:1,c=rail?0x55dfff:0xffb036;
  this.effects.flash(pos.x,pos.y,pos.z,380*k);this.effects.cloudAt(pos.x,pos.y,pos.z,0,0,0,4.5*k,.14,c,3,true,0,-.55);
  this.fx('spark',pos.x,pos.y,pos.z,c,k*.58);
  this.fx('smoke',pos.x,pos.y,pos.z,0xb3997b,k*.65);
  this.sound(rail?'rail':rapid?'rapid':kind===2?'siege':'cannon',t.x,t.z);if(p)this.kick(t.x,t.z,.28*k);
  return true
 },
 shotStep(dt){
  for(let s of this.shots){
   if(s.dead)continue;
   s.life-=dt;s.age+=dt;if(s.life<0){s.dead=true;continue}
   let a=s.owner;
   if(s.rocket){
    let o=s.target;
    if(o&&!o.dead&&!o.hidden){
     let d=vec(o.x-s.x,(o.y+(o.type>=5?4:1.45))-s.y,o.z-s.z).normalize().multiplyScalar(83),k=1-Math.exp(-dt*6.3);
     s.vx=mix(s.vx,d.x,k);s.vz=mix(s.vz,d.z,k);s.vy=mix(s.vy,d.y,k)
    }else s.vy-=dt*14;
    this.effects.cloudAt(s.x,s.y,s.z,0,.6,0,.63,.52,0xffbf73,.52);this.fx('fire',s.x,s.y,s.z,null,.42)
   }else if(!s.rail)s.vy-=dt*9.81;
   let from=vec(s.x,s.y,s.z),n=Math.ceil(hyp(s.vx,s.vz,s.vy)*dt/1.26)||1;
   for(let j=0;j<n&&!s.dead;j++){
    s.x+=s.vx*dt/n;s.y+=s.vy*dt/n;s.z+=s.vz*dt/n;
    if(abs(s.x)>600||abs(s.z)>600){s.dead=true;break}
    let y=this.world.height(s.x,s.z),hit=null,part=null,ob=null,ground=s.y<y;
    if(!ground)for(let t of (this.decoy?[...this.tanks,this.decoy]:this.tanks)){
     if(t===a||t.dead&&this.mode==='gp'||abs(t.x-s.x)>t.r*1.85+1||abs(t.z-s.z)>t.r*1.85+1)continue;
     let dx=s.x-t.x,dz=s.z-t.z,lat=dx*cos(t.yaw)-dz*sin(t.yaw),long=dx*sin(t.yaw)+dz*cos(t.yaw),up=s.y-t.y;
     if(t.type>=5){
      part=t.parts.find((b,i)=>b.hp>0&&!(i===2&&t.coreLocked&&t.parts.some((q,j)=>j<2&&q.hp>0))&&hyp(b.x-s.x,b.y-s.y,b.z-s.z)<b.r+.46);
      if(!part&&(abs(lat)>t.r*.78||abs(long)>t.r*1.22||up>4.5||up<-.25))continue
     }else if(abs(lat)>2.1||abs(long)>3.28||up>(abs(long)>2.1?2.05:3.38)||up<-.28)continue;
     hit=t;break
    }
    if(!hit&&!ground)for(let o of this.world.obstacles){
     if(!o.dead&&abs(s.x-o.x)<o.r&&abs(s.z-o.z)<o.r&&s.y<y+o.h&&dist(s,o)<o.r){ob=o;break}
    }
    if(!hit&&!ob&&!ground)continue;
    let k=s.rapid||s.scatter?.33:s.rocket?.95:s.rail?.81:s.splash>5?1.12:.65;
    if(hit&&!hit.dead&&a.team!==hit.team){
     let t=hit,facing=-(s.vx*sin(t.yaw)+s.vz*cos(t.yaw))/Math.max(1,hyp(s.vx,s.vz)),front=facing>.63,rear=facing<-.58,low=s.y-t.y<1.03;
     let side=abs((s.x-t.x)*cos(t.yaw)-(s.z-t.z)*sin(t.yaw))>1.75;
     let incidence=side?Math.sqrt(Math.max(0,1-facing*facing)):abs(facing);
     if(!s.rocket&&!s.rail&&!s.bounced&&t.type<5&&incidence<.37&&!low&&Math.random()<.76){
      s.bounced=true;s.damage*=.53;let nx=sin(t.yaw+(side?PI/2:0)),nz=cos(t.yaw+(side?PI/2:0)),dot=s.vx*nx+s.vz*nz;
      s.vx-=2*dot*nx;s.vz-=2*dot*nz;s.vy=Math.max(6,abs(s.vy));s.x+=s.vx*.033;s.z+=s.vz*.033;s.y+=.8;
      this.fx('spark',s.x,s.y,s.z);this.sound('ricochet',s.x,s.z);if(a.isPlayer)this.toast('RICOCHET');break
     }
     const armor=[96,66,132,99,78][t.type]||145,plate=armor*(low?.47:rear?.38:front?1:.63),thickness=plate/Math.max(.4,incidence);
     const pierce=(s.rocket?105:s.rail?212:s.rapid?54:s.scatter?64:a.type===2?148:92)*clamp(1-s.age*.068,.72,1);
     let mult=t.type>=5?1:low?1.14:rear?1.42:front?(s.rail?.87:s.rocket?.75:.64):1;
     if(t.type<5)mult*=clamp(.54+.46*pierce/thickness,.58,1.08);
     if(t.type<5&&low&&Math.random()<.56)t.track=3.2;
     if(t.type<5&&rear&&Math.random()<.52)t.engine=4.3;
     this.hurt(t,s.damage*mult,a,part,t.type>=5?'':low?'TRACK':rear?'ENGINE':pierce>thickness*1.28?'PENETRATION':'')
    }
    if(ob)this.breakObject(ob,s.damage,a);
    if(s.splash){this.splash(s.x,s.y,s.z,s.splash,s.damage*.48,a,hit);this.fx('explosion',s.x,s.y,s.z,null,k)}
    else if(ground)this.fx('dust',s.x,s.y,s.z,null,k*2.1);
    if(hit||ob){this.fx('spark',s.x,s.y,s.z,s.rail?0x65faff:0xffbb52,k);this.sound('impact',s.x,s.z)}
    s.dead=true
   }
   if(s.rail)this.effects.beam(from,vec(s.x,s.y,s.z),.095,0x6aeeff,.18);
   if(!s.whistled&&a!==this.player&&dist(this.player,s)<35&&!s.rapid){s.whistled=true;this.sound('whistle',s.x,s.z)}
   if(!s.dead&&!s.rapid&&!s.scatter)this.effects.cloudAt(s.x,s.y,s.z,0,0,0,s.rocket?1.35:.8,.14,a===this.player?0xffdc81:0xff5422,2,true)
  }
  this.shots=this.shots.filter(s=>!s.dead)
 },

 pulse(t,r,damage,duration){
  this.effects.ring(t.x,t.y+.6,t.z,r,0x4fdfff,.87);this.sound('emp',t.x,t.z);
  for(let a of this.tanks)if(!a.dead&&a.team!==t.team&&dist(t,a)<r){
   this.effects.beam(vec(t.x,t.y+2,t.z),vec(a.x,a.y+2,a.z),.16,0x76eaff,.55);
   a.stun=duration*(a.type>=5?.36:1);this.hurt(a,damage,t);this.fx('emp',a.x,a.y+1,a.z,0x69eafa,.85)
  }
  for(let s of this.shots)if(s.owner.team!==t.team&&dist(s,t)<r)s.dead=true
 },
 warn(x,z,r,delay,damage,owner,kind='artillery'){
  let y=this.world.height(x,z)+.35,good=owner===this.player,c=good?0xffc148:kind==='emp'||kind==='energy'?0x65deff:0xff4528;
  let root=new T.Group();root.position.set(x,y,z);this.effects.root.add(root);
  let outline=mesh(new T.RingGeometry(r*.93,r,52).rotateX(-PI/2),basic(c,.87,{side:T.DoubleSide,depthTest:false}),root);
  let fill=mesh(new T.CircleGeometry(r,52).rotateX(-PI/2),basic(c,.24,{side:T.DoubleSide,depthTest:false}),root);fill.renderOrder=1;
  this.fields.push({kind:'danger',time:delay,duration:delay,root,x,z,y,outline,fill,r,owner,damage,style:kind,c});
  if(!good&&dist(this.player,{x,z})<r+18&&(!this.lastAlert||this.time-this.lastAlert>1.4)){AudioFX.play('alarm');this.lastAlert=this.time}
 },
 drone(owner,enemy=false){
  let root=new T.Group();this.effects.root.add(root);
  let hue=enemy?0xff4a35:0x63edff,body=new T.MeshStandardMaterial({color:0x473c33,roughness:.5,metalness:.65});
  mesh(new T.BoxGeometry(1.8,.52,1.26),body,root);
  mesh(new T.BoxGeometry(2.1,.14,1.34),basic(hue),root);
  let rot=[];
  for(let j of [-1,1]){let ring=mesh(new T.TorusGeometry(.72,.104,5,16),body,root);ring.rotation.x=PI/2;ring.position.x=j*1.44;
   let blade=mesh(new T.BoxGeometry(1.35,.07,.16),basic(hue),root);blade.position.x=j*1.44;rot.push(blade)}
  this.fields.push({kind:'drone',root,owner,enemy,rot,hue,time:enemy?10:14,next:.7,offset:rand(0,TAU)})
 },
 useGadget(){
  let t=this.player,k=this.gadget;if(t.dead||t.gadget>0||t.stun||this.ended)return;
  let f=sin(t.yaw),c=cos(t.yaw),s=t.stats,tar=this.lock||this.enemy(t,120);
  if(k===1&&(!tar||dist(t,tar)>120)){this.toast('HARPOON  /  NO TARGET WITHIN 120 M');return}
  if(k===4&&t.hp>=t.maxHp&&!t.track&&!t.engine){this.toast('ARMOR AT FULL STRENGTH');return}
  this.toast(gadgets[k][0]+'  /  DEPLOYED');t.gadget=gadgets[k][1];progress('gadgets',1);AudioFX.play('ready');
  let group=()=>{let m=new T.Group();this.effects.root.add(m);return m};
  switch(k){
   case 0:
    for(let n of [-1,0,1]){
     let root=group(),x=t.x-f*5+c*n*4,z=t.z-c*5-f*n*4,y=this.world.height(x,z);
     root.position.set(x,y+.15,z);mesh(new T.CylinderGeometry(.62,.83,.34,10),new T.MeshStandardMaterial({color:0x453c31}),root);
     let led=mesh(new T.CylinderGeometry(.42,.42,.12,8),basic(0xff4633),root);led.position.y=.21;
     this.fields.push({kind:'mine',time:55,x,z,y,root,led,owner:t})
    }break;
   case 1:
    this.fields.push({kind:'hook',time:2.1,target:tar,owner:t,next:0});tar.track=4;this.hurt(tar,19,t);this.sound('rail',t.x,t.z);break;
   case 2:this.drone(t);break;
   case 3:{
    let root=group(),x=tar?.x??t.x+sin(t.turretYaw)*38,z=tar?.z??t.z+cos(t.turretYaw)*38,y=this.world.height(x,z)+2;
    root.position.set(x,y,z);mesh(new T.SphereGeometry(1.58,18,14),basic(0x170d2b),root);
    for(let i=1;i<=6;i++){let ring=mesh(new T.TorusGeometry(i*1.46,.09,5,54,5.3),basic(0xb288ff,.72),root);ring.rotation.set(1.26+i*.09,i*.18,i*1.12)}
    this.fields.push({kind:'vortex',time:6,x,y,z,root,owner:t,next:.25});this.sound('emp',x,z);break
   }
   case 4:t.hp=Math.min(t.maxHp,t.hp+.35*t.maxHp);t.engine=t.track=0;this.fx('ring',t.x,t.y+.3,t.z,0x54ff84,1.6);
    for(let j=0;j<44;j++)this.effects.cloudAt(t.x+rand(-2,2),t.y+.4,t.z+rand(-3,3),0,rand(1.5,4),0,.36,rand(.8,2),0x52ff88,2,true);break;
   case 5:t.shield=5;this.sound('emp',t.x,t.z);break;
   case 6:this.pulse(t,55,12,3.8);break;
   case 7:t.hidden=8;for(let i=0;i<72;i++)this.later(i*.062,()=>this.effects.cloudAt(t.x-f*3+rand(-3,3),t.y+1,t.z-c*3+rand(-3,3),rand(-2,2),.86,rand(-2,2),6,5,0x706860,.87,false,0,1.3));break;
   case 8:{
    let root=t.model.clone(true);
    root.traverse(m=>{if(m.material)m.material=basic(0x6ddaff,.47,{wireframe:true})});
    this.effects.root.add(root);let o={x:t.x+6*c,y:t.y,z:t.z-6*f,vx:f*9,vz:c*9,yaw:t.yaw,team:t.team,type:t.type,r:t.r,hp:76,maxHp:76,dead:false,hidden:0,speed:9,model:root,name:'Echo',parts:[]};
    this.decoy=o;this.fields.push({kind:'decoy',time:12,root,o,owner:t});break
   }
  }
 },
 fieldStep(dt){
  for(let t of this.tanks){
   if(t.shield>0){
    if(!t.bubble){t.bubble=mesh(new T.IcosahedronGeometry(t.r*1.84,2),basic(0x66e9ff,.19,{wireframe:true}),this.effects.root)}
    t.bubble.visible=true;t.bubble.position.set(t.x,t.y+1.5,t.z);t.bubble.rotation.y+=dt;
   }else if(t.bubble)t.bubble.visible=false;
   if(t.stun>0&&Math.random()<dt*7)this.fx('spark',t.x,t.y+3,t.z,0x4fcfff,.38);
   if(t.turbo&&!t.dead)for(let p of t.model.userData.exhausts||[]){let q=p.getWorldPosition(vec());this.effects.cloudAt(q.x,q.y,q.z,-sin(t.yaw)*5,.4,-cos(t.yaw)*5,1.24,.25,0x65c6ff,1.65,true)}
  }
  for(let i=this.fields.length-1;i>=0;i--){
   let a=this.fields[i],t=a.owner,m=a.root;a.time-=dt;let x=a.x,z=a.z,y=a.y;
   if(a.kind==='danger'){
    a.fill.scale.setScalar(clamp(1-a.time/a.duration,0,1));a.outline.material.opacity=.64+.33*sin(24*this.time);
    if(a.time<.44&&!a.launched){a.launched=true;this.sound('whistle',x,z)}
    if(a.time<=0){
     this.effects.beam(vec(x,y+82,z),vec(x,y,z),a.style==='energy'?.92:.24,a.c,.38);
     this.fx('explosion',x,y,z,null,Math.min(2.5,a.r*.18));this.splash(x,y,z,a.r,a.damage,t);
     if(a.style==='emp')for(let o of this.tanks)if(o.team!==t.team&&dist(a,o)<a.r)o.stun=1.7
    }
   }else if(a.kind==='mine'){
    a.led.material.color.set(sin(this.time*12)>0?0xffcc52:0xef3219);
    for(let o of this.tanks)if(!o.dead&&o.team!==t.team&&dist(o,a)<o.r+1.65){
     this.fx('explosion',x,y,z,null,1.15);this.splash(x,y,z,8,95,t);o.track=4;a.time=0;break
    }
   }else if(a.kind==='drone'){
    let b=this.time*1.15+a.offset;
    m.position.set(t.x+cos(b)*7,t.y+8+sin(b*3),t.z+sin(b)*7);m.rotation.y=b;a.rot.forEach(r=>r.rotation.y+=dt*38);
    let o=a.enemy?this.player:this.enemy(t,175);
    if(t.dead)a.time=0;
    if(o&&!o.dead&&dist(m.position,o)<180&&!o.hidden&&(a.next-=dt)<0){
     this.effects.beam(m.position,vec(o.x,o.y+2,o.z),.085,a.hue,.16);this.sound('rapid',m.position.x,m.position.z);this.hurt(o,a.enemy?7:9,t);this.fx('spark',o.x,o.y+2,o.z,a.hue,.3);a.next=a.enemy?1.22:.64
    }
   }else if(a.kind==='vortex'){
    m.rotation.y+=dt*3.5;m.rotation.z=sin(this.time)*.17;a.next-=dt;
    for(let o of this.tanks)if(!o.dead&&o.team!==t.team&&dist(a,o)<34){
     let d=Math.max(1,dist(a,o)),v=(o.type>=5?7:55)*dt/d;o.vx+=(x-o.x)*v;o.vz+=(z-o.z)*v;
     if(a.next<0)this.hurt(o,d<10?9:4,t)
    }
    if(a.next<0)a.next=.4
   }else if(a.kind==='hook'){
    let o=a.target;if(o.dead)a.time=0;
    let speed=(o.type>=5?11:58)*dt/Math.max(1,dist(t,o));o.vx+=(t.x-o.x)*speed;o.vz+=(t.z-o.z)*speed;
    if((a.next-=dt)<=0){a.next=.075;this.effects.beam(vec(t.x,t.y+2,t.z),vec(o.x,o.y+1,o.z),.091,0xffc159,.125)}
   }else if(a.kind==='decoy'){
    let o=a.o;o.x+=o.vx*dt;o.z+=o.vz*dt;o.y=this.world.height(o.x,o.z);m.position.set(o.x,o.y,o.z);if(o.dead)a.time=0;
    if(a.time<=0){this.fx('emp',o.x,o.y+1,o.z,0x75ecff);this.decoy=null;m.removeFromParent();m.traverse(b=>b.material?.dispose());a.root=null}
   }
   if(a.time<=0){if(a.root)disposeTree(a.root);this.fields.splice(i,1)}
  }
 }
});
