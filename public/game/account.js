'use strict';

// The cookie belongs to the browser. The username and revision identify which
// save this tab is allowed to update, even if another tab changes the cookie.
const Account = {
 username:'', revision:0, synced:'', state:'guest', busy:false, registering:false,
 pending:'', writing:null, retryTimer:null,
 duel:{wins:0,losses:0,draws:0},

 async request(route, body, timeout=10000){
  let response, data;
  try{
   response=await fetch('/api/'+route,{
    method:body===undefined?'GET':route==='progress'?'PUT':'POST',
    headers:body===undefined?{}:{'Content-Type':'application/json'},
    body:JSON.stringify(body),cache:'no-store',credentials:'same-origin',
    keepalive:route==='progress',signal:AbortSignal.timeout(timeout)
   });
   data=await response.json()
  }catch{
   throw new Error('Server unavailable. Check your connection and try again.')
  }
  if(!response.ok)throw Object.assign(new Error(data.error||'Please try again.'),{status:response.status});
  return data
 },

 async boot(){
  try{this.use(await this.request('session',undefined,5000))}
  catch{this.status('guest','Could not check your account. Playing as a local guest.')}
  addEventListener('online',()=>{if(this.state==='offline')this.save()});
  addEventListener('pageshow',e=>{if(e.persisted&&this.username)this.checkSession()});
  document.addEventListener('visibilitychange',()=>{
   if(!document.hidden&&this.username&&this.state==='saved')this.checkSession()
  })
 },

 async checkSession(){
  const name=this.username,version=this.revision;
  try{
   const data=await this.request('session');
   if(name&&this.username===name&&data.user?.username===name)this.showRecord(data.duel);
   if(this.busy||this.state!=='saved'||this.username!==name||version!==this.revision)return;
   if(data.user?.username!==name||version!==data.revision)this.status(data.user?'conflict':'expired')
  }catch{/* A later write will retry if the connection is still down. */}
 },

 use(data){
  clearTimeout(this.retryTimer);
  this.username=data.user?.username||'';
  this.showRecord(data.duel);
  this.revision=data.revision??0;
  this.pending='';
  // Existing game systems keep references to this object across rounds.
  for(const k of Object.keys(profile))delete profile[k];
  Object.assign(profile,defaultProfile(),this.username?data.progress:loadGuest());
  this.synced=JSON.stringify(profile);
  this.status(this.username?'saved':'guest')
 },

 showRecord(duel){
  this.duel=duel||{wins:0,losses:0,draws:0};
  if(!$('duelRecord'))return;
  for(const field of ['wins','draws','losses'])txt('duel-'+field,this.duel[field].toLocaleString('en-US'))
 },

 status(state,message=''){
  const changed=state!==this.state;
  this.state=state;
  const descriptions={
   guest:'Guest progress is stored in this browser.',
   saved:'Saved to server',saving:'Saving to server…',
   offline:'Save pending. Retrying when connected.',
   conflict:'The account or save changed in another tab or device. Reload to use the server copy and discard unsynced changes here.',
   expired:'Your session expired. Sign in again to sync your changes.'
  };
  this.message=message||descriptions[state];
  if(changed&&typeof game!=='undefined'&&game){
   if(state==='expired')game.toast('SESSION EXPIRED  /  SIGN IN AGAIN');
   if(state==='conflict')game.toast('SAVE CHANGED  /  CHECK YOUR ACCOUNT');
   if(state==='offline')game.toast('SAVE PENDING  /  RECONNECTING')
  }
  const button=$('accountButton');
  button.dataset.sync=state;
  button.title=(this.username||'Sign in or register')+' · '+this.message;
  button.setAttribute('aria-label',button.title);
  txt('accountLabel',this.username||'Sign in');
  if($('syncStatus')){
   txt('syncStatus',this.message);
   $('syncStatus').dataset.sync=state;
   $('retrySave').hidden=state!=='offline';
   $('reloadSave').hidden=state!=='conflict';
   $('renewSession').hidden=state!=='expired';
   $('signOut').hidden=state==='expired'||state==='conflict'
  }
 },

 save(){
  if(!this.username||['expired','conflict'].includes(this.state))return;
  this.pending=JSON.stringify(profile);
  if(this.writing)return this.writing;
  clearTimeout(this.retryTimer);
  if(this.pending===this.synced){this.pending='';if(this.state!=='saved')this.status('saved');return}
  this.writing=this.flush().finally(()=>{this.writing=null});
  return this.writing
 },

 async flush(){
  this.status('saving');
  try{
   while(this.pending){
    const snapshot=this.pending;
    this.pending='';
    if(snapshot===this.synced)continue;
    const result=await this.request('progress',{
     username:this.username,revision:this.revision,progress:JSON.parse(snapshot)
    });
    this.synced=snapshot;
    this.revision=result.revision
   }
   this.status('saved')
  }catch(e){
   if(e.status===409)this.status('conflict');
   else if(e.status===401)this.status('expired');
   else{
    this.status('offline',e.status===400?e.message:'');
    this.retryTimer=setTimeout(()=>this.save(),10000)
   }
  }
 },

 panel(renew=false){
  const signed=this.username&&!renew,register=this.registering&&!signed&&!renew;
  const heading=signed?'My account':register?'Register':'Sign in';
  const switchTab=register?btn('login-tab','Sign in'):btn('register-tab','Register');
  const body=signed?`
   <div class="pilotName">${icon('user')}<b id="playerName"></b></div>
   <div class="saveStats">
    <div>${icon('scrap')}<div><strong>${profile.scrap.toLocaleString('en-US')}</strong> Scrap</div></div>
    <div>${icon('titan')}<div><strong>${profile.wins.toLocaleString('en-US')}</strong> Solo wins</div></div>
   </div>
   <h3 class="recordHeading">${icon('duel')} 1v1 record</h3>
   <div id="duelRecord">
    <div><strong id="duel-wins"></strong>Wins</div>
    <div><strong id="duel-draws"></strong>Draws</div>
    <div><strong id="duel-losses"></strong>Losses</div>
   </div>
   <p id="syncStatus" role="status"></p>
   <div class="buttons">
    <button id="retrySave" data-do="retry-save" class="go">Retry save</button>
    <button id="reloadSave" data-do="reload-save" class="go">Reload server save</button>
    <button id="renewSession" data-do="renew-session" class="go">Sign in again</button>
    <button id="signOut" data-do="logout">Sign out</button>
   </div>`:`
   <p>${renew?'Sign in to resume saving your current progress.':register?
    'Keep your garage, scrap and daily contracts across devices.':
    'Load your garage and progress from the server.'}</p>
   <form id="accountForm" method="post">
    <label>Username
     <input type="text" name="username" autocomplete="username" autocapitalize="off" spellcheck="false"
      minlength="3" maxlength="24" pattern="[A-Za-z0-9_]{3,24}" required ${renew?'readonly':''}
      placeholder="${register?'3–24 letters, numbers or _':'Your username'}">
    </label>
    <label>Password
     <input type="password" name="password" autocomplete="${register?'new-password':'current-password'}"
      minlength="8" maxlength="128" required placeholder="${register?'At least 8 characters':'Your password'}">
    </label>
    ${register?`<label>Confirm password
     <input type="password" name="confirm" autocomplete="new-password" minlength="8" maxlength="128" required placeholder="Repeat your password">
    </label>
    <label class="copyGuest"><input type="checkbox" name="copy" checked>
     Copy guest progress (${profile.scrap.toLocaleString('en-US')} scrap)</label>`:''}
    ${game.started&&!renew?'<p class="roundWarning">Switching profiles restarts this round.</p>':''}
    <button class="go" type="submit">${icon('user')}${register?'Create account':'Sign in'}</button>
   </form>
   ${renew?'':`<div class="switchAccount">${register?'Already registered?':'New to Steel Raiders?'}${switchTab}</div>`}`;
  html('menu',`<section class="panel accountPanel" aria-labelledby="accountTitle">
    <button data-do="back" class="close iconBtn" aria-label="Close">${icon('close')}</button>
    <div class="eyebrow">${icon('badge')} Player profile</div>
    <h1 id="accountTitle">${heading}</h1>${body}
    <div id="accountError" role="alert"></div>
   </section>`);
  if(signed){
   txt('playerName',this.username);
   this.showRecord(this.duel);
   if(this.state==='saved')this.checkSession();
   this.status(this.state,this.message);
   if(game.started)$('signOut').textContent='Sign out & restart round';
   return
  }
  const form=$('accountForm');
  if(renew)form.elements.username.value=this.username;
  if(!touchUI)form.elements[renew?'password':'username'].focus();
  form.onsubmit=e=>{
   e.preventDefault();
   const {username,password,confirm,copy}=form.elements;
   if(register&&password.value!==confirm.value){txt('accountError','Passwords do not match.');confirm.focus();return}
   this.run(async()=>{
    const payload={username:username.value.trim(),password:password.value};
    if(register&&copy.checked)payload.progress=profile;
    const data=await this.request(register?'register':'login',payload);
    if(renew){
     if(data.user.username!==this.username||data.revision!==this.revision){
      this.status('conflict');this.panel();return
     }
     this.status('saving');await this.save();this.panel();return
    }
    this.switchTo(data)
   })
  }
 },

 switchTo(data){
  this.use(data);this.registering=false;
  contracts();AudioFX.set(profile.vol,profile.mute);resize();
  newRound(game.mode,game.boss);
  game.toast(this.username?'SIGNED IN  /  '+this.username:'PLAYING AS GUEST')
 },

 async run(task){
  if(this.busy)return;
  this.busy=true;
  const panel=document.querySelector('.accountPanel');
  panel.setAttribute('aria-busy','true');
  for(const b of panel.querySelectorAll('button'))b.disabled=true;
  txt('accountError','');
  try{await task()}
  catch(e){if($('accountError'))txt('accountError',e.message)}
  finally{
   this.busy=false;
   panel.removeAttribute('aria-busy');
   for(const b of panel.querySelectorAll('button'))b.disabled=false
  }
 },

 action(op){
  if(this.busy)return;
  if(op==='back'){this.registering=false;UI.open('');return}
  if(op==='register-tab'||op==='login-tab'){this.registering=op==='register-tab';this.panel();return}
  if(op==='retry-save'){this.save();return}
  if(op==='renew-session'){this.panel(true);return}
  if(op==='reload-save'){this.run(async()=>this.switchTo(await this.request('session')));return}
  if(op==='logout')this.run(async()=>{
   await this.save();
   if(this.state!=='saved')return;
   try{await this.request('logout',{username:this.username})}
   catch(e){if(e.status===409){this.status('conflict');return}throw e}
   this.switchTo({user:null})
  })
 }
};
