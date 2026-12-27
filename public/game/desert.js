// Wind-sculpted sandstone and the foundry district
window.Desert=(()=>{
const T=THREE,V=T.Vector3,{sin,cos,hypot,max,min,abs,PI}=Math,TAU=PI*2;
const sat=x=>max(0,min(1,x)),ease=x=>x*x*(3-2*x);
function rng(s){return ()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)}
function noiseField(){
 const n=512,a=new Uint8Array(n*n*4),rand=rng(6617);
 for(let c of [0,2]){
  const d=new Float32Array(n*n);
  for(let size=4;size<=512;size*=2){
   const b=Float32Array.from({length:size*size},()=>rand()-.5),gain=Math.pow(size/4,c===0?-.72:-.45);
   for(let y=0;y<n;y++){
    let v=y*size/n,j=v|0,f=ease(v-j),k=j*size,l=((j+1)%size)*size;
    for(let x=0;x<n;x++){
     let u=x*size/n,i=u|0,g=ease(u-i),w=(i+1)%size;
     d[x+y*n]+=gain*((1-f)*(b[i+k]*(1-g)+b[w+k]*g)+f*(b[i+l]*(1-g)+b[w+l]*g));
    }
   }
  }
  for(let i=0;i<d.length;i++)a[i*4+c]=255*sat(.5+d[i]*(c===0?.60:.49));
 }
 for(let i=0;i<a.length;i+=4){a[i+1]=rand()*256;a[i+3]=255}
 const t=new T.DataTexture(a,n,n,T.RGBAFormat);
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;return t;
}
function course(){
 const route=[[0,-220],[0,-45],[65,98],[-10,254],[131,305],[270,192],[212,70],[294,-106],[210,-249],[31,-321]].map(([x,z])=>({x,z}));
 const road=[],cp=[[0,45],[0,58],[-4,62],[14,54],[54,-7],[0,-38],[0,-58],[0,-57],[-44,-37],[-41,20]];
 route.forEach((p,i)=>{
  let j=(i+1)%route.length,q=route[j],a=cp[i],b=cp[j];
  p.yaw=Math.atan2(...a);
  for(let k=0;k<24;k++){
   let t=k/24,s=1-t,g=ease(t);
   road.push({x:p.x*(1-g)+q.x*g+3*t*s*(a[0]*s-b[0]*t),z:p.z*(1-g)+q.z*g+3*t*s*(a[1]*s-b[1]*t)});
  }
 });
 return {route,road};
}
function sky(noise){
 const s=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{field:{value:noise},clock:{value:0}},
  vertexShader:`
   varying vec3 d;
   void main(){
    d=position;
    vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=p.xyww;
   }`,
  fragmentShader:`
   uniform sampler2D field;
   uniform float clock;
   varying vec3 d;
   float cloud(vec2 uv){return .69*texture2D(field,uv).r+.23*texture2D(field,uv*2.21).b+.08*texture2D(field,uv*5.3).b;}
   void main(){
    vec3 r=normalize(d),s=normalize(vec3(-.243,.146,.91));
    float h=max(.0,r.y),a=length(s-r),sunward=max(0.,dot(s,r));
    float warm=pow(sunward,6.);
    vec3 color=mix(vec3(1.,.755,.504),vec3(.996,.51,.225),smoothstep(-.01,.155,h));
    color=mix(color,vec3(.365,.345,.435),smoothstep(.09,.52,h));
    color=mix(color,vec3(.08,.159,.25),smoothstep(.36,1.,h));
    color+=vec3(.21,.233,.064)*warm;
    vec2 uv=r.xz/(.085+h)*vec2(.117,.167)+clock*vec2(.00053,-.00027);
    vec2 warp=texture2D(field,uv*.93+vec2(.7,.1)).rb-.5;
    uv+=warp*.067;
    float n=cloud(uv),depth=cloud(uv+vec2(.013,-.018));
    float mask=smoothstep(.37,.52,n)*smoothstep(.033,.118,h)*smoothstep(.01,.20,a);
    float shadow=smoothstep(.39,.74,n+.45*(depth-.46)+.14*h);
    vec3 hot=mix(vec3(.949,.547,.36),vec3(1.,.81,.47),warm);
    vec3 ash=mix(vec3(.344,.241,.28),vec3(.105,.141,.202),smoothstep(.07,.55,h));
    vec3 mass=mix(hot,ash,shadow);
    mass+=vec3(.41,.185,.045)*clamp(5.*(n-depth),0.,1.)*(1.-shadow*.75);
    color=mix(color,mass,mask);
    color+=vec3(.39,.17,.014)*exp(-6.8*a)+vec3(.45,.41,.28)*exp(-24.*a);
    color=mix(color,vec3(1.,1.,.88),1.-smoothstep(.032,.0338,a));
    float az=atan(r.z,r.x)/6.283185;
    for(int i=0;i<2;i++){
     float f=float(i);
     vec2 pos=vec2(az*5.,.31+f*.51);
     vec3 nd=texture2D(field,pos).rgb;
     float m=.01+.092*nd.r+.039*nd.b+.015*texture2D(field,pos*6.).b-f*.039;
     vec3 ridge=mix(vec3(.85,.56,.415),vec3(.685,.397,.305),f)+vec3(.194,.136,.044)*warm;
     ridge+=.09*(nd.b-.5);
     color=mix(color,ridge,1.-smoothstep(m-.0012,m+.0012,r.y));
    }
    color=mix(vec3(.89,.638,.411),color,smoothstep(-.022,.055,r.y));
    gl_FragColor=vec4(color,1.);
   }`
 });
 const mesh=new T.Mesh(new T.SphereGeometry(1,28,16),s);mesh.frustumCulled=false;mesh.renderOrder=20;return mesh;
}
const palette=new Map(),color=h=>{if(!palette.has(h))palette.set(h,new T.Color(h));return palette.get(h)};
class Batch{
 constructor(){this.p=[];this.c=[]}
 tri(a,b,c,hex,m=1){let v=color(hex);this.p.push(...a,...b,...c);for(let i=0;i<3;i++)this.c.push(v.r*m,v.g*m,v.b*m)}
 quad(a,b,c,d,h,m=1){this.tri(a,b,c,h,m);this.tri(a,c,d,h,m)}
 box(x,y,z,w,h,l,hex,yaw=0,tilt=0,roll=0){
  const a=[],c=cos(yaw),s=sin(yaw),u=cos(tilt),v=sin(tilt),f=cos(roll),g=sin(roll);
  for(let i=0;i<8;i++){
   let X=i&1?w/2:-w/2,Y=i&2?h/2:-h/2,Z=i&4?l/2:-l/2,xx=X*f-Y*g,yy=X*g+Y*f,zz=yy*v+Z*u;
   a.push([x+xx*c+zz*s,y+yy*u-v*Z,z+zz*c-xx*s]);
  }
  for(const [i,j,k,l,m] of [[0,2,3,1,.93],[4,5,7,6,.97],[0,4,6,2,.91],[1,3,7,5,1],[0,1,5,4,.66],[2,6,7,3,1.05]])this.quad(a[i],a[j],a[k],a[l],hex,m);
 }
 rod(a,b,r,hex,n=7,r2=r){
  const A=new V(...a),B=new V(...b),up=B.clone().sub(A).normalize(),right=new V(abs(up.y)>.95?1:0,abs(up.y)>.95?0:1,0).cross(up).normalize(),front=up.clone().cross(right),S=[],E=[];
  for(let i=0;i<n;i++){
   let t=TAU*i/n,U=right.clone().multiplyScalar(cos(t)).addScaledVector(front,sin(t));
   S.push(A.clone().addScaledVector(U,r).toArray());E.push(B.clone().addScaledVector(U,r2).toArray());
  }
  for(let i=0;i<n;i++){
   let j=(i+1)%n;
   this.quad(S[i],S[j],E[j],E[i],hex,i%3===0?.94:1);
   if(i>0&&i<n-1){this.tri(S[0],S[j],S[i],hex,.78);this.tri(E[0],E[i],E[j],hex,1.04)}
  }
 }
 mesh(mat,cast=true){
  let g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,mat);m.castShadow=cast;m.receiveShadow=true;return m;
 }
}
function create(scene,mode){
 const rand=rng(137),rr=(a,b)=>a+rand()*(b-a),pick=a=>a[Math.floor(rr(0,a.length))];
 const gp=mode==='gp',convoy=mode==='convoy',titan=mode==='titan',duel=mode==='duel';
 const {route,road}=course(),boosts=[],ramps=[],obstacles=[],root=new T.Group(),noise=noiseField();
 const oldFog=scene.fog,oldBG=scene.background,sk=sky(noise),textures=[noise];
 root.name='Red Basin';scene.add(root);root.add(sk);
 scene.fog=new T.FogExp2(0xedab77,.00285);scene.background=new T.Color(0xe4a469);
 const sun=new T.DirectionalLight(0xffca8f,3.6),fill=new T.DirectionalLight(0xbfd7ff,.68),amb=new T.HemisphereLight(0xffefe4,0xde9074,1.39);
 const sunDir=new V(-.243,.146,.91).normalize();
 fill.position.set(5,6,-8);sun.position.copy(sunDir).multiplyScalar(210);sun.castShadow=true;
 root.add(sun,sun.target,fill,amb);
 const shadowSize=matchMedia('(pointer:coarse)').matches?1024:2048;
 sun.shadow.mapSize.set(shadowSize,shadowSize);
 Object.assign(sun.shadow.camera,{left:-64,right:64,top:50,bottom:-50,near:3,far:400});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00017;sun.shadow.normalBias=.032;
 function height(x,z){
  // Leave room for both chase cameras outside the simulated arena as well.
  if(duel&&x*x+z*z<=134*134)return 0;
  let k=duel?ease(sat((hypot(x,z)-134)/51)):gp?.55:1;
  const v=2.4*sin(.019*x+.013*z)+1.95*cos(.035*z-.008*x)+1.6*sin(.052*x-.014*z+.58*cos(.03*z))+.51*cos(.088*z+.035*x)+.17*sin(.16*x-.074*z)+.06*sin(.289*z+.225*x);
  const r2=x*x+(z+170)*(z+170),f=convoy?sat((abs(x)-12)/44):titan?sat((x*x+z*z-6500)/6500):gp?1:sat((r2-600)/6500);
  return k*v*(.22+.78*ease(f))+max(0,x*x+z*z-175000)*.00013;
 }
 const cv=document.createElement('canvas');cv.width=cv.height=1536;
 const ctx=cv.getContext('2d');ctx.scale(1.5,1.5);ctx.translate(512,512);ctx.fillStyle='#000';ctx.fillRect(-512,-512,1024,1024);
 ctx.lineCap='round';ctx.lineJoin='round';
 function trace(points,width=20,loop=false,dirt=false){
  const stroke=(w,c)=>{ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()};
  ctx.beginPath();points.forEach(({x,z})=>ctx.lineTo(x,z));if(loop)ctx.closePath();
  stroke(width+7,'#222');stroke(width+4,'#666');stroke(width,'#999');stroke(width-3,'#ccc');stroke(width-5,'#bcbcbc');
  if(dirt){stroke(width*.61,'#949494');stroke(width*.53,'#bfbfbf');stroke(width*.22,'#878787');stroke(width*.13,'#aaa')}
  if(loop){stroke(width-2,'#fff');stroke(width-3,'#d3d3d3');stroke(width-8,'#bebebe');ctx.setLineDash([5,6]);stroke(.55,'#f8f8f8');ctx.setLineDash([])}
 }
 if(gp){
  for(const i of [2,6])trace([route[i],route[i+1]],12,false,true);
  trace(road,31,true);
 }else if(duel){
  // Broad, worn access paths and paired chain grooves, mirrored on both sides.
  const loop=Array.from({length:128},(_,i)=>({x:91*sin(TAU*i/128),z:91*cos(TAU*i/128)}));
  trace(loop,12,false,true);
  for(let sign of [-1,1]){
   const pts=[[0,147],[0,72],[4,45],[2,20],[0,0]].map(([x,z])=>({x:sign*x,z:sign*z}));
   trace(pts,16,false,true);
   for(let side of [-1,1]){
    ctx.beginPath();ctx.moveTo(sign*1.72*side,sign*97);
    ctx.quadraticCurveTo(sign*1.72*side,sign*71,sign*(43+1.72*side),sign*29);
    ctx.strokeStyle='#565656';ctx.lineWidth=.9;ctx.stroke();
   }
  }
  for(let r of [71,72.9,107,111.5]){
   ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.lineWidth=r<100?.93:2.5;ctx.strokeStyle='#6a6a6a';ctx.stroke();
  }
 }else{
  const line=arr=>arr.map(([x,z])=>({x,z}));
  trace(line([[-361,-132],[-228,-61],[-146,-52],[-95,-74],[-44,-99],[20,-104],[80,-118],[164,-90],[266,-136],[369,-120]]),15,false,true);
  trace(line([[212,-292],[190,-190],[164,-90],[130,-20],[111,71],[141,140],[226,209],[258,295]]),14,false,true);
  trace(line([[-240,224],[-160,174],[-121,133],[-74,111],[36,101],[116,116],[207,86],[291,104]]),18,false,true);
  if(convoy)trace(line([[0,-450],[0,450]]),30,false,true);
  else trace(line([[-42,-338],[-23,-274],[-16,-222],[0,-170],[2,-146],[7,-126],[5,-101],[-4,-68],[-15,-42],[-15,3],[10,56],[36,101],[31,167],[2,226],[-45,308]]),19,false,true);
 }
 const map=new T.CanvasTexture(cv);map.flipY=false;textures.push(map);
 const ao=document.createElement('canvas');ao.width=ao.height=1536;
 const pen=ao.getContext('2d');pen.fillStyle='#fff';pen.fillRect(0,0,1536,1536);pen.scale(1.5,1.5);pen.translate(512,512);
 const occlusion=new T.CanvasTexture(ao);occlusion.flipY=false;textures.push(occlusion);
 function footprint(x,z,r,aspect,yaw,amount){
  pen.save();pen.translate(x,z);pen.rotate(-yaw);pen.scale(r*aspect,r);
  const g=pen.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(0,0,0,'+amount+')');g.addColorStop(.48,'rgba(0,0,0,'+amount*.7+')');g.addColorStop(1,'rgba(0,0,0,0)');pen.fillStyle=g;pen.fillRect(-1,-1,2,2);pen.restore();
 }
 function textured(terrain){
  const mat=new T.MeshLambertMaterial({vertexColors:!terrain});
  mat.customProgramCacheKey=()=>terrain?'sand':'ore';
  mat.onBeforeCompile=s=>{
   s.uniforms.field={value:noise};s.uniforms.routeMap={value:map};s.uniforms.aoField={value:occlusion};
   s.vertexShader='varying vec3 earth;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n earth=(modelMatrix*vec4(transformed,1.)).xyz;');
   s.fragmentShader='varying vec3 earth;uniform sampler2D field;uniform sampler2D routeMap;uniform sampler2D aoField;\n'+s.fragmentShader.replace('#include <map_fragment>',terrain?`
    vec2 pos=earth.xz;
    vec3 broad=texture2D(field,pos*.0045).rgb;
    vec3 sand=texture2D(field,pos*.039+.047*broad.rb).rgb;
    vec3 grain=texture2D(field,pos*.153).rgb;
    float road=texture2D(routeMap,.5+(pos+(sand.rb-.5)*2.1)/1024.).r;
    float phase=pos.y*15.6+pos.x*7.6+16.*sand.r+6.*sand.b+grain.r;
    float wave=sin(phase)*.06+cos(2.*phase)*.018;
    float lod=1.-smoothstep(12.,43.,length(cameraPosition-earth));
    float patchiness=smoothstep(.40,.74,broad.b+.26*(sand.r-.5));
    float fine=(.77*grain.g+.23*grain.b-.5)*.61;
    vec3 c=mix(vec3(.65,.299,.117),vec3(.89,.536,.235),broad.r);
    c=mix(c,vec3(.424,.205,.099),patchiness*.55);
    vec3 track=mix(vec3(.602,.331,.167),vec3(.398,.194,.099),road*1.29-.12);
    c=mix(c,track,clamp(road*1.52,0.,1.));
    c*=.825+.34*sand.b+fine+wave*lod*(1.-road)+.37*(grain.r-.5);
    float grit=smoothstep(.78,.93,grain.g)*smoothstep(.24,.83,sand.b);
    diffuseColor.rgb*=c*(1.-grit*.66)*texture2D(aoField,.5+pos/1024.).r;
   `:`
    vec2 st=vec2(earth.x+.63*earth.z,earth.y+.13*earth.x-.32*earth.z);
    vec3 d=texture2D(field,st*.086).rgb;
    vec3 grit=texture2D(field,st*.009).rgb;
    diffuseColor.rgb*=.32+.56*d.b+.28*d.g+.23*d.r+.18*grit.b+.16*grit.r;
   `);
  };
  return mat;
 }
 const groundMat=textured(true),propMat=textured(false),simple=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});

 const tiles=[],farIndices=[],res=48,step=4;
 // Stitch coarse interiors to full resolution tile edges.
 for(let u=0;u<res;u+=step)for(let v=0;v<res;v+=step){
  const a=u+v*(res+1),b=a+step*(res+1),c=b+step,d=a+step,m=a+(res+2)*step/2;
  const edge=(l,h,n)=>{let dt=(h-l)/n;for(let k=0;k<n;k++)farIndices.push(m,l+dt*k,l+dt*(k+1))};
  edge(a,b,u===0?step:1);edge(b,c,v+step===res?step:1);edge(c,d,u+step===res?step:1);edge(d,a,v===0?step:1);
 }
 const coarse=new T.Uint16BufferAttribute(farIndices,1);
 for(let i=-4;i<4;i++)for(let j=-4;j<4;j++){
  const size=136,sub=res,geo=new T.PlaneGeometry(size,size,sub,sub);geo.rotateX(-PI/2);
  const P=geo.attributes.position,N=geo.attributes.normal;
  for(let k=0;k<P.count;k++){
   const x=P.getX(k)+size*(i+.5),z=P.getZ(k)+size*(j+.5),a=height(x-1,z)-height(x+1,z),b=height(x,z-1)-height(x,z+1),l=1/hypot(2,a,b);
   P.setXYZ(k,x,height(x,z),z);N.setXYZ(k,a*l,2*l,b*l);
  }
  geo.computeBoundingSphere();const m=new T.Mesh(geo,groundMat);m.receiveShadow=true;root.add(m);tiles.push({geo,fine:geo.index,x:(i+.5)*size,z:(j+.5)*size});
 }
 const blocks=new Map();
 function block(x,z){
  let key=Math.floor(x/128)+10*Math.floor(z/128);
  if(!blocks.has(key))blocks.set(key,new Batch());return blocks.get(key);
 }
 function clear(x,z,r){
  if(duel&&hypot(x,z)<134+1.85*r)return false;
  if(!gp&&!convoy&&z<81&&z>-188&&abs(x)<r+9)return false;
  if(!gp&&!convoy&&z<116&&z>-160&&abs(x+.37*(z+170))<r+4&&r>7)return false;
  if(titan&&hypot(x,z)<94+r||convoy&&abs(x)<28+r||hypot(x,z)>415-r)return false;
  if([[0,-170],[0,-135],[0,-340],[0,0],[-196,-73],[198,-60],[-106,116],[-202,169],[6,220],[204,179]].some(([a,b])=>hypot(x-a,z-b)<r+((a===0&&b===-170)?22:13)))return false;
  if(gp){
   if(road.some(p=>(p.x-x)**2+(p.z-z)**2<(20+r)**2))return false;
   for(let i=0;i<10;i++){
    let p=route[i],q=route[(i+1)%10],dx=q.x-p.x,dz=q.z-p.z,t=sat(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz));
    if(hypot(x-p.x-dx*t,z-p.z-dz*t)<r+10)return false;
   }
  }
  return !obstacles.some(o=>(o.x-x)**2+(o.z-z)**2<(r+o.r+1)**2);
 }
 function obstacle(x,z,r,h,kind='rock',hp=Infinity,mesh=null){
  let o={x,z,y:height(x,z),r,h,kind,hp,mesh,dead:false};
  obstacles.push(o);
  if(kind==='wreck')footprint(x,z,r*1.5,.65,mesh.rotation.y,.85);
  else if(kind==='wood')footprint(x,z,2.1,1.8,mesh.rotation.y,.52);
  else footprint(x,z,r*(kind==='rock'?1.48:1.62),1,0,kind==='rock'?.81:.65);
  return o;
 }
 function mesa(b,x,z,w,h,base=height(x,z),slab=false){
  const n=slab?11:7,rx=rr(.73,1.13),rz=rr(.79,1.1),off=rr(0,TAU),tilt=rr(-.115,.115),taper=rr(.62,.91);
  const ribs=Array.from({length:n},(_,i)=>{let a=off+TAU*(i+rr(-.16,.16))/n,r=rr(.74,1.1);return [r*cos(a)*rx,r*sin(a)*rz,rr(-.14,.14)]});
  const bands=slab?[[-.35,1.22],[.07,1.06],[.18,.89],[.26,.83],[.28,.87],[.49,.81],[.52,.75],[.65,.76],[.68,.81],[.9,.8],[.93,.84],[1,.77]]:[[-.44,1.12],[.19,1.03],[.74,.83],[1,.57]];
  const tones=slab?[0x723e2f,0x964d36,0xaf6549,0x6c382c,0xb06246,0x8b4a39,0x9d5036,0x63352c,0xab6046,0x693729,0xba7754]:[0x744736,0x905039,0xba7752];
  const brightness=rr(.71,1.15);
  let prev;
  bands.forEach(([u,k],i)=>{
   let next=ribs.map(([dx,dz,f])=>{
    const r=w*k*(1+u*(taper-.85)+rr(-.03,.03));
    return [x+r*dx+h*u*tilt,base+h*(u+f*(slab?.23:.65)),z+r*dz];
   });
   if(i)for(let a=0;a<n;a++)b.quad(prev[a],next[a],next[(a+1)%n],prev[(a+1)%n],tones[i-1],brightness*rr(.91,1.09));
   prev=next;
  });
  for(let i=1;i<n-1;i++)b.tri(prev[0],prev[i+1],prev[i],0xc28156,brightness);
 }
 function rock(x,z,r,h,forced=false){
  if(!forced&&!clear(x,z,r))return;
  let b=block(x,z);mesa(b,x,z,r,h,undefined,h>8);
  if(h>8)for(let i=0;i<(forced?2:4);i++){
   const a=rr(0,TAU),q=r*rr(.32,.76);
   mesa(b,x+q*cos(a),z+q*sin(a),r*rr(.28,.6),h*rr(.38,.95),height(x,z),true);
  }
  if(!forced)obstacle(x,z,r,h);
 }
 for(let i=0;i<42;i++){
  let a=TAU*i/42,d=rr(457,518);
  rock(d*cos(a),d*sin(a),rr(23,61),rr(19,71),true);
 }
 for(let p of [[57,-95,17,22],[82,-78,15,35],[-98,-40,16,31],[-111,-15,13,25],[-49,-141,9,5],[28,-142,8,4],[-160,94,38,51],[-190,132,19,44],[124,118,22,31],[245,-55,31,68],[-255,-195,36,59],[-265,-125,18,58],[-89,280,30,55]])rock(...p);
 const iron=0x483c36,dark=0x292729,rust=0x8f4730,pale=0xbba18a,amber=0xe6a63b;
 const stacks=[],glows=new Batch(),bulbs=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 function tower(x,z,h=27){
  if(!clear(x,z,2.8))return null;
  const b=block(x,z),y=height(x,z);
  const levels=[[-1,3.5],[h*.32,2.16],[h*.66,1.1],[h*.85,.8],[h,.25]];
  for(let i=1;i<levels.length;i++){
   const [l,w]=levels[i-1],[m,u]=levels[i];
   for(let a of [-1,1])for(let c of [-1,1]){
    const p=[x+a*w,y+l,z+c*w],t=[x+a*u,y+m,z+c*u];
    b.rod(p,t,.145,iron,4);
    b.rod(p,[x-a*u,y+m,z+c*u],.072,iron,3);
    b.rod(p,[x+a*u,y+m,z-c*u],.072,iron,3);
    b.rod(t,[x-a*u,y+m,z+c*u],.079,dark,4);
   }
  }
  for(let i of [.7,.9]){
   let n=h*i;
   b.box(x,y+n,z,13,.34,.77,iron);
   for(let s of [-1,1]){
    b.rod([x+s*5.9,y+n,z],[x,y+n+2.5,z],.205,iron,4);
    for(let j=0;j<4;j++)b.box(x+s*5.9,y+n-.2-j*.26,z,.37,.2,.37,dark);
   }
  }
  glows.box(x,y+h+.18,z,.32,.32,.32,0xff5123);
  obstacle(x,z,3,h,'tower');return {x,y:y+h*.9-1,z};
 }
 let prev=null;
 for(let p of [[-206,-93,36],[-114,-117,33],[-35,-119,29],[42,-110,33],[141,-122,27],[251,-75,31],[350,-73,39]]){
  const q=tower(...p);
  if(prev&&q){
   const b=block(q.x,q.z);
   for(const off of [-5.9,5.9]){
    let a=[prev.x+off,prev.y,prev.z];
    for(let i=1;i<=15;i++){
     let t=i/15,d=[prev.x+(q.x-prev.x)*t+off,prev.y+(q.y-prev.y)*t-19*t*(1-t),prev.z+(q.z-prev.z)*t];
     b.rod(a,d,.047,dark,3);a=d;
    }
   }
  }
  prev=q;
 }
 function pipeline(x,z,n,dx,dz){
  let y=height(x,z)+7;
  for(let i=0;i<n;i++){
   let X=x+dx,Z=z+dz,Y=height(X,Z)+7,b=block(x,z);
   if(clear(x,z,2.3)&&clear(X,Z,2.3)){
    for(let k of [-1,1])b.box(x,y-4.7,z+k*1.13,.44,8.9,.44,iron);
    b.box(x,y-1.1,z,1,.46,3.5,rust);
    for(let k of [-1,1])b.rod([x,y-1.4,z+k],[x,y-4.2,z-k],.14,iron,4);
    b.box(x,y-5.16,z,.88,.5,3,rust);
    b.rod([x,y,z],[X,Y,Z],1.05,rust,11);
    for(let t of [.025,.5,.97])b.rod([x+dx*t,y+(Y-y)*t,z+dz*t],[x+dx*(t+.018),y+(Y-y)*(t+.018),z+dz*(t+.018)],1.14,iron,11);
    if(i%4===0){
     b.box(x,y-2.13,z-1.33,2.65,1.24,.21,dark);
     for(let j=-1;j<=1;j++)b.box(x+j*.72,y-2.13,z-1.45,.35,1.16,.08,amber,0,0,-.49);
    }
    obstacle(x,z,1.55,7,'pipeline');
   }
   x=X;z=Z;y=Y;
  }
 }
 pipeline(-180,-77,17,18,0);pipeline(-210,157,22,19,0);pipeline(-350,-222,16,19,0);
 function prop(x,z,kind,yaw=0,force=false){
  let chimney=null,b=new Batch(),r={barrel:.84,wood:2.4,wreck:3.4,building:6.9}[kind],h=2,hp=24;
  if(!force&&!clear(x,z,r))return;
  if(kind==='barrel'){
   b.rod([0,-.1,0],[0,1.94,0],.75,0xb72717,12);
   for(let y of [.1,.5,1.49,1.91])b.rod([0,y-.045,0],[0,y+.045,0],.79,dark,12);
   b.rod([0,.74,0],[0,1.25,0],.764,amber,12);
   for(let j=0;j<8;j++){let a=TAU*j/8;b.box(.77*sin(a),.99,.77*cos(a),.16,.41,.055,dark,a,0,-.55)}
   b.rod([.4,1.94,0],[.4,2.01,0],.14,iron,8);hp=6;
  }else if(kind==='wood'){
   for(let k of [-1,1])for(let s of [-1,1])b.box(1.72*k,1,0,.31,3.12,.36,0x694632,0,.58*s);
   for(let i=0;i<4;i++)b.box(0,.45+i*.49,-.4,5.12,.45,.23,[0x946337,0xa67347,0x715033,0xab7543][i],0,0,rr(-.04,.04));
   for(let k of [-1,1])b.box(1.72*k,1.19,-.62,.34,2.6,.21,iron,0,0,k*.23);
   for(let k=-2;k<=2;k++)b.box(.62*k,1.46,-.55,.34,.42,.065,amber,0,0,.57);
   hp=22;h=2.5;
  }else if(kind==='wreck'){
   b.box(0,.75,0,2.83,1.03,6.1,0x50382c,0,.075,.12);
   b.box(0,1.3,.67,2.74,.66,3.58,rust,0,.15);
   b.box(0,1.9,.52,2.3,.85,1.91,0x251f1d,0,.21,.15);
   b.box(.1,2.26,.45,2.49,.18,2.1,0x643422,0,.24,.12);
   for(let k of [-1,1])for(let i of [-2.1,1.85]){
    b.rod([k*1.28,.49,i],[k*1.7,.49,i],.62,dark,9);b.rod([k*1.68,.49,i],[k*1.79,.49,i],.31,rust,7);
   }
   for(let k of [-1,1])b.box(k*1.25,1.84,.35,.16,1.13,.17,iron);
   b.box(0,.64,3.19,3.11,.23,.22,dark);
   for(let k of [-1,1]){
    b.box(k*1.43,1.21,-.22,.12,.15,5.85,iron,0,.046,.15);
    b.box(k*1.47,1.43,-1.06,.05,.17,.51,0xb68661);
    b.box(k*1.06,1.03,3.12,.58,.31,.27,0x977556);
    b.box(k*1.27,1.88,.99,.1,1.1,.15,rust,0,.13);
   }
   for(let k=-4;k<=4;k++)b.box(k*.16,1.05,3.14,.093,.51,.11,dark);
   b.box(.12,1.5,-1.67,2.66,.11,2.61,rust,0,-.095,.12);
   hp=Infinity;h=2.4;
  }else{
   const factory=(rand()>.74||x===-58||x===63)&&x!==77&&x!==60&&x!==-75;h=factory?rr(10,15):rr(4,8);hp=factory?152:78;
   const metal=pick([0x987864,0xb48b68,0x785347,0x83665a]);
   b.box(0,h*.34-1,0,9,h*.68+2,8,metal);
   for(let s of [-1,1]){
    b.box(0,h*.78,s*3.94,8.8,h*.22,.23,dark);
    b.box(s*4.3,h*.78,0,.24,h*.22,7.8,dark);
    for(let j=-4;j<=4;j++)b.box(j,h*.78,s*4.06,.13,h*.24,.14,iron);
    for(let j of [-4,0,4])b.box(s*4.52,h*.47,j,.34,h+1,.37,iron);
    b.box(0,h*.9,s*3.76,9.6,.63,.75,rust);
   }
   b.box(0,h-.61,0,10,.26,9.1,0x53433a,0,.07,.045);
   for(let k of [-1,1]){
    b.box(k*4.29,h*.38,-4.14,.26,h*.77,.25,iron);
    b.box(k*4.05,h*.44,-4.15,.32,h*.84,.18,rust);
    b.box(k*4.14,h*.5,4.12,.25,h,.2,iron);
    b.box(0,h*.65,k*4.06,9.6,.36,.41,iron);
    b.box(k*4.54,h*.36,0,.17,.3,8.1,iron);
    for(let j=0;j<4;j++)b.box(k*2.85,h*.42+j*.53,-4.06,1.74,.26,.14,j%3?iron:dark);
   }
   for(let j=-4;j<=4;j++)b.box(j,h*.34,4.08,.133,h*.64,.16,rust);
   b.box(-2.83,1.51,-4.14,1.46,.98,.22,dark);
   b.box(-2.83,1.51,-4.29,1.17,.19,.085,amber);
   b.rod([3,h-.5,-2],[3,h+3.7,-2],.085,iron,5);
   b.box(3.9,h+3,-2,1.7,.84,.03,0xa63d24,0,0,-.08);
   b.box(.4,1.61,-4.1,3.32,3.36,.19,iron);
   for(let j=0;j<6;j++)b.box(.4,.31+j*.53,-4.21,3.25,.075,.09,dark);
   if(factory){
    for(let j of [-2.3,2.4]){
     let H=h+rr(8,21);
     b.rod([j,h-2,2],[j,H,2],1.42,rust,10,.94);
     for(let k=0;k<3;k++)b.rod([j,H-1-k*3,2],[j,H-.16-k*3,2],1.015+.06*k,pale,10);
     b.rod([j,H-.15,2],[j,H+.16,2],1.14,dark,10);
     if(j<0)chimney={x:x+j*cos(yaw)+2*sin(yaw),y:height(x,z)+H,z:z-j*sin(yaw)+2*cos(yaw)};
    }
    b.rod([3,-1,-3.7],[3,h*.78,-3.7],1.7,0xb18968,12);
    for(let k=1;k<h*.77;k+=2)b.rod([3,k,-3.7],[3,k+.15,-3.7],1.74,dark,12);
   }else for(let j=0;j<6;j++)b.box(rr(-4,4),h-.6,rr(-4,4),.14,rr(1,4),.22,dark,.1,.25,rr(-.4,.4));
  }
  const mesh=b.mesh(propMat);mesh.position.set(x,height(x,z),z);mesh.rotation.y=yaw;root.add(mesh);
  const o=obstacle(x,z,r,h,kind,hp,mesh);if(chimney)stacks.push({...chimney,o});
 }
 for(let p of [[-58,-51],[63,-42],[77,-44],[60,-14],[-40,-56],[-75,-51],[-182,32],[-203,28],[-221,35],[96,184],[103,202],[117,186],[-133,-249],[-139,-268],[273,-193],[244,199],[197,251],[-88,246],[-45,96]])prop(...p,'building',rr(-.14,.15));
 for(let p of [[-16,-148,'wreck',.9],[17,-152,'wood',-.3],[13,-147,'barrel'],[15,-145,'barrel'],[-21,-137,'wood'],[-25,-134,'barrel'],[28,-119,'wreck',1.4],[-35,-94,'wreck',1.7],[18,-86,'wood'],[24,-103,'wood'],[-21,-100,'barrel']])prop(...p);
 for(let i=0;i<63;i++){let r=rr(4,21);rock(rr(-385,385),rr(-385,385),r,r*rr(.52,2.4))}
 for(let i=0;i<100;i++)prop(rr(-346,346),rr(-346,346),pick(['barrel','barrel','wood','wreck','building']),rr(-1.7,1.7));
 if(duel){
  const sim=window.DuelSim,R=sim.radius,paint=new Batch();
  // The hard edge tracks the server circle exactly. Larger infield arrows
  // remain visible when the limit itself falls below the chase camera.
  const polar=(a,r,y=0)=>[sin(a)*r,y,cos(a)*r];
  const dash=(a,b,inset,outset,y,col)=>paint.quad(polar(a,inset,y),polar(b,inset,y),polar(b,outset,y),polar(a,outset,y),col);
  for(let i=0;i<192;i++){
   let a=TAU*i/192,da=TAU/192;
   dash(a,a+da,R-.85,R+.78,.04,0x483027);
   dash(a+.03*da,a+.74*da,R-.71,R+.64,.06,0xffad24);
   dash(a,a+da,R-1.58,R-1.37,.05,0xffce65);
   if(i%8===0)for(const side of [-1,1])for(let d of [5,7.3]){
    paint.quad(polar(a,R-d-.67,.054),polar(a+side*.035,R-d+1.28,.054),
     polar(a+side*.035,R-d+2.11,.054),polar(a,R-d+.22,.054),0xffb236);
   }
  }
  const posts=80,span=TAU/posts,rail=R+15;
  for(let i=0;i<posts;i++){
   const a=span*i,[x,,z]=polar(a,rail),b=block(x,z),s=sin(a),c=cos(a);
   b.box(x,.37,z,.82,.78,.84,iron,a);
   b.box(x,1.28,z,.32,2.6,.39,dark,a);
   glows.box(x,2.55,z,.35,.33,.4,0xffb327,a);
   for(const h of [.7,1.78])b.rod(polar(a,rail,h),polar(a+span,rail,h),.143,iron,4);
   if(i%2===0){
    const [ax,,az]=polar(a+span*.5,rail-.29);
    b.box(ax,1.18,az,7.2,1.5,.21,i%4?rust:dark,a+span*.5);
    for(let q=-2;q<=2;q++)b.box(ax+q*1.33*cos(a+span*.5)-s*.16,1.18,az-q*1.33*sin(a+span*.5)-c*.16,
     .58,1.36,.08,i%4?0xe2b17b:amber,a+span*.5,0,-.46);
   }
   if(i%5!==0)continue;
   b.rod([x,0,z],[x,9.45,z],.144,iron,6,.092);
   for(let j=0;j<3;j++)b.box(x,4.33+j*1.07,z,.28,.66,.27,amber,a);
   const pennant=(u,v)=>[x+c*u*4.1+s*.27*sin(u*8),9.18-v*2.06-.47*u+.24*sin(u*6),z-s*u*4.1+c*.27*sin(u*8)];
   for(let j=0;j<7;j++){
    const lo=j/7,hi=(j+1)/7;
    paint.quad(pennant(lo,0),pennant(hi,0),pennant(hi,1),pennant(lo,1),j===2?0xffde96:j===3?0x39292a:0xb54125);
   }
   if(i%10===0){
    b.box(x,7.07,z,2.48,1.05,.47,dark,a);
    for(let j=-1;j<=1;j++){
     const px=x+c*j*.76-s*.27,pz=z-s*j*.76-c*.27;
     glows.box(px,7.07,pz,.58,.67,.1,0xffe0a1,a);
    }
   }
  }
  root.add(paint.mesh(bulbs,false));
  // Outlying mesas and buildings are scenery only. DuelSim is the source
  // of truth for every collision volume inside the arena.
  obstacles.length=0;
  for(const {x,z,r,h} of sim.cover){
   obstacle(x,z,r,h,'rock');
   const b=block(x,z),band=(lo,hi,w,hex,w2=w)=>b.rod([x,lo,z],[x,hi,z],w,hex,32,w2);
   if(r>8||r===7){
    // Quarried sandstone cores bound by steel collars. Every ledge lies
    // inside the simulation radius, with the same profile for each pair.
    const ridges=[[0,.99,0x5a392e],[.08,1,0x84503a],[.21,.96,0xa56245],
     [.31,.99,0x733b2d],[.34,.975,0xb3734f],[.58,.945,0x8c4936],
     [.61,.998,0x683729],[.67,.973,0xb97552],[.86,.96,0x95563d],[.96,1,0xc48359],[1,.945,0xb06e49]];
    for(let i=1;i<ridges.length;i++){
     const [lo,w]=ridges[i-1],[hi,k,col]=ridges[i];
     b.rod([x,lo*h,z],[x,hi*h,z],r*w,col,22,r*k);
    }
    for(let u of [.21,.77])band(h*u,h*u+.29,r,dark);
    for(let i=0;i<12;i++){
     const a=TAU*i/12,s=sin(a),c=cos(a);
     b.box(x+s*(r-.11),h*.52,z+c*(r-.11),.37,h*.62,.19,iron,a);
     glows.box(x+s*(r-.048),h*.71,z+c*(r-.048),.29,.62,.097,0xffb345,a);
    }
    continue;
   }
   const body=(abs(x)+abs(z))%3<1.5?0x874330:0x6a6053;
   band(-.1,h*.12,r,iron);band(h*.12,h*.95,r*.968,body);
   band(h*.95,h-.025,r,dark);band(h-.025,h,r*.86,iron);
   for(const u of [.13,.41,.87])band(h*u,h*u+.14,r*.99,dark);
   band(h*.7,h*.84,r*.987,amber);
   const segments=32;
   for(let j=0;j<segments;j++){
    const a=TAU*(j+.5)/segments,s=sin(a),c=cos(a),U=x+s*r*.981,W=z+c*r*.981;
    const angle=.38,taper=h*.133;
    b.box(U,h*.767,W,r*.069,taper,.042,dark,a,0,angle);
    if(j%2)continue;
    b.box(x+s*r*.969,h*.4,z+c*r*.969,.18,h*.59,.17,iron,a);
    b.box(x+s*r*.971,h*.58,z+c*r*.971,r*.26,.44,.1,0x412e28,a);
    glows.box(x+s*r*.979,h*.58,z+c*r*.979,r*.18,.13,.095,0xffb74b,a);
   }
  }
 }
 if(gp){
  for(let i=0;i<route.length;i++){
   const {x,z,yaw:a}=route[i],y=height(x,z),b=block(x,z),c=cos(a),s=sin(a);
   for(let side of [-1,1]){
    let X=x+16*c*side,Z=z-16*s*side;
    b.box(X,y+4,Z,1.08,13,1.5,iron,a);b.box(X,y+2.4,Z,1.7,5.8,1.83,0xba5526,a);
    for(let k=0;k<4;k++)b.box(X,y+1+k*1.07,Z,1.75,.53,1.86,dark,a);
    glows.box(X,y+7.22,Z,1.12,4.4,1.52,0xffc341,a);
    b.rod([X,y+6,Z],[x+11*c*side,y+10,z-11*s*side],.43,iron,4);
    obstacle(X,Z,.95,12,'gate');
   }
   b.box(x,y+10.4,z,33.6,1.76,2.08,iron,a);
   for(let k=-15;k<=15;k++){
    if(!i&&abs(k)>4)b.box(x+k*c,y+10.42,z-k*s,.99,1.5,2.15,k%2?0xf3e1bc:dark,a);
    else if(abs(k)>4&&k%2)glows.box(x+k*c,y+10.4,z-k*s,.88,1.58,2.16,0xff9f26,a,0,Math.sign(k)*.53);
   }
   let label=document.createElement('canvas');label.width=512;label.height=192;
   let g=label.getContext('2d');g.fillStyle='#231f19';g.fillRect(0,0,512,192);g.strokeStyle='#f8a834';g.lineWidth=9;g.strokeRect(6,6,500,180);
   g.textAlign='center';g.textBaseline='middle';g.font='900 144px Arial';g.fillStyle='#ffd688';g.fillText(String(i+1).padStart(2,'0'),256,105);
   let tex=new T.CanvasTexture(label);tex.colorSpace=T.SRGBColorSpace;textures.push(tex);
   const sign=new T.Mesh(new T.PlaneGeometry(9,3.4),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));sign.position.set(x-s*1.13,y+10.45,z-c*1.13);sign.rotation.y=PI+a;root.add(sign);
  }
  for(let i=0;i<road.length;i++){
   const {x,z}=road[i],p=road[(i+239)%240],q=road[(i+1)%240],a=Math.atan2(q.x-p.x,q.z-p.z),b=block(x,z),s=sin(a),c=cos(a);
   if(i%24!==0)for(let k of [-14,14]){
    let X=x+k*c,Z=z-k*s,Y=height(X,Z),X2=q.x+k*c,Z2=q.z-k*s,Y2=height(X2,Z2);
    const t=(Y2-Y)/hypot(q.x-x,q.z-z);
    glows.box(X,Y+.16,Z,.49,.081,4.85,i%3===1?0x4b3123:0xffad3f,a,-Math.atan(t));
   }
   if(i%2===0&&i%24!==0)for(let k of [-17.9,17.9]){
    const X=x+k*c,Z=z-k*s,Y=height(X,Z);
    b.box(X,Y+.54,Z,.29,1.81,.36,dark,a);glows.box(X,Y+1.37,Z,.34,.4,.41,0xffaf25,a);
   }
   if(i%24===7){
    let X=x+10*c,Z=z-10*s;prop(X,Z,i%48===7?'barrel':'wood',a,true);
    if(i%48===7)prop(x+12*c,z-12*s,'barrel',a,true);
   }
   if(i%24===13||i%48===18){
    const ramp=i%48===18,y=height(x,z)+.15,tilt=ramp?-.21:Math.atan2(height(p.x,p.z)-height(q.x,q.z),hypot(p.x-q.x,p.z-q.z));
    (ramp?ramps:boosts).push({x,z,r:ramp?4.9:5.4,yaw:a});
    const width=ramp?10:11;
    b.box(x,y+(ramp?.76:0),z,width,.25,8.8,dark,a,tilt);
    for(let k of [-1,1])for(let j of [-2.65,-.1,2.45]){
     let u=width*.204*k,d=j;
     glows.box(x+u*c+d*s,y+(ramp?.95:.17)-sin(tilt)*j,z+d*c-u*s,width*.446,.1,.75,ramp?0xff9634:0x56e6ed,a+Math.sign(k)*.44,tilt,-tilt*Math.sign(k)*.43);
    }
   }
   if(i%6===3){
    let k=pick([-1,1])*rr(37,54);rock(x+c*k,z-s*k,rr(10,16),rr(13,37));
   }
  }
 }
 // Sandstone chips, clumps of desert grass and weathered roadside iron.
 const bits=new Batch();
 for(let i=0;i<1740;i++){
  const x=i<230?rr(-49,49):rr(-381,381),z=i<230?rr(-187,-87):rr(-380,380),y=height(x,z);
  if(duel&&hypot(x,z)<127)continue;
  if(gp&&road.some(p=>(p.x-x)**2+(p.z-z)**2<256))continue;
  const small=abs(x)<10&&z<0;
  if(!small)footprint(x,z,1.65,1.2,0,.17);
  if(rand()<.52){
   let w=small?rr(.075,.31):rr(.13,1.16);
   for(let j=0;j<3;j++){
    let X=x+rr(-2,2)*w,Z=z+rr(-2,2)*w,Y=height(X,Z),r=w*rr(.18,.67);
    const a=[X+r,Y-.09,Z-r],b=[X-r,Y-.1,Z-r*.85],c=[X-r*.25,Y-.1,Z+r],d=[X,Y+.64*r,Z],k=pick([0x85523b,0xbd895f,0x704334]);
    bits.tri(a,b,d,k);bits.tri(b,c,d,k,.91);bits.tri(c,a,d,k,.78);
   }
  }else if(!small){
   let h=rr(.22,1.04);
   for(let j=0;j<13;j++){
    let a=rr(0,TAU),l=h*rr(.26,1.21),u=sin(a),v=cos(a);
    bits.tri([x+u*.21,y-.14,z+v*.21],[x+u*l,y+h*rr(.38,1.22),z+v*l],[x-v*.13,y-.15,z+u*.13],pick([0x67422b,0x9f692e,0x865328,0xbe8c40]));
   }
  }
 }
 root.add(bits.mesh(simple,false));root.add(glows.mesh(bulbs,false));
 for(let b of blocks.values())if(b.p.length)root.add(b.mesh(propMat));
 blocks.clear();
 const dustGeo=new T.BufferGeometry(),dustP=new Float32Array(420*3),dustC=new Float32Array(420*3);
 for(let i=0;i<dustP.length;i+=3){
  dustP[i]=rr(-60,60);dustP[i+1]=rr(-10,18);dustP[i+2]=rr(-60,60);
  color(i%13===0?0xff6916:0xf0c38b).toArray(dustC,i);
 }
 dustGeo.setAttribute('position',new T.BufferAttribute(dustP,3));dustGeo.setAttribute('color',new T.BufferAttribute(dustC,3));
 const dust=new T.Points(dustGeo,new T.PointsMaterial({size:.076,opacity:.59,vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
 dust.frustumCulled=false;root.add(dust);
 const wisps=[];
 const mask=document.createElement('canvas');mask.width=128;mask.height=128;
 const bg=mask.getContext('2d'),grad=bg.createRadialGradient(64,64,0,64,64,63);
 grad.addColorStop(0,'rgba(255,255,255,.78)');grad.addColorStop(.57,'rgba(255,255,255,.22)');grad.addColorStop(1,'rgba(255,255,255,0)');
 bg.fillStyle=grad;bg.fillRect(0,0,128,128);const mist=new T.CanvasTexture(mask);textures.push(mist);
 const dustMat=new T.SpriteMaterial({map:mist,color:0xffcc91,transparent:true,opacity:.26,depthWrite:false});
 for(let i=0;i<34;i++){
  let w=new T.Sprite(dustMat);w.scale.set(rr(24,67),rr(2.5,9),1);w.position.set(rr(-260,260),1,rr(-254,254));root.add(w);wisps.push(w);
 }
 const smokeCount=18,ashGeo=new T.BufferGeometry(),plumePos=new Float32Array(stacks.length*smokeCount*3),plumeAge=new Float32Array(stacks.length*smokeCount);
 ashGeo.setAttribute('position',new T.BufferAttribute(plumePos,3));
 ashGeo.setAttribute('life',new T.BufferAttribute(plumeAge,1));
 const ashMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{field:{value:noise},pixel:{value:innerHeight}},
  vertexShader:`
   attribute float life;
   varying float f;
   varying float atten;
   uniform float pixel;
   void main(){
    f=life;
    vec4 mv=modelViewMatrix*vec4(position,1.);
    atten=1.-smoothstep(100.,360.,-mv.z);
    gl_PointSize=min(270.,(3.9+f*18.)*pixel/max(1.,-mv.z));
    gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader:`
   varying float f;
   varying float atten;
   uniform sampler2D field;
   void main(){
    vec2 p=gl_PointCoord-.5;
    float n=texture2D(field,p*.45+f*.43).b;
    float k=1.-smoothstep(.08,.5,length(p)+.22*(n-.5));
    float a=.225*k*atten*(1.-f)*smoothstep(0.,.1,f);
    gl_FragColor=vec4(mix(vec3(.18,.12,.13),vec3(.44,.29,.23),f),a);
   }`
 });
 const ash=new T.Points(ashGeo,ashMat);ash.frustumCulled=false;root.add(ash);
 const fwd=new V();
 function update(dt,time,camera){
  const p=camera.position;
  for(const t of tiles)t.geo.index=abs(t.x-p.x)<122&&abs(t.z-p.z)<122?t.fine:coarse;
  camera.getWorldDirection(fwd);
  let x=Math.round(p.x+fwd.x*21),z=Math.round(p.z+fwd.z*21);
  sun.target.position.set(x,height(x,z),z);sun.position.copy(sun.target.position).addScaledVector(sunDir,210);
  sk.material.uniforms.clock.value=time;
  dust.position.copy(p);
  ashMat.uniforms.pixel.value=innerHeight;
  for(let i=0;i<stacks.length;i++){
   let st=stacks[i];
   for(let j=0;j<smokeCount;j++){
    let k=i*smokeCount+j,t=(time*.102+j/smokeCount+i*.345)%1;
    plumeAge[k]=st.o.dead?1:t;
    plumePos[k*3]=st.x+t*t*26+sin(j*1.4)*t*2.4;
    plumePos[k*3+1]=st.y+16*t+(sin(i+j)+cos(j*.72))*t;
    plumePos[k*3+2]=st.z+sin(i+j*3)*t*4;
   }
  }
  ashGeo.attributes.life.needsUpdate=ashGeo.attributes.position.needsUpdate=true;
  for(let i=0;i<dustP.length;i+=3){
   dustP[i]+=dt*(2+i%7);if(dustP[i]>60)dustP[i]-=120;
   dustP[i+1]+=dt*.57*sin(time+i);
  }
  dustGeo.attributes.position.needsUpdate=true;
  for(let w of wisps){
   let q=w.position;q.x+=dt*4.63;
   if(q.x-p.x>260)q.x-=520;if(q.x-p.x< -260)q.x+=520;
   if(q.z-p.z>260)q.z-=520;if(q.z-p.z< -260)q.z+=520;
   q.y=height(q.x,q.z)+.9;
  }
 }
 function dispose(){
  for(const t of tiles)t.geo.index=t.fine;
  scene.remove(root);scene.fog=oldFog;scene.background=oldBG;
  const materials=new Set([bulbs,groundMat,simple,propMat]);
  root.traverse(o=>{if(o.geometry&&!o.isSprite)o.geometry.dispose();if(o.material)materials.add(o.material)});
  for(let m of materials)m.dispose();textures.forEach(t=>t.dispose());sun.shadow.dispose();
 }
 return {height,obstacles,route,road,boosts,ramps,update,dispose};
}
return {create};
})();
