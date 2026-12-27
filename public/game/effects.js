const T=THREE,PI=Math.PI,TAU=2*PI,sin=Math.sin,cos=Math.cos,abs=Math.abs,hyp=Math.hypot,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,k)=>a+(b-a)*k,rand=(a,b)=>mix(a,b,Math.random()),delta=(x,y)=>Math.atan2(sin(y-x),cos(y-x)),dist=(a,b)=>hyp(a.x-b.x,a.z-b.z),vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),col=c=>new T.Color(c);
function mesh(geometry,material,scene){let m=new T.Mesh(geometry,material);scene.add(m);return m}
function basic(color,opacity=1,more={}){return new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity>=1,...more})}
function disposeTree(root){let stuff=new Set();root.traverse(m=>{if(m.geometry)stuff.add(m.geometry);if(m.material)for(let a of [].concat(m.material)){stuff.add(a);if(a.map)stuff.add(a.map)}if(m.shadow?.map)stuff.add(m.shadow.map);if(m.isInstancedMesh)stuff.add(m)});for(let item of stuff)item.dispose();root.removeFromParent()}
class Effects{
 constructor(g){
  this.g=g;this.root=new T.Group();g.scene.add(this.root);this.cloud=[];this.trans=[];this.blocks=[];this.lights=[];
  let canvas=document.createElement('canvas');canvas.width=canvas.height=128;let c=canvas.getContext('2d');
  for(let i=0;i<90;i++){
   let a=rand(0,TAU),d=rand(0,37),x=64+cos(a)*d,y=64+sin(a)*d,r=rand(15,26),grad=c.createRadialGradient(x,y,0,x,y,r);
   grad.addColorStop(0,'rgba(255,255,255,.23)');grad.addColorStop(.5,'rgba(255,255,255,.12)');grad.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=grad;c.fillRect(0,0,128,128)
  }
  this.map=new T.CanvasTexture(canvas);this.pointSets=[];
  for(let glow of [false,true]){
   const n=2000,geo=new T.BufferGeometry();
   for(const [key,len] of [['position',3],['shade',4],['radius',2]])geo.setAttribute(key,new T.BufferAttribute(new Float32Array(n*len),len).setUsage(T.DynamicDrawUsage));
   let mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:glow?T.AdditiveBlending:T.NormalBlending,uniforms:{cloud:{value:this.map},view:{value:700}},vertexShader:
   'attribute vec4 shade;attribute vec2 radius;varying vec4 clr;varying float rot;uniform float view;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(radius.x*view/max(0.1,-mv.z),1.,540.);rot=radius.y;clr=shade;}',
   fragmentShader:'uniform sampler2D cloud; varying vec4 clr; varying float rot;void main(){vec2 p=gl_PointCoord-.5;float c=cos(rot),s=sin(rot);float a='+(glow?'pow(max(0.,1.-length(p)*2.),1.65)':'texture2D(cloud,mat2(c,s,-s,c)*p+.5).a')+';gl_FragColor=vec4(clr.rgb,a*clr.a);\n#include <colorspace_fragment>\n}'});
   let points=new T.Points(geo,mat);points.frustumCulled=false;points.renderOrder=glow?4:3;this.root.add(points);this.pointSets.push(points);
  }
  this.debris=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:0xffffff,roughness:.75,metalness:.36}),300);
  this.tracer=new T.InstancedMesh(new T.BoxGeometry(),basic(0xffffff),400);
  for(let o of [this.debris,this.tracer]){o.frustumCulled=false;o.count=0;this.root.add(o)}
  this.axis=new T.Object3D();
  for(let j=0;j<3;j++){let light=new T.PointLight(0xff892d,0,27,1.6);this.root.add(light);this.lights.push(light)}
  this.trackN=6500;this.trackIndex=0;
  let geo=new T.BufferGeometry(),pos=new Float32Array(this.trackN*18);
  geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));geo.setDrawRange(0,0);
  this.tracks=mesh(geo,basic(0x542d1d,.35,{side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3}),this.root);this.tracks.frustumCulled=false;
 }
 track(t){
  if(t.air>.08||t.dead||t.type>=5||abs(t.speed)<.5)return;
  let x=t.x-sin(t.yaw)*2.4,z=t.z-cos(t.yaw)*2.4,last=t.mark,space=last?hyp(x-last.x,z-last.z):0;if(last&&space<.5)return;
  t.mark={x,z,yaw:t.yaw};if(!last||space>4)return;
  let geo=this.tracks.geometry,att=geo.attributes.position;
  for(let side of [-1,1]){
   let ix=(this.trackIndex++%this.trackN)*6;
   for(let j of [0,1,2,2,1,3]){
    let p=j<2?t.mark:last,s=side*1.59+(j%2?.38:-.38),u=p.x+cos(p.yaw)*s,v=p.z-sin(p.yaw)*s;
    if(j>=2){u=mix(u,x+cos(t.yaw)*s,.085);v=mix(v,z-sin(t.yaw)*s,.085)}
    att.setXYZ(ix++,u,this.g.world.height(u,v)+.055,v)
   }
  }
  att.needsUpdate=true;geo.setDrawRange(0,Math.min(this.trackIndex,this.trackN)*6)
 }
 cloudAt(x,y,z,vx,vy,vz,size,life,color,alpha,glow=false,gravity=0,growth=1){
  if(this.cloud.length>1950)this.cloud.splice(0,50);
  this.cloud.push({x,y,z,vx,vy,vz,size,life,total:life,color:col(color),alpha,glow,gravity,growth,rot:rand(-3,3)})
 }
 ring(x,y,z,r,color,duration=.65){
  let m=mesh(new T.RingGeometry(.91,1,48).rotateX(-PI/2),basic(color,.85,{side:T.DoubleSide,blending:T.AdditiveBlending}),this.root);
  m.position.set(x,y,z);this.trans.push({m,r,duration,life:duration});return m
 }
 beam(a,b,width,color,duration=.1){
  let m=mesh(new T.CylinderGeometry(width,width*.6,1,6).rotateX(PI/2),basic(color,.9,{blending:T.AdditiveBlending}),this.root);
  m.position.set((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);m.scale.z=2*m.position.distanceTo(a);m.lookAt(b.x,b.y,b.z);
  this.trans.push({m,duration,life:duration});return m
 }
 flash(x,y,z,intensity){let l=this.lights.reduce((a,b)=>a.intensity<b.intensity?a:b);l.position.set(x,y,z);l.intensity=intensity}
 chunks(x,y,z,n=14,k=1,color=0x49362a){
  for(let i=0;i<n&&this.blocks.length<300;i++){
   let r=rand(.1,.52)*k,a=rand(0,TAU),s=rand(3,16)*k;
   this.blocks.push({x,y,z,vx:sin(a)*s,vy:rand(4,17)*k,vz:cos(a)*s,r,rot:a,life:rand(1.3,4),color:col(color).multiplyScalar(rand(.4,1.35))})
  }
 }
 emit(kind,x,y,z,color,size=1){
  let k=clamp(size||1,.2,6),p=(...args)=>this.cloudAt(x,y,z,...args),v=rand;
  switch(kind){
   case 'explosion':case 'burst':
    this.g.sound('blast',x,z);this.g.kick(x,z,1.25*k);this.flash(x,y+2,z,550*k);
    this.ring(x,y+.1,z,9*k,0xffad61,.55);
    for(let i=0;i<20;i++)p(v(-4,4)*k,v(1,7)*k,v(-4,4)*k,v(2.5,7)*k,v(.32,.91),i%3?0xff7511:0xffd67d,1.5,true,0,1.3);
    for(let i=0;i<13;i++)p(v(-3,3)*k,v(2,6)*k,v(-3,3)*k,v(2.4,5)*k,v(1.8,3.6),i%2?0x403632:0x765949,.76,false,0,1.7);
    this.chunks(x,y,z,Math.ceil(8*k),Math.sqrt(k));this.emit('spark',x,y,z,0xff9a44,k*1.5);break;
   case 'spark':for(let i=0;i<Math.min(60,9+13*k);i++)p(v(-14,14)*k,v(-3,17)*k,v(-14,14)*k,v(.09,.29)*k,v(.23,.9),color||0xffb04a,2,true,19,-.45);break;
   case 'dust':p(v(.2,2),v(.5,1.6),v(-1,1),k*1.7,v(1.2,2.4),color||0xdb9f61,.34,false,0,2.15);break;
   case 'smoke':p(v(.8,2.4),v(1.6,3.9),v(-1,1),k*1.65,v(2.5,4.5),color||0x28221e,.76,false,0,1.85);break;
   case 'fire':p(v(-.55,.55),v(1.8,4.7),v(-.45,.45),k*v(1.5,3),v(.26,.73),color||0xff7009,1.6,true,0,-.68);break;
   case 'ring':case 'emp':this.ring(x,y,z,k*6,color||0x52d9ff,.75);this.emit('spark',x,y,z,color||0x62caff,1.5);break;
  }
 }
 update(dt){
  let a=this.axis,i=0;
  for(let l of this.lights)l.intensity*=Math.exp(-dt*12);
  const counts=[0,0],scale=this.g.renderer.domElement.height/(2*Math.tan(this.g.camera.fov*PI/360));
  for(let p of this.cloud){
   p.life-=dt;if(p.life<=0)continue;this.cloud[i++]=p;
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=p.gravity*dt;
   let n=p.glow?1:0,j=counts[n]++,f=p.life/p.total,att=this.pointSets[n].geometry.attributes;
   att.position.setXYZ(j,p.x,p.y,p.z);att.shade.setXYZW(j,p.color.r,p.color.g,p.color.b,p.alpha*Math.min(1,f*1.6));
   att.radius.setXY(j,p.size*(1+p.growth*(1-f)),p.rot+f*.8)
  }
  this.cloud.length=i;
  this.pointSets.forEach((p,j)=>{p.material.uniforms.view.value=scale;p.geometry.setDrawRange(0,counts[j]);for(let key in p.geometry.attributes)p.geometry.attributes[key].needsUpdate=true});
  for(let n=this.trans.length-1;n>=0;n--){
   let b=this.trans[n];b.life-=dt;let f=b.life/b.duration;
   if(b.r)b.m.scale.setScalar(b.r*(1-f*f));b.m.material.opacity=Math.max(0,f*.9);
   if(f<=0){disposeTree(b.m);this.trans.splice(n,1)}
  }
  i=0;
  for(let b of this.blocks){
   b.life-=dt;if(b.life<=0)continue;this.blocks[i]=b;
   b.vy-=22*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
   let h=this.g.world.height(b.x,b.z)+b.r*.2;if(b.y<h){b.y=h;b.vy*=-.32;b.vx*=.6;b.vz*=.6}
   a.position.set(b.x,b.y,b.z);a.rotation.set(b.life*5,b.rot,b.life*3);a.scale.set(b.r*1.6,b.r*.49,b.r);a.updateMatrix();
   this.debris.setMatrixAt(i,a.matrix);this.debris.setColorAt(i++,b.color)
  }
  this.blocks.length=this.debris.count=i;this.debris.instanceMatrix.needsUpdate=true;if(i)this.debris.instanceColor.needsUpdate=true;
  i=0;
  for(let s of this.g.shots){
   if(s.dead||i>=399)continue;
   a.position.set(s.x,s.y,s.z);a.lookAt(s.x+s.vx,s.y+s.vy,s.z+s.vz);
   let w=s.rocket?.22:s.rapid?.067:.128;a.scale.set(w,w,s.rocket?1.4:s.rail?7:2.5);a.updateMatrix();
   this.tracer.setMatrixAt(i,a.matrix);this.tracer.setColorAt(i++,col(s.rail?0x89f9ff:s.owner===this.g.player?0xffea92:0xff4a1d))
  }
  this.tracer.count=i;this.tracer.instanceMatrix.needsUpdate=true;if(i)this.tracer.instanceColor.needsUpdate=true
 }
}
