const DuelClient = {
 socket:null, inputLoop:null, countdown:0, code:'', invite:'', error:'', result:null,
 checkInvite(){
  const code=new URL(location.href).searchParams.get('room')?.toUpperCase();
  if(!code||!/^[A-Z0-9]{6}$/.test(code))return;
  this.invite=code;history.replaceState({},'',location.pathname);UI.open('online')
 },
 disconnect(){
  clearInterval(this.inputLoop);clearTimeout(this.dialTimer);clearTimeout(this.resultTimer);
  const socket=this.socket;this.socket=null;
  if(socket){socket.onmessage=socket.onclose=socket.onerror=socket.onopen=null;socket.close()}
  this.snap=null;this.code='';this.tapped=false
 },
 connect(type,code){
  this.disconnect();this.error='';this.method=type;this.pending=true;this.startedAt=performance.now();
  UI.open('waiting');
  const url=new URL('/play',location.href);url.protocol=location.protocol==='https:'?'wss:':'ws:';
  const socket=this.socket=new WebSocket(url);
  this.dialTimer=setTimeout(()=>this.fail('The server took too long to respond. Try again.'),12000);
  socket.onopen=()=>socket.send(JSON.stringify({type,code,paint:profile.paint}));
  socket.onmessage=event=>{
   if(socket!==this.socket)return;
   const msg=JSON.parse(event.data);clearTimeout(this.dialTimer);
   if(msg.type==='error'){this.fail(msg.message);return}
   if(msg.type==='waiting'){this.pending=false;this.code=msg.code||'';UI.paintPage();return}
   if(msg.type==='start'){
    this.slot=msg.slot;this.paints=msg.paints;this.countdown=msg.countdown;this.result=null;
    this.snap=DuelSim.create();this.lastState=performance.now();this.lastEvent=-1;
    newRound('duel');this.inputLoop=setInterval(()=>this.input(),1000/24);this.input();AudioFX.play('ready');return
   }
   if(msg.type==='state'||msg.type==='end'){
    this.snap=msg.state;this.lastState=performance.now();
    if(this.countdown>0&&msg.countdown===0){AudioFX.play('ready');game.toast('WEAPONS LIVE')}
    this.countdown=msg.countdown||0;
    for(let e of msg.state.events)if(e.id>this.lastEvent){this.lastEvent=e.id;this.effect(game,e)}
    if(msg.type==='end')this.end(msg.winner,msg.reason)
   }
  };
  socket.onerror=()=>this.fail('Server unavailable. Check your connection and try again.');
  socket.onclose=()=>{if(this.socket===socket)this.fail('Connection lost. Rejoin the arena to play again.')}
 },
 fail(message){
  if(game.mode==='duel'&&!game.ended&&UI.page!=='waiting')return this.end(-1,'lost');
  this.disconnect();this.error=message;UI.open('online')
 },
 spawn(g){
  g.type=0;g.started=true;
  for(let i=0;i<2;i++){
   const b=this.snap.tanks[i],local=i===this.slot;
   const t=g.spawn(0,b.x,b.z,b.yaw,i,local?'You':'Rival',local);
   t.stats=statsFor(0,false);t.hp=t.maxHp=240;t.magLength=1.95;
  }
  g.fire=(_t,special=false)=>{if(!special&&!this.countdown){this.tapped=true;this.input()}};
  g.useGadget=()=>{};
 },
 input(){
  if(this.socket?.readyState!==WebSocket.OPEN||game.mode!=='duel'||game.ended||this.result)return;
  const p=game.player,k=ctrl.keys;
  const throttle=clamp(+!!k.KeyW-+!!k.KeyS-ctrl.stick.y,-1,1);
  const steer=clamp(+!!k.KeyA-+!!k.KeyD-ctrl.stick.x,-1,1);
  const paused=!!UI.page||document.hidden||upright.matches;
  p.input.throttle=paused?0:throttle;
  const msg={type:'input',throttle:p.input.throttle,steer:paused?0:steer,
   brake:paused||!!k.Space,boost:!!(k.ShiftLeft||k.ShiftRight),
   aimYaw:p.aimYaw,aimPitch:p.aimPitch,fire:!paused&&(this.tapped||ctrl.fire)};
  this.tapped=false;
  if(this.socket.bufferedAmount<8192)this.socket.send(JSON.stringify(msg))
 },
 effect(g,e){
  const {x,y,z,kind}=e,me=e.owner===this.slot;
  if(kind==='fire'){
   g.effects.flash(x,y,z,360);g.effects.cloudAt(x,y,z,0,0,0,4.5,.14,0xffb036,3,true,0,-.55);
   g.fx('spark',x,y,z,0xffb036,.63);g.fx('smoke',x,y,z,0xb3997b,.65);g.sound('cannon',x,z);
   if(me)g.kick(x,z,.33)
  }else if(kind==='kill'){
   g.fx('explosion',x,y,z,null,2.05);if(me)g.kills=1
  }else if(kind==='bounce'){
   g.fx('spark',x,y,z);g.sound('ricochet',x,z);if(me)g.toast('RICOCHET')
  }else if(kind==='hit'){
   g.fx('spark',x,y,z);g.fx('explosion',x,y,z,null,.62);g.sound('impact',x,z);
   if(me){
    g.hit=.2;g.damage+=e.damage;
    g.floaters.push({x,y:y+2,z,life:.86,text:String(e.damage)})
   }else{
    const a=g.tanks[e.owner],p=g.player;g.danger=.5;
    g.indicators.push({angle:Math.atan2(a.x-p.x,a.z-p.z),life:1.2})
   }
  }else if(kind==='impact')g.fx('explosion',x,y,z,null,.61)
 },
 tick(g,dt){
  const state=this.snap;if(!state)return;
  const lag=(performance.now()-this.lastState)/1000;
  if(lag>10&&!this.result){this.end(-1,'lost');return}
  g.time=state.time;g.age+=dt;g.shake*=Math.exp(-6.5*dt);
  for(let k of ['danger','hit','messageTime'])g[k]=Math.max(0,(g[k]||0)-dt);
  for(const list of [g.floaters,g.indicators])for(let i=list.length-1;i>=0;i--)if((list[i].life-=dt)<=0)list.splice(i,1);
  const lookAhead=clamp(lag,0,.08);
  for(let i=0;i<2;i++){
   const t=g.tanks[i],b=state.tanks[i],mine=this.slot===i,k=b.dead?1:1-Math.exp(-dt*(mine?34:22));
   t.x=mix(t.x,b.x+lookAhead*b.vx,k);t.z=mix(t.z,b.z+lookAhead*b.vz,k);
   for(let key of ['yaw','turretYaw'])t[key]+=delta(t[key],b[key])*k;
   for(let key of ['pitch','vx','vz','speed','turn','travel','recoil','hp','dead','ammo','boost','turbo','track','engine'])t[key]=b[key];
   t.reload=Math.max(0,b.reload-lookAhead);t.magTime=Math.max(0,b.magTime-lookAhead);
   if(mine&&t.magTime&&t.magTime<.52&&!g.clatter){AudioFX.play('reload');g.clatter=true}
   if(!t.magTime&&mine)g.clatter=false;
   g.sync(t,dt);g.effects.track(t);
   if(abs(t.speed)>1&&Math.random()<dt*22)g.fx('dust',t.x-sin(t.yaw)*3,.3,t.z-cos(t.yaw)*3,null,1.1);
   if(t.hp<105&&Math.random()<dt*12)g.fx('smoke',t.x,2,t.z,0x282626,.93);
   if(t.hp<55)g.fx('fire',t.x,2,t.z,null,1.1);
   if(t.turbo)for(let nozzle of t.model.userData.exhausts){let v=nozzle.getWorldPosition(vec());g.fx('fire',v.x,v.y,v.z,0x87dbff,.6)}
  }
  g.shots=state.shots.map(s=>({...s,owner:g.tanks[s.owner],x:s.x+s.vx*lookAhead,y:s.y+s.vy*lookAhead,z:s.z+s.vz*lookAhead}));
  for(let s of g.shots)g.effects.cloudAt(s.x,s.y,s.z,0,0,0,.9,.12,s.owner===g.player?0xffdc81:0xff4527,2,true);
  g.cameraStep(dt);g.aim()
 },
 hud(g){
  const remain=Math.ceil(Math.max(0,DuelSim.duration-g.time)),rival=g.tanks[1-this.slot];
  const detail=performance.now()-this.lastState>1100&&!this.result?'CONNECTION UNSTABLE':this.countdown>0?'GUNS READY IN '+Math.ceil(this.countdown):'RIVAL  /  '+rival.hp+' HP';
  return {label:'ONLINE  1V1',value:pad(Math.floor(remain/60))+':'+pad(remain%60),detail,target:rival}
 },
 end(winner,reason){
  if(this.result)return;
  if(Account.username)Account.checkSession();
  const won=winner===this.slot,draw=winner<0;
  const heading=reason==='lost'?'Disconnected':draw?'Draw':won?'Victory':'Defeat';
  const details={lost:'The connection to the arena was lost.',time:'The tank with more armor remaining won.',draw:'Both tanks finished with equal armor.',destroyed:won?'Enemy tank destroyed.':'Your tank was destroyed.',disconnect:'Your opponent left the match.',forfeit:'You left the match.'};
  this.result={heading,detail:details[reason],won};
  const final=this.snap;this.disconnect();this.snap=final;this.lastState=performance.now();
  ctrl.clear();
  const finish=()=>{game.ended=true;UI.open('duelResult')};
  if(reason==='destroyed'||reason==='draw')this.resultTimer=setTimeout(finish,950);else finish()
 }
};

