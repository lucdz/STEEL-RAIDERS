const $=id=>document.getElementById(id),html=(id,h)=>{$(id).innerHTML=h},txt=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v};
const icons={
 user:'M12 2a5 5 0 1 1 0 10 5 5 0 1 1 0-10zM3 22v-2a7 7 0 0 1 7-6h4a7 7 0 0 1 7 6v2z',
 duel:'M2 3l5 1 12 12-3 3L4 7zm20 0-5 1-4 4 3 3 4-4zM8 13l3 3-3 3-3-3zM1 20l4-4 3 3-4 4zm15-1 3-3 4 4-3 3z',
 badge:'M1 5h22l-2 4H3zm3 6h16l-2 4H6zm3 6h10l-5 5z M10 1h4v3h-4z',
 expand:'M2 2h8v3H5v5H2zm12 0h8v8h-3V5h-5zM2 14h3v5h5v3H2zm17 0h3v8h-8v-3h5z',
 pause:'M5 4h5v16H5zm9 0h5v16h-5z',close:'M5 3l7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z',
 play:'M6 3v18l15-9z',garage:'M1 7l11-5 11 5v15h-4V9H5v13H1zm6 5h10v2H7zm0 4h10v2H7zm0 4h10v2H7z',
 modes:'M1 2h9v9H1zm13 0h9v9h-9zM1 14h9v8H1zm13 0h9v8h-9z',
 ffa:'M2 2l6 2 14 15-3 3-15-14zm20 0-6 2-6 6 4 4 6-6zM2 19l3 3 6-6-3-3z',
 gp:'M3 2h2v21H3zm3 1h5v5H6zm5 5h5v5h-5zm5-5h5v5h-5zM6 13h5v5H6zm10 0h5v5h-5z',
 convoy:'M1 6h14v10H1zm15 3h4l3 5v2h-7zM3 17h4v4H3zm13 0h4v4h-4z',
 titan:'M1 3l6 5 5-6 5 6 6-5-3 14-8 5-8-5zm4 8 2 4 4 1-1-4zm14 0-5 1-1 4 4-1z',
 skull:'M3 7l4-5h10l4 5v9h-4v5h-3v-4h-1v4h-2v-4h-1v4H7v-5H3zm3 2v4h4v-3zm12 0-4 1v3h4z',
 tank:'M1 13h21l2 3-3 4H4l-4-4zm3 2 1 3h15l1-3zM3 12l2-5h3V4h5v3h2l2 2h7v2h-8v1z',
 ammo:'M1 8l3-6 3 6v11H1zm0 12h6v2H1zm8-12 3-6 3 6v11H9zm0 12h6v2H9zm8-12 3-6 3 6v11h-6zm0 12h6v2h-6z',
 missile:'M22 2q-7-1-12 6L4 9l-3 4 6 1 3 3 1 6 4-3 1-6q7-5 6-12zM5 16l3 3-7 4zM15 6h3v3h-3z',
 mine:'M4 8l-3-4 2-2 4 4h10l4-4 2 2-3 4 3 5v5H1v-5zm2 3v3h12v-3zM3 20h18v2H3z',
 hook:'M12 1l6 7h-4v8q0 4 4 2l2-3-3-1 6-4-1 8q-4 7-10 2-6 5-10-2l-1-8 6 4-3 1 2 3q4 2 4-2V8H6z',
 drone:'M1 4h8v2H6v3l6 1 6-1V6h-3V4h8v2h-3v6l-5 2-1 4h-4l-1-4-5-2V6H1zm10 16h2v2h-2z',
 vortex:'M20 4Q12-2 5 5T6 20Q-1 10 9 7T15 17Q22 10 14 7Q22 8 19 16T5 20Q18 27 22 15T12 4Z',
 repair:'M8 2h8v6h6v8h-6v6H8v-6H2V8h6z',shield:'M12 1 2 5v7q1 7 10 11 9-4 10-11V5zm0 4 6 2v5q-1 4-6 7z',
 emp:'M12 1h7l-6 9h7L6 24l4-11H4z',smoke:'M5 20q-8-4-2-10-1-6 6-6 5-6 10 2 7 1 3 8 2 6-5 6z',
 decoy:'M1 7l8-5 8 5v10l-8 5-8-5zm3 2v6l5 3 5-3V9L9 6zm15-4 4 2v10l-4 3z',
 boost:'M1 4h6l7 8-7 8H1l7-8zm9 0h6l7 8-7 8h-6l7-8z',scrap:'M7 2h10l6 10-6 10H7L1 12zm2 6-2 4 2 4h6l2-4-2-4z',
 mouse:'M4 9a8 8 0 0 1 16 0v6a8 8 0 0 1-16 0zM6 11v4a6 6 0 0 0 12 0v-4zM13 3v6h5q0-5-5-6z',
 aim:'M11 0h2v4h-2zM0 11h4v2H0zm20 0h4v2h-4zm-9 9h2v4h-2zM12 3a9 9 0 1 0 .01 0M12 5a7 7 0 1 0 .01 0M10 10h4v4h-4z',
 sound:'M1 9h5l7-6v18l-7-6H1zm15-3q6 6 0 12l-1-2q4-4 0-8zm3-3q9 9 0 18l-1-2q7-7 0-14z',
 mute:'M1 9h5l7-6v18l-7-6H1zm15-2 3 3 3-3 2 2-3 3 3 3-2 2-3-3-3 3-2-2 3-3-3-3z',
 restart:'M1 2l4 4a10 10 0 1 1-2 11l3-1a7 7 0 1 0 1-8l4 4H1z',
 brake:'M12 2a10 10 0 1 0 .01 0M12 5a7 7 0 1 0 .01 0M9 8h6v8H9z',reverse:'M1 12l8-9v6h7q7 0 7 11-4-6-9-6H9v6z'
};
const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${icons[n]||icons.aim}"/></svg>`;
const key=k=>`<kbd>${k}</kbd>`,pad=n=>String(n).padStart(2,'0'),modeInfo={
 ffa:['Free For All','Hunt five rival commanders. The last tank running wins.'],
 gp:['Wasteland GP','Race nine opponents through ten gates per lap. Finish two laps first.'],
 convoy:['Iron Convoy','Eliminate four escorts and both towers, then rupture the reactor before extraction.'],
 titan:['Titan Hunt','Disable both weapon systems, evade the marked strikes and destroy the exposed core.']
};
const btn=(act,label,ic='',cls='')=>`<button class="${cls}" data-do="${act}">${ic?icon(ic):''}${label}</button>`;
const UI={page:'',selected:'ffa',boss:0};

