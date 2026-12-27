'use strict';
// Accessories are baked into the existing visual batches, outside the collision model.
window.fitSkinKit=({id,skin,type,b,l,t,fl,g,deck:y,len:z,span,tw,hw,W,D,rooftop,mlen})=>{
 const {base,dark,ink,accent,light}=skin;
 function shaft(batch,points,radii,colors,n=7){
  for(let i=1;i<points.length;i++)batch.pipe(points[i-1],points[i],radii[i-1],colors[i-1],n,radii[i])
 }
 for(const s of [-1,1]){
  const x=s*span;
  if(id===0){
   const off=type===3?.31:0,fx=s*.88;
   b.box(fx,y-.38,z+.102+off,.47,.24,.39,ink,.09);
   b.box(fx,y-.331,z+.30+off,.365,.139,.057,accent,.11);
   shaft(b,[[fx,y-.386,z+.227+off],[fx+s*.015,y-.698,z+.325+off],[fx-s*.045,y-.971,z+.284+off],[fx-s*.178,y-1.197,z+.165+off]],[.214,.165,.109,.013],[light,light,0xdca467],6);
   for(let j=0;j<3;j++){
    t.box(s*.71,rooftop+.02,.426-j*.246,.36,.063,.092,ink,0,s*.49);
    const v=x+s*.22,zz=-z+.396+j*.235;
    b.pipe([v,y+.118,zz],[v+s*.11,y+.495+j*.098,zz-.13],.092,ink,6,.016)
   }
  }else if(id===1){
   b.plate(x,y+.23,-z+.65,tw+.012,.226,1.05,dark,.15);
   for(let j=0;j<5;j++){
    const xx=x+s*((j%2)*.31-.106),zz=-z+.492+j*.149;
    const ht=[.7,1.04,1.48,.85,.62][j],ax=.105+(j%3)*.04;
    const dx=s*(.053+.11*(j%2)),lean=(.13+.178*(j%3))*ht;
    shaft(b,[[xx,y+.287,zz],[xx+dx,y+.29+ht*.68,zz-lean*.68],[xx+dx*1.35,y+.29+ht,zz-lean]],[ax,ax*.89,.012],[j%2?0x399bdb:accent,j%2?accent:light],5);
    l.pipe([xx+dx+s*ax*.65,y+.33+ht*.48,zz-lean*.51],[xx+dx*1.31,y+.29+ht,zz-lean],.023,light,4,.003)
   }
   t.box(s*.641,rooftop+.017,.264,.23,.081,.66,accent,.035,0,0)
  }else if(id===2){
   const rx=s*(span-.364);
   for(const d of [-1,1])b.pipe([rx,y+.145,-z+.34+d*.12],[rx,y+1.215,-z+.022+d*.091],.063,ink,6);
   b.box(rx,y+1.124,-z+.069,.17,.19,.3,dark,.16);
   b.plate(s*(hw-.02),y+1.252,-z+.071,.089,.511,.989,base,.037,.085,-.045);
   b.box(s*(hw+.029),y+1.275,-z+.044,.02,.228,.669,light,.21);
   b.box(s*(hw+.045),y+1.275,-z+.044,.014,.073,.703,ink,.21);
   t.box(s*.738,rooftop+.023,.115,.268,.048,D*.515,light)
  }else if(id===3){
   const rx=s*(span+.084);
   b.plate(rx,y+.246,-z+.61,.483,.274,.85,ink,.091);
   for(let j=0;j<2;j++){
    const xx=rx+s*(.137-j*.275),ht=1.099+.467*j;
    const a=[xx,y+.303,-z+1.06],c=[xx+s*.116,y+ht,-z-.172],d=[xx,y+.379,-z+.317];
    b.pipe(a,c,.125,dark,5,.069);b.pipe(d,c,.096,ink,5,.054);
    l.pipe([a[0]+s*.09,a[1]+.038,a[2]],[c[0]+s*.054,c[1]+.013,c[2]],.042,j?accent:light,5,.029)
   }
   t.box(s*.692,rooftop+.038,.063,.223,.054,D*.56,ink);
   fl.box(s*.692,rooftop+.069,.063,.092,.014,D*.55,s<0?light:accent);
   for(let j=0;j<4;j++){
    const zz=.758+j*.294;
    b.box(x,y+(type===4?.409:.142),zz,tw*.82,.045,.113,ink);
    l.box(x,y+(type===4?.436:.169),zz,tw*.78,.022,.052,j%2?accent:light)
   }
  }else if(id===4){
   const xx=s*(type<2?W*.42+.112:W*.355),baseY=type===1?.987:type===0?.754:rooftop-.022;
   t.cyl(xx,baseY+.016,-.187,.234,.162,ink,8,.214);
   t.cyl(xx,baseY+.097,-.187,.208,.069,accent,8,.196);
   const points=[[xx,baseY+.104,-.187],[xx+s*.163,baseY+.339,-.316],[xx+s*.269,baseY+.593,-.702],[xx+s*.274,baseY+.838,-1.028],[xx+s*.216,baseY+1.024,-1.189]];
   shaft(t,points,[.189,.169,.119,.083,.009],[0xc37524,accent,accent,light],7);
   t.pipe(points[2],[xx+s*.431,baseY+.96,-.739],.09,accent,6,.006);
   for(let j=0;j<4;j++){
    const zz=-z+.607+j*.4,xx=s*(span+.26);
    b.pipe([xx,y+.159,zz],[xx+s*.093,y+.793-j*.089,zz-.316],.143,j%2?accent:0xf8d780,5,.009)
   }
  }else{
   for(let j=0;j<4;j++){
    const zz=-z+.515+j*.36,xx=x+s*.295,ht=.846-j*.093;
    shaft(b,[[xx,y+.1,zz],[xx+s*.155,y+ht*.686,zz-.16],[xx+s*.039,y+ht,zz-.22],[xx-s*.224,y+ht+.09,zz-.226]],[.116,.106,.079,.015],[0xaf936d,light,light],6);
    b.pipe([xx+s*.088,y+ht*.38,zz-.09],[xx+s*.129,y+ht*.543,zz-.129],.12,accent,6)
   }
   const tx=s*(W*.42+.071),ty=type===1?.96:type===0?.727:rooftop;
   shaft(t,[[tx,ty,-.484],[tx+s*.125,ty+.234,-.598],[tx+s*.28,ty+.515,-.734]],[.134,.108,.005],[0xb7966a,light],6)
  }
 }
 if(id===2){
  b.box(0,y+1.208,-z+.068,hw*1.99,.154,.643,base,.186);
  b.box(0,y+1.34,-z-.237,hw*1.974,.115,.069,ink,.186);
  b.box(0,y+1.293,-z+.079,.856,.026,.626,light,.186);
  b.box(0,y+1.313,-z+.079,.114,.026,.626,ink,.186)
 }
 if(id===5){
  const q=z+(type===3?.615:.28),a=y-.582;
  b.plate(0,a+.035,q,1.083,.566,.311,light,.136,.102);
  b.plate(0,a-.254,q,.642,.235,.261,0xcbb48d,.063);
  for(const s of [-1,1]){
   b.box(s*.222,a+.036,q+.159,.327,.168,.092,ink,.04,0,s*-.304);
   l.box(s*.223,a+.041,q+.209,.176,.043,.018,accent,0,0,s*-.304);
   b.z(s*.379,a+.212,q+.128,.046,.042,dark,6)
  }
  b.z(0,a-.116,q+.167,.081,.055,ink,3);
  for(let i=-2;i<=2;i++)b.box(i*.104,a-.296,q+.139,.036,.149,.035,ink)
 }
 if(type===0||type===2){
  const radius=type===2?.291:.154;
  for(let i=0;i<3;i++)g.z(0,0,mlen-.823-i*.133,radius*(1.49-.017*i),.066,i===1?skin.ink:skin.light,12);
  for(let j=0;j<2;j++)g.z(0,0,1.59+j*.164,radius*1.035,.089,j?skin.light:skin.base,14)
 }
};
