let renderer,game,lastFrame=0,touchUI=matchMedia('(pointer:coarse)').matches;
// Phones and tablets play sideways only. A touch laptop keeps working in a tall
// window because its main pointer is still a mouse or trackpad.
const upright=matchMedia('(pointer:coarse) and (orientation:portrait)');
async function goFullscreen(){
 try{
  if(!document.fullscreenElement)await document.documentElement.requestFullscreen({navigationUI:'hide'});
  // Android also turns the picture here when the phone's own rotation lock is on.
  await screen.orientation?.lock?.('landscape')
 }catch{/* Not supported here: the player can still turn the device by hand. */}
}
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,profile.quality?(touchUI?1.4:1.65):.85));renderer.setSize(innerWidth,innerHeight,false);
 renderer.shadowMap.enabled=!!profile.quality;
 if(game){game.camera.aspect=innerWidth/innerHeight;game.camera.updateProjectionMatrix();if(!UI.showing)game.render(0)}
}
function newRound(mode='ffa',boss=0){
 if(mode!=='duel')DuelClient.disconnect();
 ctrl.clear();if(game)game.dispose();
 game=new Round(renderer,mode,boss);UI.setUp(game);UI.open('');lastFrame=performance.now();save()
}
function activate(){
 if(!game||game.ended||UI.page||upright.matches)return false;
 AudioFX.init();game.started=true;return true
}
function setAim(x,y){ctrl.mx=clamp(x/innerWidth,0,1);ctrl.my=clamp(y/innerHeight,.035,.965);ctrl.wasAim=true}
function controls(){
 document.body.classList.toggle('touch',touchUI);
 window.addEventListener('pointerdown',e=>{
  AudioFX.init();if(e.pointerType==='touch'&&!touchUI){touchUI=true;document.body.classList.add('touch')}
 },true);
 addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||!game||Account.busy)return;
  if(UI.page==='account'&&e.code!=='Escape')return;
  if(e.target.tagName==='INPUT'&&e.code!=='Escape')return;
  let k=e.code;if(['Space','Tab','ShiftLeft','ShiftRight'].includes(k)&&!UI.page)e.preventDefault();
  if(e.repeat)return;
  if(k==='Escape'){if(UI.page)UI.action('back');else UI.open('pause');return}
  if(k==='KeyG'||k==='KeyM'||k==='KeyP'){
   if(game.mode==='duel'||UI.page==='waiting')return;
   let page=k==='KeyG'?'garage':k==='KeyM'?'modes':'online';if(UI.page===page)UI.action('back');else UI.open(page);return
  }
  if(UI.page||!['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','Space','KeyC','KeyQ','KeyE'].includes(k))return;
  if(!activate())return;ctrl.keys[k]=true;
  if(k==='KeyQ')game.useGadget();if(k==='KeyE')game.fire(game.player,true,game.lock)
 });
 addEventListener('keyup',e=>{delete ctrl.keys[e.code]});
 const scene=$('world');let touchAim=null,lastX,lastY;
 const grabAim=e=>{touchAim=e.pointerId;lastX=e.clientX;lastY=e.clientY};
 const dragAim=e=>{
  if(e.pointerId!==touchAim)return;
  setAim(ctrl.mx*innerWidth+(e.clientX-lastX)*1.18,ctrl.my*innerHeight+(e.clientY-lastY)*1.18);lastX=e.clientX;lastY=e.clientY
 };
 scene.oncontextmenu=e=>e.preventDefault();
 scene.onpointerdown=e=>{
  if(!activate())return;scene.setPointerCapture(e.pointerId);
  if(e.pointerType==='touch'){grabAim(e);return}
  setAim(e.clientX,e.clientY);game.aim();if(e.button===0){ctrl.fire=true;game.fire(game.player)}if(e.button===2){ctrl.alt=true;game.fire(game.player,true,game.lock)}
 };
 scene.onpointermove=e=>{
  if(UI.page||!game)return;
  if(e.pointerType==='touch')dragAim(e);else setAim(e.clientX,e.clientY)
 };
 scene.onpointerup=scene.onpointercancel=e=>{if(e.pointerId===touchAim)touchAim=null;if(e.pointerType!=='touch'){ctrl.fire=!!(e.buttons&1);ctrl.alt=!!(e.buttons&2)}};
 scene.onwheel=e=>{ctrl.zoom=clamp(ctrl.zoom+e.deltaY*.0008,.91,1.48)};
 let stick=$('joystick');
 function joystick(e){
  let box=stick.getBoundingClientRect(),r=box.width*.37,reach=box.width*.31,dx=e.clientX-box.left-box.width/2,dy=e.clientY-box.top-box.height/2,d=Math.max(r,hyp(dx,dy));
  ctrl.stick.x=dx/d;ctrl.stick.y=dy/d;stick.firstElementChild.style.transform='translate('+ctrl.stick.x*reach+'px,'+ctrl.stick.y*reach+'px)'
 }
 stick.onpointerdown=e=>{if(activate()){stick.setPointerCapture(e.pointerId);joystick(e)}};
 stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))joystick(e)};
 stick.onpointerup=stick.onpointercancel=()=>{ctrl.stick={x:0,y:0};stick.firstElementChild.style.transform=''};
 for(let [id,fn] of Object.entries({
  shoot:v=>{ctrl.fire=v;if(v)game.fire(game.player)},special:v=>{if(v)game.fire(game.player,true,game.lock)},gadget:v=>{if(v)game.useGadget()},boost:v=>ctrl.keys.ShiftLeft=v,brake:v=>ctrl.keys.Space=v,reverse:v=>ctrl.rear=v
 })){
  let el=$(id);el.onpointerdown=e=>{e.preventDefault();if(activate()){el.setPointerCapture(e.pointerId);fn(true)}};el.onpointercancel=el.onpointerup=()=>fn(false);
  el.onkeydown=e=>{if(e.key==='Enter')fn(true)};el.onkeyup=()=>fn(false)
 }
 // The thumb that holds the fire button can slide to keep aiming.
 $('shoot').addEventListener('pointerdown',grabAim);$('shoot').addEventListener('pointermove',e=>{if(ctrl.fire)dragAim(e)});
 window.addEventListener('contextmenu',e=>e.preventDefault());
 const blur=()=>{ctrl.clear();save();if(game?.started&&!game.ended&&!UI.page&&game.mode!=='duel')UI.open('pause');AudioFX.update(.05,0,0,false)};
 addEventListener('blur',blur);document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()});
 addEventListener('resize',resize);addEventListener('pagehide',save);
 $('rotateButton').hidden=!document.documentElement.requestFullscreen||!screen.orientation?.lock;
 $('rotateButton').onclick=goFullscreen;
 upright.addEventListener('change',()=>{
  if(upright.matches){document.activeElement?.blur();blur()}
  // iOS reports the new window size a moment after the turn.
  resize();setTimeout(resize,300)
 })
}
function frame(now){
 let dt=clamp((now-lastFrame)/1000,.001,.095);lastFrame=now;
 if(game.mode==='duel'&&!game.ended){
  DuelClient.tick(game,dt);
  if(!upright.matches)game.render(dt)
 }else if(upright.matches){/* The rotate screen covers the game, so nothing moves. */
 }else if(!UI.page){
  let n=Math.ceil(dt/.022);for(let j=0;j<n&&!UI.page;j++)game.tick(dt/n);
  if(!UI.page)game.render(dt)
 }else if(UI.showing)Showroom.draw(dt);
 AudioFX.update(dt,game.player.speed,game.player.input.throttle,!UI.page&&!upright.matches&&!game.ended&&game.started&&!game.player.dead);
 requestAnimationFrame(frame)
}
async function boot(){
 try{
  renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,powerPreference:'high-performance',alpha:false});
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.type=T.PCFSoftShadowMap;
  UI.boot();await Account.boot();controls();resize();contracts();AudioFX.set(profile.vol,profile.mute);newRound();
  $('loading').hidden=true;DuelClient.checkInvite();Account.checkLink();requestAnimationFrame(frame)
 }catch(e){
  console.error(e);$('loading').querySelector('div').textContent='Unable to start. Enable WebGL and reopen the file. '+e.message
 }
}
requestAnimationFrame(()=>requestAnimationFrame(boot));
