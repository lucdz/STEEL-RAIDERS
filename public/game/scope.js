/* STEEL RAIDERS — rangefinder, compass and rotating tactical map. */
window.Scope=(()=>{
'use strict';
const glass=document.getElementById('scope'),c=glass.getContext('2d');
const map=document.getElementById('map'),r=map.getContext('2d');
const {PI,cos,sin,hypot,abs,max,min,floor,round}=Math,D=PI/180,TW=2*PI;
const gold='#ffbd39',ivory='#fff5da',red='#ff583b',black='#161714';
const pos=new THREE.Vector3();
const clamp=(x,a,b)=>max(a,min(x,b));
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const wrap=v=>v-360*floor(v/360);
const bearing=(p,b,cam)=>Math.atan2(p.x-b.x,b.z-p.z)+cam;
let W,H,small,sheet,world,lastTick=-1;
function segment(ctx,x0,y0,x1,y1,col,width=1){
 ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();
}
function circle(ctx,x,y,rad,fill,stroke,width=1,a=0,b=TW){
 ctx.beginPath();ctx.arc(x,y,rad,a,b);
 if(fill){ctx.fillStyle=fill;ctx.fill()}
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
}
function poly(ctx,points,fill,stroke,width=1){
 ctx.beginPath();ctx.moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
 ctx.closePath();
 if(fill){ctx.fillStyle=fill;ctx.fill()}
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
}
function diamond(ctx,x,y,rad,fill,stroke,width=1){
 poly(ctx,[x,y-rad,x+rad,y,x,y+rad,x-rad,y],fill,stroke,width);
}
function shadow(ctx,on=true){
 ctx.shadowColor=on?'#110c08e8':'transparent';ctx.shadowBlur=on?3:0;ctx.shadowOffsetY=on?1:0;
}
function point(x,y,z,cam){
 pos.set(x,y,z).project(cam);
 if(pos.z<0||pos.z>=1||abs(pos.x)>1.04||abs(pos.y)>1.08)return null;
 return [(pos.x+1)*W/2,(1-pos.y)*H/2];
}
function compass(g){
 if(W<1060||H<500)return;
 const mid=W*.5,py=clamp(W*.021,19,36)+4,head=-g.camYaw/D,unit=2.17,width=177;
 const letters=['N','NE','E','SE','S','SW','W','NW'];
 c.save();c.translate(mid,py);c.textAlign='center';c.textBaseline='alphabetic';shadow(c);
 const fade=c.createLinearGradient(-width,0,width,0);
 fade.addColorStop(0,'#110e0a00');fade.addColorStop(.18,'#1a181638');fade.addColorStop(.5,'#1a18165a');fade.addColorStop(.82,'#1a181638');fade.addColorStop(1,'#110e0a00');
 c.fillStyle=fade;c.fillRect(-width,-4,width*2,31);
 for(let j=floor((head-82)/5)*5;j<=head+82;j+=5){
  let x=(j-head)*unit,b=wrap(j),card=b%45===0,major=b%15===0;
  c.globalAlpha=clamp((width-abs(x))*.025,0,1);
  segment(c,x,21,x,major?14:17,major?ivory:'#ffecd5ad',major?1.35:1);
  if(major){
   c.font=card?'800 15px Barlow,sans-serif':'600 10px Plex,monospace';
   c.fillStyle=card?ivory:'#fff4dfed';
   c.fillText(card?letters[b/45]:String(b).padStart(3,'0'),x,10);
  }
 }
 c.globalAlpha=1;
 poly(c,[-5,31,0,23,5,31],gold,'#492e0b',.85);
 segment(c,0,19,0,14,gold,2.25);
 c.restore();
}
// A small relief map is rasterized once per battlefield from the same elevation
// function used by the suspension. Contours and rubble stay registered as it rotates.
function topo(g){
 world=g.world;
 const n=480,span=1440,step=span/n;
 sheet=document.createElement('canvas');sheet.width=sheet.height=n;
 let x=sheet.getContext('2d'),im=x.createImageData(n,n),a=im.data,y0=new Float32Array(n);
 for(let j=0;j<n;j++){
  let prev=0;
  for(let i=0;i<n;i++){
   let h=world.height((n/2-i)*step,(n/2-j)*step);
   let k=4*(i+n*j),s=clamp((prev-h)*6+(y0[i]-h)*5,-7,7)+clamp(h*.77,-4,4);
   if(floor(h*.63)!==floor(prev*.63)||floor(h*.63)!==floor(y0[i]*.63))s+=9;
   if(i%25===15||j%25===15)s+=11;
   a[k]=34+s;a[k+1]=42+s;a[k+2]=39+s*.87;a[k+3]=234;
   prev=h;y0[i]=h;
  }
 }
 x.putImageData(im,0,0);
 x.translate(n/2,n/2);x.scale(-1/step,-1/step);
 circle(x,0,0,g.mode==='duel'?DuelSim.radius:422,null,'#e8c97a70',3);
 if(g.mode==='gp'&&world.road?.length){
  x.beginPath();for(let o of world.road)x.lineTo(o.x,o.z);x.closePath();
  x.strokeStyle='#bdaa7866';x.lineWidth=24;x.stroke();x.lineWidth=2.5;x.strokeStyle='#f7d188bb';x.stroke();
 }
 if(g.mode==='convoy')segment(x,0,-305,0,293,'#c9a86480',19);
 for(let o of world.obstacles){
  if(o.r<3||o.kind==='barrel')continue;
  let size=max(4,o.r*.92);
  if(o.kind==='rock'){
   x.beginPath();
   for(let k=0;k<8;k++){
    let a=k*PI/4,l=size*(1+.18*sin(o.x+k*29));
    x.lineTo(o.x+cos(a)*l,o.z+sin(a)*l);
   }
   x.closePath();x.fillStyle='#a6977160';x.fill();x.lineWidth=2;x.strokeStyle='#cfbb8b55';x.stroke();
  }else{
   x.fillStyle='#c2b5978a';x.fillRect(o.x-size,o.z-size,size*2,size*2);
  }
 }
}
function radar(g,m){
 let p=g.player,range=g.mode==='duel'?183:g.mode==='gp'?154:g.mode==='convoy'?164:g.mode==='titan'?235:395;
 if(world!==g.world){topo(g);lastTick=-1}
 // The radar is slower than the gun sight, as on a real crew display.
 let tick=floor(g.age*24);
 if(tick===lastTick)return;
 lastTick=tick;
 const radius=198,s=radius/range,yaw=g.camYaw;
 const plot=(o,limit=183)=>{
  let dx=o.x-p.x,dz=o.z-p.z,k=min(s,limit/max(.01,hypot(dx,dz)));
  return [(-dx*cos(yaw)+dz*sin(yaw))*k,(-dx*sin(yaw)-dz*cos(yaw))*k];
 };
 r.clearRect(0,0,440,440);r.save();r.translate(220,220);
 circle(r,0,0,208,'#121716e8','#1c1b17',6);
 circle(r,0,0,205,null,'#f3ddacc2',3);
 r.save();r.beginPath();r.arc(0,0,radius,0,TW);r.clip();
 r.rotate(yaw);
 r.drawImage(sheet,(-720+p.x)*s,(-720+p.z)*s,1440*s,1440*s);
 r.restore();
 const cone=r.createRadialGradient(0,0,0,0,0,radius);
 cone.addColorStop(0,'#ffd16d5a');cone.addColorStop(1,'#ffda8109');
 let half=Math.atan(Math.tan(g.camera.fov*D*.5)*g.camera.aspect);
 r.beginPath();r.moveTo(0,0);r.arc(0,0,radius,-PI/2-half,-PI/2+half);r.closePath();r.fillStyle=cone;r.fill();
 for(let sign of [-1,1])segment(r,0,0,sign*radius*sin(half),-radius*cos(half),'#f2ce736d',1.7);
 for(let i=1;i<=3;i++)circle(r,0,0,radius*i/3,null,i===3?'#f0d69b80':'#e0e5cd48',1.65);
 for(let j=0;j<72;j++){
  let a=j*PI/36+yaw,f=sin(a),z=-cos(a),k=j%9===0?16:j%3===0?10:5;
  segment(r,f*(radius-k),z*(radius-k),f*radius,z*radius,j%9===0?'#fff2daba':'#fff0c680',j%9===0?3:1.6);
 }
 let north=164;
 for(let t of g.tanks){
  if(t===p||t.dead||t.hidden)continue;
  let [x,z]=plot(t);
  if(hypot(x-sin(yaw)*north,z+cos(yaw)*north)<28)north-=27;
 }
 let nx=sin(yaw)*north,nz=-cos(yaw)*north;
 r.font='800 28px Barlow,sans-serif';r.textAlign='center';r.textBaseline='middle';r.fillStyle='#fff3d8';shadow(r);r.fillText('N',nx,nz+1);
 shadow(r,false);
 for(let o of g.fields){
  if(o.kind!=='mine'&&o.kind!=='danger'||dist(o,p)>range)continue;
  let [x,z]=plot(o);circle(r,x,z,o.kind==='mine'?4:7,o.kind==='mine'?gold:'#f4422d7a',o.kind==='mine'?black:red,2);
 }
 for(let t of g.tanks){
  if(t===p||t.dead||t.hidden)continue;
  let [x,z]=plot(t),size=t.type>=5?16:10.5;
  diamond(r,x,z,size+3,'#230b08dd',null);
  diamond(r,x,z,size,red,'#ffc4a5',1.8);
  if(t.type>=5)diamond(r,x,z,6,black,null);
  if(t===g.lock)circle(r,x,z,size+7,null,'#fff3dbbf',2.5);
 }
 if(g.mode==='gp'&&m.target){
  let [x,z]=plot(m.target,171);
  diamond(r,x,z,16,'#291e0e',gold,4);diamond(r,x,z,7,gold,null);
 }
 let aim=yaw-p.turretYaw;
 segment(r,0,0,38*sin(aim),-38*cos(aim),ivory,4);
 r.rotate(yaw-p.yaw);
 poly(r,[0,-25,17,17,0,10,-17,17],gold,'#091116',6);
 poly(r,[0,-25,17,17,0,10,-17,17],gold,'#ffefb0',2);
 r.restore();
}
function reticle(g){
 const p=g.player,x=ctrl.mx*W,y=ctrl.my*H;
 if(p.dead)return;
 c.save();c.translate(x,y);
 let k=small?.77:clamp(H/850,.9,1.23);
 c.scale(k,k);shadow(c);
 let tint=g.lock?'#ffbe48':ivory;
 const rad=12+p.recoil*3;
 for(let j=0;j<4;j++){
  c.rotate(PI/2);
  circle(c,0,0,rad,null,tint,1.45,.21,PI/2-.21);
  segment(c,rad+3,0,rad+11,0,ivory,1.65);
 }
 circle(c,0,0,2.05,g.lock?'#ff714b':gold,'#311c0c',.8);
 if(p.reload>.04||p.magTime>0){
  let f=p.magTime>0?p.magTime/(p.magLength||2):p.reload/p.stats.delay;
  circle(c,0,0,rad+6,null,gold,2,-PI/2,(1-clamp(f,0,1))*TW-PI/2);
 }
 if(g.hit>0){
  c.globalAlpha=clamp(g.hit*13,0,1);c.rotate(PI/4);
  for(let i=0;i<4;i++){segment(c,7,0,17,0,'#ff4627',2.7);c.rotate(PI/2)}
 }
 c.restore();
}
function tag(g,t,used){
 let active=g.lock===t,d=dist(t,g.player),scale=small?.9:1;
 if(d>460&&!active)return;
 let pt=point(t.x,t.y+3.9,t.z,g.camera);
 if(!pt)return;
 let [x,y]=pt;
 if(x<12||x>W-12||y<42||y>H*.91)return;
 let detailed=g.mode!=='gp'||active;
 if(small&&d>260&&!active)detailed=false;
 let nearAim=abs(x-ctrl.mx*W)<48&&abs(y-ctrl.my*H)<38;
 let step=nearAim?18:8,ay=y-step,center=clamp(x,54,W-54);
 if(detailed){
  let attempts=0;
  while(used.some(u=>abs(u[0]-center)<100&&abs(u[1]-ay)<34)&&attempts++<2)ay-=34;
  if(ay<65||attempts>2)detailed=false;
 }
 if(detailed)used.push([center,ay]);
 c.save();c.translate(x,y-step);c.scale(scale,scale);shadow(c);
 if(ay<y-step&&detailed)segment(c,0,-6,0,(ay-y+step)/scale+6,'#ff9371af',1);
 diamond(c,0,0,active?7:5.6,'#521c1399',active?gold:'#ff684e',1.9);
 if(active)diamond(c,0,0,2.5,gold,null);
 c.restore();
 if(!detailed)return;
 c.save();c.translate(center,ay);c.scale(scale,scale);shadow(c);
 let name=t.name.toUpperCase(),range=round(d)+' M';
 c.font='800 13px Barlow,sans-serif';
 let nameW=c.measureText(name).width;
 c.font='600 10px Plex,monospace';let rw=c.measureText(range).width;
 let left=-(nameW+rw+7)/2;
 c.textAlign='left';c.fillStyle='#ffebd7';
 c.lineJoin='round';c.lineWidth=2.3;c.strokeStyle='#2a100c9e';
 c.strokeText(range,left+nameW+7,-17);c.fillText(range,left+nameW+7,-17);
 c.font='800 13px Barlow,sans-serif';c.fillStyle=active?gold:'#fff3e1';
 c.strokeText(name,left,-17);c.fillText(name,left,-17);
 c.fillStyle='#1e1916e6';c.fillRect(-26,-13,52,4);
 c.fillStyle=t.shield?'#7aedff':red;c.fillRect(-25,-12.2,50*clamp(t.hp/t.maxHp,0,1),2.4);
 c.restore();
}
function hardpoints(g,t){
 const used=[];
 t.parts.forEach((o,i)=>{
  if(o.hp<=0)return;
  let pt=point(o.x,o.y,o.z,g.camera);if(!pt)return;
  let [x,y]=pt,locked=i===2&&t.coreLocked,active=g.lock===t&&g.aimPart===o;
  let label=i===2?(locked?'LOCKED':'CORE'):t.type===5?'TOWER '+(i+1):'GUN '+(i+1);
  let tone=locked?'#d9c9ac':i===2?gold:active?ivory:red;
  c.save();c.translate(x,y);shadow(c);
  let size=active?12:clamp(1150/dist(t,g.player),5.5,9);
  for(let k=0;k<4;k++){
   segment(c,size*.26,-size,size,-size,tone,1.75);
   segment(c,size,-size,size,-size*.26,tone,1.75);c.rotate(PI/2);
  }
  let line=i===2?26:-24;
  if(i!==2){
   let other=t.parts[1-i],op=point(other.x,other.y,other.z,g.camera);
   if(op&&other.hp>0&&abs(op[0]-x)<60){
    let sign=x>op[0]?1:-1,shift=sign*(33-abs(op[0]-x)*.5);
    segment(c,sign*size,-size,shift,-17,tone,1);c.translate(shift,0);x+=shift;
   }
  }
  if(!used.some(p=>abs(p[0]-x)<52&&abs(p[1]-(y+line))<24)||active){
   used.push([x,y+line]);c.textAlign='center';c.font='800 12px Barlow,sans-serif';
   c.fillStyle=locked?'#ddd6c6':ivory;c.fillText(label,0,line);
   if(!locked){c.fillStyle=black;c.fillRect(-18,line+3,36,3);c.fillStyle=tone;c.fillRect(-18,line+3,36*clamp(o.hp/o.maxHp,0,1),2.6)}
  }
  c.restore();
 });
}
function guide(g,m){
 let b=m.target;
 if(!b||g.mode==='ffa')return;
 let angle=bearing(g.player,b,g.camYaw),front=cos(angle)>0;
 let pt=point(b.x,g.world.height(b.x,b.z)+8.5,b.z,g.camera);
 let x=sin(angle)>0?W-45:45,y=H*.42;
 if(pt&&front&&pt[0]>40&&pt[0]<W-40){
  if(g.mode!=='gp')return;
  x=pt[0];y=clamp(pt[1]+(dist(g.player,b)<73?38:-29),small?84:95,H*.65);
  c.save();c.translate(x,y);shadow(c);
  poly(c,[-11,-8,0,-3,11,-8,11,-2,0,5,-11,-2],gold,'#35270f',1.25);
  c.textAlign='center';c.font='700 13px Barlow,sans-serif';c.fillStyle=ivory;
  c.fillText(round(dist(g.player,b))+' M',0,-12);
  c.restore();return;
 }
 c.save();c.translate(x,y);shadow(c);
 c.font='700 13px Barlow,sans-serif';c.fillStyle=ivory;c.textAlign='center';
 c.fillText(round(dist(g.player,b))+' M',0,25);
 c.rotate(angle);
 poly(c,[0,-13,10,9,0,4,-10,9],gold,'#30250f',1.25);
 c.restore();
}
function combat(g){
 const used=[];
 for(let t of g.tanks){
  if(t===g.player||t.dead||t.hidden)continue;
  if(t.type>=5)hardpoints(g,t);else tag(g,t,used);
 }
 for(let e of g.indicators){
  let a=g.camYaw-e.angle,k=clamp(e.life*2,0,1),r0=min(W,H)*.173;
  c.save();c.translate(.5*W,.5*H);c.rotate(a);c.globalAlpha=k;
  circle(c,0,0,r0,null,'#ff452c',3.7,-PI/2-.14,-PI/2+.14);
  poly(c,[-7,-r0-5,0,-r0-13,7,-r0-5],'#ff593f',null);c.restore();
 }
 for(let o of g.floaters){
  let pt=point(o.x,o.y,o.z,g.camera);if(!pt)continue;
  c.save();c.translate(pt[0],pt[1]-42-(.86-o.life)*42);c.globalAlpha=clamp(o.life*3.3,0,1);
  c.textAlign='center';c.font=small?'800 14px Barlow,sans-serif':'800 17px Barlow,sans-serif';
  c.fillStyle=gold;c.strokeStyle='#271005e0';c.lineWidth=2.5;shadow(c);c.strokeText(o.text,0,0);c.fillText(o.text,0,0);c.restore();
 }
}
function draw(g,m){
 W=innerWidth;H=innerHeight;small=W<800||H<480;
 let px=min(1.5,devicePixelRatio||1),w=round(W*px),h=round(H*px);
 if(glass.width!==w||glass.height!==h){glass.width=w;glass.height=h}
 c.setTransform(w/W,0,0,h/H,0,0);c.clearRect(0,0,W,H);
 radar(g,m);compass(g);combat(g);guide(g,m);reticle(g);
}
return {draw};
})();
