'use strict';

// The cookie belongs to the browser. The username and revision identify which
// save this tab is allowed to update, even if another tab changes the cookie.
const Account = {
 username:'', email:'', revision:0, granted:0, synced:'', state:'guest', busy:false,
 // Signed-out form (login, register, forgot, reset) or the signed-in email form.
 view:'login', resetToken:'', password:'', notice:'',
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
  addEventListener('hashchange',()=>this.checkLink());
  document.addEventListener('visibilitychange',()=>{
   if(!document.hidden&&this.username&&this.state==='saved')this.checkSession()
  })
 },

 // A reset link carries a one-time token in the URL fragment. Remove it from the
 // address bar before using it so it is not kept in history or shared.
 checkLink(){
  const link=/^#reset=([\w-]{43})$/.exec(location.hash);
  if(!link||!game||this.busy||game.mode==='duel')return;
  history.replaceState({},'',location.pathname+location.search);
  this.view='reset';
  this.resetToken=link[1];
  UI.open('account')
 },

 async checkSession(){
  const name=this.username,version=this.revision;
  try{
   const data=await this.request('session');
   if(name&&this.username===name&&data.user?.username===name){
    this.showRecord(data.duel);
    this.showEmail(data.user.email)
   }
   if(this.busy||this.state!=='saved'||this.username!==name||version!==this.revision)return;
   if(data.user?.username!==name||version!==data.revision)this.status(data.user?'conflict':'expired');
   else this.receive(data.granted)
  }catch{/* A later write will retry if the connection is still down. */}
 },

 use(data){
  clearTimeout(this.retryTimer);
  this.username=data.user?.username||'';
  this.showEmail(data.user?.email);
  this.showRecord(data.duel);
  this.revision=data.revision??0;
  this.granted=data.granted??0;
  this.pending='';
  // Existing game systems keep references to this object across rounds.
  for(const k of Object.keys(profile))delete profile[k];
  Object.assign(profile,defaultProfile(),this.username?data.progress:loadGuest());
  this.synced=JSON.stringify(profile);
  this.status(this.username?'saved':'guest')
 },

 // Scrap changed by the administrator arrives as a running total, so it is counted once.
 receive(total=this.granted){
  const change=total-this.granted;
  if(!change)return;
  this.granted=total;
  profile.scrap=Math.max(0,profile.scrap+change);
  // A save that is still waiting must match the new total.
  if(this.pending)this.pending=JSON.stringify(profile);
  if(typeof game==='undefined'||!game)return;
  game.toast((change>0?'SCRAP RECEIVED  /  +':'SCRAP REMOVED  /  −')+Math.abs(change).toLocaleString('en-US'));
  if(UI.page==='garage')UI.paintPage();
  if($('savedScrap'))txt('savedScrap',profile.scrap.toLocaleString('en-US'))
 },

 showRecord(duel){
  this.duel=duel||{wins:0,losses:0,draws:0};
  if(!$('duelRecord'))return;
  for(const field of ['wins','draws','losses'])txt('duel-'+field,this.duel[field].toLocaleString('en-US'))
 },

 showEmail(email){
  this.email=email||'';
  if(!$('savedEmail'))return;
  txt('savedEmail',this.email||'Not set');
  txt('emailHelp',this.email?'We send a link here if you forget your password.':
   'Add an email to get this account back if you forget your password.');
  txt('changeEmail',this.email?'Change':'Add email')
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
     username:this.username,revision:this.revision,granted:this.granted,progress:JSON.parse(snapshot)
    });
    this.synced=snapshot;
    this.revision=result.revision;
    this.receive(result.granted)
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
  const signed=this.username&&!renew&&this.view!=='reset';
  const view=renew?'login':signed?(this.view==='email'?'email':'profile'):this.view==='email'?'login':this.view;
  const notice=this.notice;this.notice='';
  if(view!=='email')this.password='';
  // Right after signing in, the password that protects the email is still at hand.
  const offered=!!this.password;
  const heading={profile:'My account',email:'Recovery email',login:'Sign in',register:'Register',
   forgot:'Reset password',reset:'New password'}[view];
  const intro={
   login:renew?'Sign in to resume saving your current progress.':'Load your garage and progress from the server.',
   register:'Keep your garage, scrap and daily contracts across devices.',
   forgot:'Enter the recovery email saved in your account. No email saved? Ask the administrator for a reset link.',
   reset:'Choose a new password. This signs you out on all other devices.',
   email:offered?'Optional. If you forget your password, we send a link here to choose a new one.':
    'Used only to send you a link if you forget your password.'+(this.email?' Clear the field to remove it.':'')
  }[view];
  const fresh=view==='register'||view==='reset';
  const field=(label,type,name,rest)=>`<label>${label}<input type="${type}" name="${name}" ${rest}></label>`;
  const username=field('Username','text','username',`autocomplete="username" autocapitalize="off" spellcheck="false"
   minlength="3" maxlength="24" pattern="[A-Za-z0-9_]{3,24}" required ${renew?'readonly':''}
   placeholder="${view==='register'?'3–24 letters, numbers or _':'Your username'}"`);
  const email=field('Email','email','email',`autocomplete="email" maxlength="254" placeholder="you@example.com"
   ${view==='email'&&this.email?'':'required'}`);
  const password=field(view==='reset'?'New password':view==='email'?'Current password':'Password','password','password',
   `autocomplete="${fresh?'new-password':'current-password'}" minlength="8" maxlength="128" required
   placeholder="${fresh?'At least 8 characters':'Your password'}"`);
  const confirm=field('Confirm password','password','confirm',
   'autocomplete="new-password" minlength="8" maxlength="128" required placeholder="Repeat your password"');
  const copy=`<label class="copyGuest"><input type="checkbox" name="copy" checked>
     Copy guest progress (${profile.scrap.toLocaleString('en-US')} scrap)</label>`;
  const fields={login:[username,password],register:[username,password,confirm,copy],forgot:[email],
   reset:[password,confirm],email:offered?[email]:[email,password]}[view];
  const submit={login:'Sign in',register:'Create account',forgot:'Send reset link',
   reset:'Save password & sign in',email:'Save email'}[view];
  const footer={
   login:(renew?'':'New to Steel Raiders?'+btn('register-tab','Register'))+btn('forgot-tab','Forgot password?'),
   register:'Already registered?'+btn('login-tab','Sign in'),
   forgot:btn('login-tab','Back to sign in'),
   reset:btn('forgot-tab','Request a new link'),
   email:offered?btn('back','Skip for now'):btn('profile-tab','Back to my account')
  }[view];
  const restarts=game.started&&!renew&&['login','register','reset'].includes(view);
  const body=view==='profile'?`
   <div class="pilotName">${icon('user')}<b id="playerName"></b></div>
   <div class="profile">
    <div>
     <div class="saveStats">
      <div>${icon('scrap')}<div><strong id="savedScrap">${profile.scrap.toLocaleString('en-US')}</strong> Scrap</div></div>
      <div>${icon('titan')}<div><strong>${profile.wins.toLocaleString('en-US')}</strong> Solo wins</div></div>
     </div>
     <h3 class="recordHeading">${icon('duel')} 1v1 record</h3>
     <div id="duelRecord">
      <div><strong id="duel-wins"></strong>Wins</div>
      <div><strong id="duel-draws"></strong>Draws</div>
      <div><strong id="duel-losses"></strong>Losses</div>
     </div>
    </div>
    <div>
     <h3>Recovery email</h3>
     <div class="recovery">
      <div><b id="savedEmail"></b><span id="emailHelp"></span></div>
      <button id="changeEmail" data-do="email-tab"></button>
     </div>
     <p id="syncStatus" role="status"></p>
     <div class="buttons">
      <button id="retrySave" data-do="retry-save" class="go">Retry save</button>
      <button id="reloadSave" data-do="reload-save" class="go">Reload server save</button>
      <button id="renewSession" data-do="renew-session" class="go">Sign in again</button>
      <button id="signOut" data-do="logout">Sign out</button>
     </div>
    </div>
   </div>`:`
   <p>${intro}</p>
   <form id="accountForm" method="post" ${fields.length>1?'class="pairs"':''}>${fields.join('')}
    ${restarts?'<p class="roundWarning">Switching profiles restarts this round.</p>':''}
    <button class="go" type="submit">${icon(view==='email'?'shield':'user')}${submit}</button>
   </form>
   <div class="switchAccount">${footer}</div>`;
  html('menu',`<section class="panel accountPanel" aria-labelledby="accountTitle">
    <button data-do="back" class="close iconBtn" aria-label="Close">${icon('close')}</button>
    <div class="eyebrow">${icon('badge')} Player profile</div>
    <h1 id="accountTitle">${heading}</h1>
    <div id="accountNotice" role="status"></div>${body}
    <div id="accountError" role="alert"></div>
   </section>`);
  // Text only: this can contain an address typed by the player.
  txt('accountNotice',notice);
  if(view==='profile'){
   txt('playerName',this.username);
   this.showRecord(this.duel);
   this.showEmail(this.email);
   if(this.state==='saved')this.checkSession();
   this.status(this.state,this.message);
   if(game.started)$('signOut').textContent='Sign out & restart round';
   return
  }
  const form=$('accountForm'),inputs=form.elements;
  if(renew)inputs.username.value=this.username;
  if(view==='email')inputs.email.value=this.email;
  if(!touchUI)(renew?inputs.password:inputs.username||inputs.email||inputs.password).focus();
  form.onsubmit=e=>{
   e.preventDefault();
   if(inputs.confirm&&inputs.password.value!==inputs.confirm.value){
    txt('accountError','Passwords do not match.');inputs.confirm.focus();return
   }
   this.run(()=>this.submit(view,inputs,renew))
  }
 },

 async submit(view,inputs,renew){
  const email=inputs.email?.value.trim(),password=inputs.password?.value||this.password;
  if(view==='forgot'){
   await this.request('forgot',{email});
   this.view='login';
   this.notice='If an account uses '+email+', a reset link is on its way. It works for 30 minutes. Check your spam folder too.';
   return this.panel()
  }
  if(view==='email'){
   const {user}=await this.request('email',{username:this.username,email,password});
   this.showEmail(user.email);
   this.view='login';
   this.notice=this.email?'Recovery email saved.':'Recovery email removed.';
   return this.panel()
  }
  if(view==='reset'){
   const data=await this.request('reset',{token:this.resetToken,password});
   this.resetToken='';
   return this.switchTo(data,password)
  }
  const payload={username:inputs.username.value.trim(),password};
  if(inputs.copy?.checked)payload.progress=profile;
  const data=await this.request(view,payload);
  if(!renew)return this.switchTo(data,password);
  if(data.user.username!==this.username||data.revision!==this.revision)this.status('conflict');
  else{
   this.showEmail(data.user.email);
   this.status('saving');
   await this.save()
  }
  this.panel()
 },

 switchTo(data,password=''){
  this.use(data);this.view='login';
  contracts();AudioFX.set(profile.vol,profile.mute);resize();
  newRound(game.mode,game.boss);
  game.toast(this.username?'SIGNED IN  /  '+this.username:'PLAYING AS GUEST');
  if(password&&!this.email){
   this.view='email';
   this.password=password;
   UI.open('account')
  }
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
   for(const b of panel.querySelectorAll('button'))b.disabled=false;
   // A reset link opened while the request was running has been waiting.
   this.checkLink()
  }
 },

 action(op){
  if(this.busy)return;
  if(op==='back'){this.view='login';this.resetToken=this.password='';UI.open('');return}
  if(op.endsWith('-tab')){this.view=op==='profile-tab'?'login':op.slice(0,-4);this.panel();return}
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