Object.assign(UI,{
 boot(){
  let texture=document.createElement('canvas');texture.width=280;texture.height=100;let c=texture.getContext('2d');
  for(let i=0;i<1100;i++){c.fillStyle='rgba(15,16,16,'+Math.random()+')';c.fillRect(Math.random()*280,Math.random()*100,Math.random()*3.3,.3+Math.random())}
  document.documentElement.style.setProperty('--scratches','url('+texture.toDataURL()+')');
  html('badge',icon('badge'));html('tankIcon',icon('tank'));html('primaryIcon',icon('ammo'));
  html('actions',['garage','modes','pause'].map((n,i)=>`<button data-do="${n}" aria-label="${n}" title="${['Garage (G)','Game modes (M)','Pause (Esc)'][i]}">${icon(n)}${i<2?`<span>${n}</span>${key(i?'M':'G')}`:''}</button>`).join(''));
  for(let n of ['brake','boost','shoot','reverse']){$(n).innerHTML=icon(n==='shoot'?'aim':n);$(n).ariaLabel=n}
  html('hint',`<span>${key('WASD')} Drive</span><span>${icon('mouse')} Fire</span><span>${key('SHIFT')} Boost</span>`);
  $('actions').insertAdjacentHTML('afterbegin',btn('online','<span>Online</span>'+key('P'),'duel','pvp'));
  $('actions').firstElementChild.setAttribute('aria-label','Online 1v1');
  $('actions').lastElementChild.insertAdjacentHTML('beforebegin','<button id="accountButton" data-do="account">'+icon('user')+'<span id="accountLabel">Sign in</span><i></i></button>');
  // iPhones have no full-screen mode for web pages, so the button only appears where it works.
  if(touchUI&&document.documentElement.requestFullscreen)$('actions').lastElementChild.insertAdjacentHTML('beforebegin','<button id="fullscreenButton" data-do="fullscreen" aria-label="Full screen" title="Full screen">'+icon('expand')+'</button>');
  $('actions').onclick=e=>{let id=e.target.closest('button')?.dataset.do;if(id==='fullscreen')goFullscreen();else if(id)this.open(id)};
  $('menu').onclick=e=>{let b=e.target.closest('button');if(!b||b.disabled)return;AudioFX.init();AudioFX.play('click');this.action(b.dataset.do)}
 },
 setUp(g){
  const p=g.player;
  document.body.classList.toggle('in-duel',g.mode==='duel');
  $('actions').lastElementChild.title=g.mode==='duel'?'Match menu (Esc)':'Pause (Esc)';
  txt('vehicle',p.stats.name);txt('gunName',p.stats.gun);txt('secondary','');txt('notice','');
  for(let [n,label,ic,k] of [['special',p.stats.alt,['missile','missile','aim','boost','emp'][p.type],'E'],['gadget',gadgets[g.gadget][0],gadgets[g.gadget][3],'Q']]){
   $(n).innerHTML=`${icon(ic)}<span>${label}</span>${key(k)}<div class="remain"></div>`;$(n).title=label+' ('+k+')'
  }
  $('hint').style.opacity=1;$('hint').style.transition='opacity .5s';this.cachedMode='';this.cachedBoss=''
 },
 draw(g){
  if(this.page)return;
  let p=g.player,m=g.mode==='duel'?DuelClient.hud(g):Modes.hud(g),k=p.hp/p.maxHp;
  txt('modeName',m.label);let ms=m.value+m.detail;
  if(this.cachedMode!==ms){
   this.cachedMode=ms;html('modeStats',g.mode==='ffa'?`${icon('tank')}<b>${m.value}</b><span>${icon('skull')}${g.kills}</span>`:m.value);
   txt('secondary',g.mode==='ffa'?'':m.detail)
  }
  txt('notice',g.messageTime>0?g.message:p.dead?'':p.stun?'SYSTEMS JAMMED':p.track?'TRACK DAMAGED':p.engine?'ENGINE DAMAGED':p.hidden?'SMOKE COVER':p.shield?'SHIELD ACTIVE':'');
  $('hint').style.opacity=g.time>7?0:1;
  let boss=m.boss;
  if(boss){
   let v=Math.ceil(boss.hp/boss.maxHp*100);
   if(this.cachedBoss!==boss.name+v){html('targetbar',`<div class="line"><b>${boss.name}</b><span>${v}%</span></div><div class="meter"><i style="width:${v}%"></i></div>`);this.cachedBoss=boss.name+v}
  }else{this.cachedBoss='';txt('targetbar','')}
  $('hurt').style.opacity=g.danger;
  txt('speed',pad(Math.round(abs(p.speed)*3.6)));txt('hp',Math.ceil(p.hp)+' / '+p.maxHp);
  let bar=$('armorbar').firstChild;bar.style.width=100*k+'%';bar.style.background=k<.28?'#ff513a':'';
  $('turbo').firstChild.style.width=100*p.boost+'%';
  $('load').firstChild.style.width=100*clamp(1-p.reload/(p.magTime?p.magLength:p.stats.delay),0,1)+'%';
  if(this.lastAmmo!==p.ammo||this.lastGun!==p.type){this.lastGun=p.type;this.lastAmmo=p.ammo;html('ammo',pad(p.ammo)+`<small> / ${pad(p.stats.mag)}</small>`)}
  txt('gunName',p.magTime?'Reload  '+p.magTime.toFixed(1)+'s':p.stats.gun);
  for(let [n,label,cool] of [['special',p.stats.alt,p.stats.cool],['gadget',gadgets[g.gadget][0],gadgets[g.gadget][1]]]){
   let el=$(n),v=p[n];el.classList.toggle('cool',v>0);let span=el.querySelector('span'),text=v>0?v.toFixed(1)+' s':label;if(span.textContent!==text)span.textContent=text;el.lastChild.style.width=v?100*(1-v/cool)+'%':'0'
  }
  Scope.draw(g,m)
 },
 open(page){
  if(game.mode==='duel'&&page==='pause')page='leave';
  if(this.page==='waiting'&&page!=='waiting'&&game.mode!=='duel')DuelClient.disconnect();
  if(page==='modes'&&this.page!=='modes'){this.selected=game.mode;this.boss=game.boss}
  if(page==='garage'&&!['garage','loadout','contracts'].includes(this.page)){this.type=profile.type;this.paint=profile.paint;this.gadget=profile.gadget}
  if(this.showing&&!['garage','loadout','contracts'].includes(page)){Showroom.dispose();this.showing=false}
  ctrl.clear();$('joystick').firstElementChild.style.transform='';this.page=page;$('menu').className=page==='garage'?'garage':'menu-'+page;$('menu').hidden=!page;$('hud').hidden=!!page;
  if(!page){$('menu').innerHTML='';if(game.ended)this.open(game.mode==='duel'?'duelResult':'result');else game.render(0);return}
  this.paintPage()
 }
});

