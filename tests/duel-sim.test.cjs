const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require.resolve('../public/game/duel-sim.js');
const sim = require(path);
const aim = {aimYaw:0, aimPitch:.0304, fire:true};

test('the web and server exports share the same arena and simulation', () => {
  const browser = {};
  vm.runInNewContext(fs.readFileSync(path,'utf8'), browser);
  const a = sim.create(), b = browser.DuelSim.create();
  assert.equal(JSON.stringify(sim.cover), JSON.stringify(browser.DuelSim.cover));
  assert.equal(sim.radius, 110);
  for (let i=0;i<360;i++) {
    const input = [{...aim,throttle:.63,steer:Math.sin(.025*i),boost:i<90},
      {throttle:.8,steer:-.25,brake:i%97<8,fire:true}];
    sim.step(a,input,1/30);
    browser.DuelSim.step(b,input,1/30);
  }
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test('invalid controls cannot warp, heal or corrupt authoritative state', () => {
  const a = sim.create(), b = sim.create();
  const invalid = {fire:'true',throttle:Infinity,steer:NaN,aimYaw:{},aimPitch:null,x:15,hp:12121,boost:[]};
  sim.step(a,[invalid,null],1);
  sim.step(b,undefined,1);
  assert.deepEqual(a,b);
  sim.step(a,[aim],NaN); sim.step(a,[aim],-1); sim.step(a,[aim],Infinity);
  assert.deepEqual(a,b);
  sim.step(a,[{throttle:888,steer:-141}],1);
  sim.step(b,[{throttle:1,steer:-1}],1);
  assert.deepEqual(a,b);
});

test('cannon shells have flight time, gravity, ammo, recoil, cooldown and distinct events', () => {
  const s = sim.create();
  sim.step(s,[aim],1/60);
  const p=s.tanks[0], q=s.shots[0], vy=q.vy;
  assert.ok(p.recoil>0&&p.reload>0);
  assert.equal(p.ammo,11);
  assert.deepEqual(s.events.map(e=>e.kind),['fire']);
  sim.step(s,[aim],.35);
  assert.equal(p.ammo,11);
  assert.equal(s.tanks[1].hp,240);
  assert.equal(s.events.length,0);
  assert.ok(q.vy<vy);
  sim.step(s,[],.7);
  assert.ok(s.tanks[1].hp<240);
  assert.equal(s.events[0].kind,'hit');
  assert.equal(s.events[0].target,1);
  assert.equal(s.shots.length,0);
});

test('a 12-shell magazine reloads for 1.95s, including while the trigger is released', () => {
  const s = sim.create();
  sim.step(s,[{fire:true,aimPitch:.54}],7.3);
  const p=s.tanks[0];
  assert.equal(s.events.filter(e=>e.kind==='fire').length,12);
  assert.equal(p.ammo,0);
  assert.ok(p.magTime>1.7&&p.magTime<=1.95);
  sim.step(s,[],1.6);
  assert.equal(p.ammo,0);
  sim.step(s,[],.4);
  assert.equal(p.ammo,12);
  assert.equal(p.reload,0);
});

test('rear engine is more vulnerable than sides and front', () => {
  function strike(yaw) {
    const s=sim.create();
    s.tanks[1].yaw=yaw;
    sim.step(s,[aim],.1); sim.step(s,[],1.05);
    return {hp:s.tanks[1].hp,engine:s.tanks[1].engine};
  }
  const rear=strike(0), side=strike(Math.PI/2), front=strike(Math.PI);
  assert.ok(front.hp>side.hp&&side.hp>rear.hp);
  assert.equal(side.hp,213);
  assert.ok(rear.engine>0);
});

test('cover stops tanks and intercepted shells even when the gun crosses the edge', () => {
  const s=sim.create(), [p,b]=s.tanks, wall=sim.cover[0];
  p.x=b.x=wall.x; p.z=wall.z-wall.r-2.68; b.z=wall.z+wall.r+9;
  sim.step(s,[{fire:true,throttle:1,boost:true,aimPitch:0}],2);
  assert.ok(p.z<=wall.z-wall.r-2.6);
  assert.equal(b.hp,240);
  assert.ok(s.events.some(e=>e.kind==='impact'));
  assert.equal(s.shots.length,0);
});

test('boost, braking, hull contact and arena boundary remain bounded', () => {
  const s=sim.create(), [a,b]=s.tanks;
  const fast={throttle:1,boost:true};
  sim.step(s,[fast,fast],1);
  assert.ok(a.speed>24&&a.boost<1&&a.turbo);
  sim.step(s,[{brake:true},{brake:true}],1);
  assert.ok(Math.abs(a.speed)<.01);
  sim.step(s,[fast,fast],5);
  assert.ok(b.z-a.z>=5.29);
  sim.step(s,[{throttle:-1},{throttle:-1}],14);
  for (const t of s.tanks) assert.ok(Math.hypot(t.x,t.z)<=sim.radius-2.6);
});

test('both players may score a simultaneous kill and the terminal state is final', () => {
  const s=sim.create();
  sim.step(s,[aim,{...aim,aimYaw:Math.PI}],20);
  assert.equal(s.winner,-1);
  assert.deepEqual(s.tanks.map(t=>t.hp),[0,0]);
  assert.equal(s.events.filter(e=>e.kind==='kill').length,2);
  assert.equal(new Set(s.events.map(e=>e.id)).size,s.events.length);
  const end=s.time;
  sim.step(s,[],1);
  assert.equal(s.time,end);
  assert.deepEqual(s.events,[]);
});

test('winning by destruction and by remaining armor, plus an idle draw', () => {
  const s=sim.create();
  sim.step(s,[aim],22);
  assert.equal(s.winner,0);
  assert.equal(s.tanks[1].dead,true);
  for(const [hp,winner] of [[230,1],[240,-1]]) {
    const idle=sim.create();
    idle.tanks[0].hp=hp;
    sim.step(idle,[],185);
    assert.equal(idle.time,180);
    assert.equal(idle.winner,winner);
  }
});
