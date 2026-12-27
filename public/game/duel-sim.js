// Shared arena data and server-owned duel rules. Coordinates in metres, time in seconds.
(function (root, build) {
  const api = build();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DuelSim = api;
})(globalThis, function () {
  'use strict';
  const radius = 110, duration = 180, hullRadius = 2.65;
  const {sin, cos, abs, hypot, min, max, exp, PI} = Math;
  const clamp = (n, lo, hi) => min(hi, max(lo, n));
  const finite = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
  const angle = a => Math.atan2(sin(a), cos(a));
  const cover = Object.freeze([
    [18, 31, 6.5, 5.2], [-35, 52, 8.5, 7.1], [57, 22, 10, 8.2],
    [29, -9, 5.5, 4.6], [-70, 7, 7, 6.4], [47, 73, 6, 5.5]
  ].flatMap(([x,z,r,h]) => [1,-1].map(k => Object.freeze({x:x*k,z:z*k,r,h}))));

  function spawn(z, yaw) {
    return {x:0, y:0, z, yaw, turretYaw:yaw, pitch:.03, speed:0, turn:0, vx:0, vz:0,
      travel:0, boost:1, turbo:false, boostLock:false, ammo:12, reload:0, magTime:0,
      recoil:0, hp:240, dead:false, track:0, engine:0};
  }
  function create() {
    return {time:0, tanks:[spawn(-74,0),spawn(74,PI)], shots:[], events:[], winner:null, serial:0};
  }
  function emit(s, kind, point, owner, extra) {
    const {x,y,z} = point;
    s.events.push({id:++s.serial, kind, x, y, z, owner, ...extra});
  }

  function drive(t, input, dt) {
    const gas = clamp(finite(input.throttle), -1, 1);
    const steer = clamp(finite(input.steer), -1, 1);
    const brake = input.brake === true;
    const fast = min(abs(t.speed)/24, 1);
    t.turbo = input.boost === true && !brake && gas > .2 && !t.boostLock && t.boost > 0;
    t.boost = clamp(t.boost + dt*(t.turbo ? -.245 : .115), 0, 1);
    if (t.boost < .015) t.boostLock = true;
    if (t.boost > .24) t.boostLock = false;
    const turning = steer*1.52*(1-.38*fast)*(brake ? 1.4 : 1)*(t.track ? .53 : 1);
    t.turn += (turning-t.turn)*(1-exp(-7*dt));
    t.yaw = angle(t.yaw + t.turn*dt);
    const f = sin(t.yaw), c = cos(t.yaw);
    const forward = t.vx*f + t.vz*c;
    const slip = (t.vx*c-t.vz*f)*exp(-dt*(brake ? 1.65 : 5.6*(1-.31*fast)));
    const top = 24*(t.turbo ? 1.52 : 1)*(t.engine ? .68 : 1)*(t.track ? .73 : 1);
    const desired = brake ? 0 : gas*top*(gas < 0 ? .58 : 1);
    const accel = dt*24*(brake ? 1.88 : t.turbo ? 1.8 : gas ? .8 : .448);
    const v = forward + clamp(desired-forward, -accel, accel);
    t.vx = f*v + c*slip; t.vz = c*v - f*slip;
    t.x += dt*t.vx; t.z += dt*t.vz;
    const requestedYaw = finite(input.aimYaw,t.turretYaw);
    const requestedPitch = clamp(finite(input.aimPitch,t.pitch), -.34, .58);
    t.turretYaw = angle(t.turretYaw+clamp(angle(requestedYaw-t.turretYaw), -3.05*dt, 3.05*dt));
    t.pitch += (requestedPitch-t.pitch)*(1-exp(-11*dt));
    for (const k of ['reload','magTime','track','engine']) t[k] = max(0, t[k]-dt);
    t.recoil = max(0, t.recoil-3.7*dt);
    if (!t.ammo && !t.magTime) t.ammo = 12;
  }

  function wall(t, nx, nz, penetration) {
    t.x += nx*penetration; t.z += nz*penetration;
    const impulse = min(0, t.vx*nx+t.vz*nz);
    t.vx -= nx*impulse; t.vz -= nz*impulse;
  }
  function constrain(t) {
    const distance = hypot(t.x,t.z);
    if (distance > radius-hullRadius) wall(t,-t.x/distance,-t.z/distance,distance-radius+hullRadius);
    for (const o of cover) {
      const dx = t.x-o.x, dz = t.z-o.z, d = hypot(dx,dz);
      if (d < o.r+hullRadius) wall(t,d ? dx/d : 1,d ? dz/d : 0,o.r+hullRadius-d);
    }
  }
  function collide([a,b],dt) {
    // Reproject iteratively when one vehicle pushes the other into cover.
    for (let n=0;n<6;n++) {
      constrain(a); constrain(b);
      const dx = a.x-b.x, dz = a.z-b.z, d = hypot(dx,dz);
      if (d >= 2*hullRadius-1e-6) break;
      const nx = d ? dx/d : 0, nz = d ? dz/d : -1, depth = hullRadius-d/2;
      a.x += nx*depth; a.z += nz*depth; b.x -= nx*depth; b.z -= nz*depth;
      const impulse = min(0, (a.vx-b.vx)*nx+(a.vz-b.vz)*nz)*.5;
      a.vx -= impulse*nx; a.vz -= impulse*nz; b.vx += impulse*nx; b.vz += impulse*nz;
    }
    for (const t of [a,b]) {
      t.speed = t.vx*sin(t.yaw) + t.vz*cos(t.yaw);
      t.travel += t.speed*dt;
    }
  }

  function shoot(s, owner) {
    const t = s.tanks[owner];
    if (t.reload > 1e-8 || !t.ammo) return;
    const yaw=t.turretYaw, pitch=t.pitch;
    const vx=sin(yaw)*cos(pitch), vy=sin(pitch), vz=cos(yaw)*cos(pitch);
    const shell={id:++s.serial,owner,x:t.x,y:2.3,z:t.z,vx:145*vx,vy:145*vy,vz:145*vz,age:0};
    t.ammo--; t.recoil=1; t.reload=t.ammo ? .64 : (t.magTime=1.95);
    emit(s,'fire',{x:t.x+4.8*vx,y:2.3+4.8*vy,z:t.z+4.8*vz},owner);
    // Trace through the barrel as well: a protruding gun cannot shoot through a wall.
    if (trace(s,shell,4.8/145,false)) s.shots.push(shell);
  }

  function hit(s, q, target, lateral, longitudinal) {
    const t=s.tanks[target], f=sin(t.yaw), c=cos(t.yaw);
    const side=abs(lateral)/2.1 > abs(longitudinal)/3.25;
    const nx=side ? c : f, nz=side ? -f : c;
    const dot=nx*q.vx+nz*q.vz, incidence=abs(dot)/max(1,hypot(q.vx,q.vz));
    if (!q.bounced && incidence<.32 && q.y>1.02 && q.y<2.65) {
      q.bounced=true; q.vx-=2*nx*dot; q.vz-=2*nz*dot; q.vy=max(6,abs(q.vy));
      emit(s,'bounce',q,q.owner,{target}); return true;
    }
    const low=q.y<1.02, rear=!side && longitudinal<0;
    const factor=low ? 1.1 : side ? 1 : rear ? 1.42 : .64;
    const damage=min(t.hp,Math.round(27*factor*(.77+.23*incidence)));
    t.hp-=damage;
    if (low) t.track=2.5;
    if (rear) t.engine=3;
    emit(s,'hit',q,q.owner,{target,damage});
    if (!t.hp) {
      t.dead=true; t.vx=t.vz=t.speed=t.turn=0; t.turbo=false;
      emit(s,'kill',{x:t.x,y:1.5,z:t.z},q.owner,{target});
    }
    return false;
  }

  function trace(s, q, seconds, gravity=true) {
    const count=Math.ceil(seconds*145/.38), dt=seconds/count;
    for (let j=0;j<count;j++) {
      q.x+=q.vx*dt; q.z+=q.vz*dt;
      q.y+=q.vy*dt-(gravity ? 4.905*dt*dt : 0);
      if (gravity) q.vy-=9.81*dt;
      if (q.x*q.x+q.z*q.z>radius*radius) return false;
      if (q.y<=0 || cover.some(o=>q.y<=o.h && (q.x-o.x)**2+(q.z-o.z)**2<=o.r*o.r)) {
        emit(s,'impact',q,q.owner); return false;
      }
      const target=1-q.owner, t=s.tanks[target];
      if (q.bounced||t.dead||q.y>3.38) continue;
      const dx=q.x-t.x, dz=q.z-t.z, f=sin(t.yaw), c=cos(t.yaw);
      const lat=dx*c-dz*f, longitudinal=dx*f+dz*c;
      if (abs(lat)>2.1||abs(longitudinal)>(q.y>2.05 ? 2.1 : 3.25)) continue;
      if (!hit(s,q,target,lat,longitudinal)) return false;
    }
    return true;
  }

  function step(s, inputs, dt) {
    s.events=[];
    if (s.winner!==null || !Number.isFinite(dt) || dt<=0) return s;
    const controls=[inputs?.[0]||{},inputs?.[1]||{}];
    let remaining=min(dt,duration-s.time);
    while (remaining>1e-9 && s.winner===null) {
      const slice=min(remaining,1/60);
      s.time+=slice; remaining-=slice;
      for (let i=0;i<2;i++) drive(s.tanks[i],controls[i],slice);
      collide(s.tanks,slice);
      // Fire both commands before evaluating deaths to keep simultaneous kills fair.
      for (let i=0;i<2;i++) if (controls[i].fire===true) shoot(s,i);
      s.shots=s.shots.filter(q=>(q.age+=slice)<3 && trace(s,q,slice));
      const [a,b]=s.tanks;
      if (s.time>=duration-1e-8) s.time=duration;
      if (a.dead || b.dead || s.time===duration) s.winner=a.hp===b.hp ? -1 : a.hp>b.hp ? 0 : 1;
    }
    return s;
  }
  return Object.freeze({create,step,cover,radius,duration});
});
