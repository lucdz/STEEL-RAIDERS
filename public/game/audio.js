const AudioFX=(()=>{
 let ctx,master,engine,filter,grind,wind,noise,out,throttle=0,last=0,vol=.56,mute=false;
 function gain(v,dst=out){let g=ctx.createGain();g.gain.value=v;g.connect(dst);return g}
 function init(){
  if(ctx){if(ctx.state==='suspended')ctx.resume().catch(()=>{});return}
  try{
   ctx=new (window.AudioContext||window.webkitAudioContext)();
   const lim=ctx.createDynamicsCompressor();lim.threshold.value=-14;lim.ratio.value=5;lim.attack.value=.003;lim.release.value=.18;lim.connect(ctx.destination);
   master=gain(mute?0:vol,lim);out=master;
   noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
   const data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   engine=gain(0);filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=145;filter.connect(engine);
   let motors=[];
   for(let hz of [29,29.5,43,58.5,87.2]){let s=ctx.createOscillator();s.frequency.value=hz;s.type=hz<42?'sawtooth':'triangle';s.connect(gain(.19,filter));s.start();motors.push([s,hz])}
   engine.motors=motors;
   function loop(freq,Q){let source=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=gain(0);source.buffer=noise;source.loop=true;f.type='bandpass';f.frequency.value=freq;f.Q.value=Q;source.connect(f);f.connect(g);source.start();g.source=source;return g}
   grind=loop(475,.7);wind=loop(320,.5);
  }catch(e){ctx=null}
 }
 function pulse(freq,end,dur,level,wave='sine',delay=0,pan=0){
  if(!ctx||mute||level<.001)return;
  const t=ctx.currentTime+delay;let s=wave==='noise'?ctx.createBufferSource():ctx.createOscillator(),o=s;
  if(wave==='noise'){s.buffer=noise;let f=ctx.createBiquadFilter();f.type='lowpass';s.connect(f);o=f}
  else s.type=wave;
  o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(10,end),t+dur);
  let dst=out;if(Math.abs(pan)>.02&&ctx.createStereoPanner){dst=ctx.createStereoPanner();dst.pan.value=Math.max(-1,Math.min(1,pan));dst.connect(out)}
  const g=gain(0,dst);o.connect(g);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  if(wave==='noise')s.start(t,Math.random());else s.start(t);s.stop(t+dur+.01);
 }
 function play(type,d=0,pan=0){
  if(!ctx||mute)return;
  let v=1/(1+Math.pow(Math.max(0,d)/40,1.32)),a=(f,e,t,l,w='sine',del=0)=>pulse(f,e,t,l*v,w,del,pan);
  switch(type){
   case 'click':a(620,350,.08,.19,'square');a(1600,120,.12,.25,'noise');break;
   case 'ready':a(1020,1120,.11,.13);a(1600,1550,.1,.08,'sine',.085);break;
   case 'blast':case 'cannon':case 'siege':{
    let k=type==='cannon'?.9:1.4;
    a(140/k,24,.66*k,1.7);a(5100,130,.28*k,1.15,'noise');a(440,48,1.55*k,2.45,'noise',.032);a(72,27,.93*k,.53,'triangle',.06);a(860,105,1.32,.55,'noise',.15);break}
   case 'rapid':a(164,45,.18,.82);a(3800,310,.15,.84,'noise');a(670,130,.26,.49,'noise');break;
   case 'whistle':a(1430,230,.43,.13,'triangle');a(2000,590,.33,.21,'noise');break;
   case 'missile':a(135,37,.54,.57);a(4100,170,.85,1.1,'noise');break;
   case 'ricochet':a(2750,450,.46,.24,'triangle');a(4800,1000,.13,.55,'noise');a(1280,860,.25,.12);break;
   case 'impact':a(152,43,.28,.79);a(4500,275,.34,.73,'noise');a(540,470,.35,.16,'triangle');break;
   case 'rail':a(1260,70,.56,.51,'sawtooth');a(9800,380,.32,.8,'noise');a(150,32,.43,1.2);break;
   case 'reload':for(const t of [0,.095,.32]){a(3300,320,.14,.53,'noise',t);a(200,84,.13,.25,'square',t)}break;
   case 'emp':a(145,880,.55,.21,'triangle');a(1100,32,1.1,.33,'sawtooth',.12);a(2250,80,1.2,.5,'noise');break;
   case 'boost':a(160,790,.6,.16,'triangle');a(1150,130,1.4,.61,'noise');break;
   case 'alarm':a(740,710,.23,.18,'square');a(740,710,.18,.12,'square',.26);break;
   case 'track':a(1050,110,.08,.24,'noise');a(145,90,.065,.075,'triangle');break;
  }
 }
 function update(dt,speed,gas,active){
  if(!ctx)return;
  let t=ctx.currentTime;throttle+=(Math.min(1,Math.abs(speed)/31+Math.abs(gas)*.18)-throttle)*Math.min(dt*5,1);
  const adj=(param,v)=>param.setTargetAtTime(v,t,.095);
  adj(engine.gain,active?.27+.21*throttle:0);adj(filter.frequency,100+throttle*230);
  for(const [s,hz] of engine.motors)adj(s.frequency,hz*(.82+throttle*1.6+.022*Math.sin(t*21)));
  adj(grind.gain,active?.115*throttle:0);adj(wind.gain,active?.058:0);adj(grind.source.playbackRate,.63+throttle*1.5);
  if(active&&Math.abs(speed)>1&&t-last>.55/Math.abs(speed)){play('track');last=t}
 }
 function set(v,m){vol=v;mute=m;if(ctx)master.gain.setTargetAtTime(m?0:v,ctx.currentTime,.018)}
 return {init,play,set,update};
})();