Object.assign(DuelClient,{
 panel(page){
  let heading='Online duel',label='Multiplayer  /  1v1',body='',closable=true;
  if(page==='online'){
   body=`<p>Two Iron Fangs. Three minutes. Destroy your rival or finish with more armor. Both tanks use the same cannon and turbo, with no upgrades or gadgets.</p>
    <div class="buttons">${btn('queue','Find opponent','duel','go')}</div>
    <div class="ruleLine"><span>Private match</span></div>
    <div class="buttons">${btn('create','Create room','shield')}
    <div class="joinRow"><input id="joinCode" placeholder="Room code" autocomplete="off" spellcheck="false" autocapitalize="characters" maxlength="6" aria-label="Six-character room code">${btn('join','Join room','play')}</div></div>
    <p id="duelError" role="alert"></p><div class="arenaInfo" id="arenaInfo">Checking arena…</div>`;
  }
  if(page==='waiting'){
   heading=this.pending?'Connecting':this.code?'Private room':'Finding rival';
   label=this.code?'Invite a player':'Online duel  /  1v1';
   body=this.pending?'<p>Connecting to the arena…</p>':this.code?
    `<p>Send your friend this code or the invite link. The duel starts when they join.</p>
     <div id="roomCode">${this.code}</div>
     <div class="buttons">${btn('copy','Copy invite link','shield','go')}</div><div id="inviteNotice" role="status"></div>`:
    `<p>Waiting for a second player to join the public queue. Matchmaking stops after three minutes.</p>`;
   body+='<div class="searchBar"></div>'+btn('back','Cancel','','fill')
  }
  if(page==='leave'){
   heading='Match menu';body=`<p>The duel continues while this menu is open. Leaving gives your opponent the win.</p>
    <div class="buttons">${btn('back','Return to battle','play','go')}${btn('toggleSound',profile.mute?'Enable sound':'Mute sound',profile.mute?'mute':'sound')}${btn('forfeit','Forfeit duel','close')}</div>`
  }
  if(page==='duelResult'){
   heading=this.result.heading;closable=false;
   body=`<p>${this.result.detail}</p><div class="totals"><div><b>${Math.round(game.damage)}</b>Damage</div><div><b>${game.player.hp}</b>Armor</div><div><b>${pad(Math.floor(game.time/60))}:${pad(Math.floor(game.time%60))}</b>Time</div></div>
   <div class="buttons">${btn('online','Online lobby','duel','go')}${btn('solo','Back to solo','tank')}</div>`
  }
  html('menu',`<div class="panel arenaPanel">${closable?'<button class="iconBtn close" data-do="back" aria-label="Close">'+icon('close')+'</button>':''}
   <div class="eyebrow">${icon('duel')}${label}</div><h1>${heading}</h1>${body}</div>`);
  if(page==='online'){
   const input=$('joinCode');input.value=this.invite;txt('duelError',this.error);
   input.oninput=()=>{input.value=input.value.toUpperCase().replace(/[^A-Z0-9]/g,'')};
   input.onkeydown=e=>{if(e.key==='Enter'){AudioFX.init();this.action('join')}};
   const el=$('arenaInfo');
   fetch('/api/arena',{cache:'no-store'}).then(res=>res.json()).then(data=>{
    el.textContent=data.queued+' in queue  /  '+data.matches+' live '+(data.matches===1?'duel':'duels')
   }).catch(()=>{el.textContent='Unable to reach the arena'})
  }
 },
 action(op){
  if(op==='solo'){newRound();return true}
  if(op==='online'){this.error='';this.invite='';UI.open('online');return true}
  if(op==='join'){
   const code=$('joinCode').value.toUpperCase().trim();
   if(!/^[A-Z0-9]{6}$/.test(code)){txt('duelError','Enter the six-character code from the room host.');return true}
   this.invite=code;this.connect('join',code);return true
  }
  if(op==='queue'||op==='create'){this.connect(op);return true}
  if(op==='copy'){
   const url=new URL(location.pathname,location.origin);url.searchParams.set('room',this.code);
   const notice=$('inviteNotice');
   const fallback=()=>{notice.innerHTML='<input aria-label="Invitation link" readonly>';let field=notice.firstChild;field.value=url.href;field.select()};
   if(navigator.clipboard?.writeText)navigator.clipboard.writeText(url.href).then(()=>notice.textContent='Invite link copied.').catch(fallback);else fallback();
   return true
  }
  if(op==='toggleSound'){profile.mute=!profile.mute;AudioFX.set(profile.vol,profile.mute);save();UI.paintPage();return true}
  if(op==='forfeit'){this.end(1-this.slot,'forfeit');return true}
  if(op==='back'){
   if(UI.page==='waiting'){this.disconnect();UI.open('online');return true}
   if(UI.page==='duelResult'){newRound();return true}
   if(UI.page==='online'){this.error='';this.invite='';UI.open('');return true}
  }
  return false
 }
});