Object.assign(UI,{
 paintPage(){
  let page=this.page,g=game,p=profile;
  if(page==='account')return Account.panel();
  if(['online','waiting','leave','duelResult'].includes(page))return DuelClient.panel(page);
  const panel=(heading,sub,body,wide=false,close=true)=>`<div class="panel ${wide?'wide':''}">${close?`<button data-do="back" class="close iconBtn" aria-label="Close">${icon('close')}</button>`:''}<div class="eyebrow">${icon('badge')}${sub}</div><h1>${heading}</h1>${body}</div>`;
  let markup='';
  if(page==='pause'){
   const bindings=[['Drive / turn','WASD'],['Aim / fire','Mouse'],['Special','RMB / E'],['Gadget','Q'],['Turbo','Shift'],['Handbrake','Space'],['Rear view','C'],['Garage','G'],['Modes','M'],['Pause','Esc']];
   markup=panel('Paused',modeInfo[g.mode][0],`<p>${modeInfo[g.mode][1]}</p>
   <div class="buttons">${btn('back','Resume','play','go')}<div class="row">${btn('restart','Restart','restart')}${btn('garage','Garage','garage')}${btn('modes','Modes','modes')}</div></div>
   <div class="sound">${btn('mute','',p.mute?'mute':'sound','iconBtn')}<input id="volume" type="range" min="0" max="100" value="${Math.round(p.vol*100)}" aria-label="Sound effects"><span id="volText">${Math.round(p.vol*100)}%</span>${btn('quality',p.quality?'High detail':'Performance')}</div>
   ${touchUI?'<div class="break"></div><p>Drive with the left stick. Hold the sight button to fire and slide your thumb to aim, or drag anywhere on the battlefield. Tap a weapon to deploy it.</p>':`<div class="controls">${bindings.map(([n,k])=>`<div>${n}${key(k)}</div>`).join('')}</div>`}`)
  }
  if(page==='modes'){
   markup=panel('Game modes','Operation select',`<div class="modegrid">${Object.entries(modeInfo).map(([id,[n,d]])=>`<button class="modecard ${id===this.selected?'current':''}" data-do="select:${id}">${icon(id)}<h2>${n}</h2><p>${d}</p></button>`).join('')}</div>
   ${this.selected==='titan'?`<div class="break"></div><div class="row">${tankspecs.slice(6).map((spec,i)=>btn('boss:'+i,spec[0],'','pick '+(i===this.boss?'current':''))).join('')}</div>`:''}
   <div class="buttons">${btn('start','Deploy  /  '+modeInfo[this.selected][0],'play','go')}</div>`,true)
  }
  if(page==='garage'){
   let type=this.type,paint=this.paint,s=statsFor(type,true),up=p.up[type];
   if(!this.showing){Showroom.init(renderer);this.showing=true}
   Showroom.set(type,paint);
   const swatches=(label,start,samples)=>`<div class="finishRow" role="group" aria-label="${label}">
    <div class="line"><h3>${label}${start?'<a class="skinGallery" href="/skins.html" target="_blank" rel="noopener">View all ↗</a>':''}</h3><span class="finishName" aria-live="polite">${paint>=start&&paint<start+samples.length?Vehicles.paints[paint]:''}</span></div>
    <div class="colorrow">${samples.map((background,j)=>{
     const i=start+j,name=Vehicles.paints[i];
     return `<button data-do="paint:${i}" aria-pressed="${i===paint}" aria-label="${name}" title="${name}" class="swatch" style="background:${background}"></button>`
    }).join('')}</div></div>`;
   markup=`<div class="garageTop"><div class="brand">${icon('garage')}<strong>FIELD <em>GARAGE</em></strong></div><div class="row"><div class="scrap">${icon('scrap')}${p.scrap.toLocaleString('en-US')} SCRAP</div>${btn('contracts','Daily contracts','gp','iconBtn')}${btn('back','Close','close','iconBtn')}</div></div>
   <div id="turntable" aria-label="Drag to rotate tank"></div><div class="rack">
   <h3>${pad(type+1)}  /  ${s.role}</h3><h1>${s.name}</h1><p>${s.gun}  ·  ${s.alt}</p>
   <div class="break"></div>
   ${swatches('Paint',0,Vehicles.colors.slice(0,6).map(c=>'#'+c.toString(16).padStart(6,'0')))}
   ${swatches('Skins',6,TankSkins.map(skin=>skin.preview))}
   <div class="break"></div><h3>Upgrades</h3>
   ${['Armor durability','Engine power','Weapon damage','Reload speed'].map((n,i)=>{let cost=125+up[i]*100;return `<div class="upgrade"><span>${n}</span><div class="meter"><i style="width:${25*up[i]}%"></i></div><button class="up" data-do="up:${i}" title="${n} · Level ${up[i]} of 4" ${up[i]>=4||cost>p.scrap?'disabled':''}>${up[i]===4?'MAX':icon('scrap')+cost}</button></div>`}).join('')}
   <div class="break"></div><h3>Tactical gadget</h3>${btn('loadout',gadgets[this.gadget][0]+'  /  '+gadgets[this.gadget][1]+' s',gadgets[this.gadget][3],'fill')}
   <div class="buttons">${btn('deploy',g.started&&!g.ended?'Restart with loadout':'Deploy with loadout','play','go')}</div></div>
   <div class="hangarBottom"><div class="help">Drag to rotate  /  ${s.hp} HP  ·  ${Math.round(s.speed*3.6)} KM/H  ·  ${Math.round(s.damage)*(type===3?9:1)} DMG</div><div class="row">${tankspecs.slice(0,5).map((s,i)=>btn('type:'+i,`<small>0${i+1}</small>`+s[0],'','pick '+(i===type?'current':''))).join('')}</div></div>`
  }
  if(page==='loadout')markup=panel('Tactical gadget','Field garage',`<div class="loadGrid">${gadgets.map(([name,cool,desc,ic],i)=>btn('gadget:'+i,`<div class="line fill">${icon(ic)}<em>${cool} s</em></div><b>${name}</b><p>${desc}</p>`,'','loadout '+(i===this.gadget?'current':''))).join('')}</div>`,true);
  if(page==='contracts'){
   let task=contracts();
   markup=panel('Daily contracts','Resets at local midnight',task.map(([n,k,total],i)=>{
    let v=Math.floor(p.daily[i]);
    return `<div class="contract"><div class="line"><b>${n}</b><em>${v>=total?'PAID  +175':'+175 SCRAP'}</em></div><p>${({kills:'Destroy enemy tanks',meters:'Drive across the desert (m)',damage:'Deal armor damage',turbo:'Use turbo (seconds)',gadgets:'Deploy tactical gadgets',wins:'Win a match',hits:'Land hits'})[k]} &nbsp; ${v} / ${total}</p><div class="meter"><i style="width:${v/total*100}%"></i></div></div>`
   }).join('')+`<div class="buttons">${btn('back','Return to garage','garage','go')}</div>`)
  }
  if(page==='result'){
   let r=g.result;
   markup=panel(r.title,`${r.win?'Victory':'Defeat'}  /  ${modeInfo[g.mode][0]}`,`<p>${r.detail}</p><div class="totals"><div><b>${g.kills}</b>Kills</div><div><b>${Math.round(g.damage)}</b>Damage</div><div><b>${pad(Math.floor(g.time/60))}:${pad(Math.floor(g.time%60))}</b>Time</div></div>
   <div class="line"><span>${r.win?'Victory':'Participation'}</span><b>+${r.win?300:55}</b></div><div class="line"><span>Performance bonus</span><b>+${r.bonus}</b></div><div class="break"></div><div class="line"><h2>Scrap earned</h2><h2><em>+${r.reward}</em></h2></div><div class="buttons">${btn('restart','Play again','restart','go')}<div class="row">${btn('modes','Modes','modes')}${btn('garage','Garage','garage')}</div></div>`,false,false)
  }
  let oldOffset=document.querySelector('.rack')?.scrollTop||0;html('menu',markup);
  if(page==='pause'){
   $('volume').oninput=e=>{p.vol=+e.target.value/100;p.mute=false;AudioFX.init();AudioFX.set(p.vol,p.mute);txt('volText',e.target.value+'%');document.querySelector('[data-do="mute"]').innerHTML=icon('sound');save()};
   document.querySelector('[data-do="mute"]').ariaLabel=p.mute?'Unmute':'Mute'
  }
  if(page==='garage'){
   document.querySelector('.rack').scrollTop=oldOffset;
   for(const row of document.querySelectorAll('.finishRow')){
    row.onkeydown=e=>{
     const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-6,ArrowDown:6}[e.key];
     if(!delta||!e.target.matches('.swatch'))return;
     e.preventDefault();
     const index=Number(e.target.dataset.do.split(':')[1]),n=Vehicles.paints.length;
     const next=document.querySelector(`[data-do="paint:${(index+delta+n)%n}"]`);
     next.focus();next.click()
    }
   }
   let zone=$('turntable'),x;
   zone.onpointerdown=e=>{zone.setPointerCapture(e.pointerId);x=e.clientX};
   zone.onpointermove=e=>{if(zone.hasPointerCapture(e.pointerId)){Showroom.spin(e.clientX-x);x=e.clientX}}
  }
 },
 action(op){
  if(!op)return;
  if(this.page==='account')return Account.action(op);
  if(DuelClient.action(op))return;
  let [cmd,val]=op.split(':'),i=+val;
  if(cmd==='back'){
   if(this.page==='result')return;
   if(this.page==='contracts'||this.page==='loadout')this.open('garage');else this.open('');return
  }
  if(cmd==='restart'){newRound(game.mode,game.boss);return}
  if(cmd==='deploy'){Object.assign(profile,{type:this.type,paint:this.paint,gadget:this.gadget});save();newRound(game.mode,game.boss);return}
  if(cmd==='start'){newRound(this.selected,this.boss);return}
  if(cmd==='select')this.selected=val;
  else if(cmd==='up'){
   let up=profile.up[this.type],cost=125+100*up[i];if(up[i]<4&&profile.scrap>=cost){profile.scrap-=cost;up[i]++;save();AudioFX.play('reload')}
  }else if(cmd==='mute'){profile.mute=!profile.mute;AudioFX.set(profile.vol,profile.mute);save()}
  else if(cmd==='quality'){profile.quality=1-profile.quality;save();resize()}
  else if(cmd==='gadget'){this.gadget=i;this.open('garage');return}
  else if(cmd==='paint'){
   if(this.paint===i)return;
   this.paint=i;Showroom.set(this.type,i);
   for(const row of document.querySelectorAll('.finishRow')){
    const selected=row.querySelector(`[data-do="${op}"]`);
    row.querySelector('.finishName').textContent=selected?Vehicles.paints[i]:'';
    for(const swatch of row.querySelectorAll('.swatch'))swatch.setAttribute('aria-pressed',String(swatch===selected))
   }
   return
  }else if(['type','boss'].includes(cmd))this[cmd]=i;
  else{this.open(cmd);return}
  this.paintPage()
 }
});
