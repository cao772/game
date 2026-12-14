// Right handed world, Y up. Heading zero points north (-Z), positive turns right.
// Units are metres, radians and seconds. All impulses run on the caller's fixed step.
export const clamp = (v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
export const damp = (a,b,rate,dt)=>a+(b-a)*-Math.expm1(-rate*dt);
export const wrap = v=>Math.atan2(Math.sin(v),Math.cos(v));
export function sight(a,b) {
  const x=b.x-a.x, y=b.y-a.y, z=b.z-a.z;
  return {yaw:Math.atan2(x,-z),pitch:Math.atan2(y,Math.hypot(x,z)),d:Math.hypot(x,y,z)};
}
export function resetPilot(p,position,target,speed=44){
  Object.assign(p,position,{speed,bank:0,roll:0,burst:0,cool:0,boost:0,spin:0,turn:0,lift:0,
    charge:1,locked:false,skim:0,streak:0});
  const a=sight(p,target);p.yaw=a.yaw;p.pitch=a.pitch;
  return p;
}
export function maneuver(p,move){
  if(move==='dash'&&p.charge>=.23&&p.cool<=0){
    p.charge-=.23;p.burst=.77;p.cool=1.65;return true;
  }
  if((move===1||move===-1)&&p.spin===0){
    p.spin=move;p.roll=0;return true;
  }
  return false;
}
export function steer(p,stick,env,dt){
  const {guide,brake,boost}=stick;
  const {lift=0,recovery=1,power=1}=env;
  if(p.charge<.01)p.locked=true;
  if(p.charge>.26)p.locked=false;
  p.burst=Math.max(0,p.burst-dt);p.cool=Math.max(0,p.cool-dt);
  const burst=p.burst>0, burn=boost&&!brake&&!p.locked;
  const diving=clamp(-p.pitch*2);
  p.charge=clamp(p.charge+dt*((burn?-.245:.069)* (burn?1:recovery)+.104*diving+.17*lift+.1*p.skim));
  p.boost=damp(p.boost,burst||burn?1:0,burst?12:4,dt);
  const cruise=brake?7:burst?177:burn?119*power:53;
  const desired=cruise*(1+(brake?0:.16*diving-.12*clamp(p.pitch)))+lift*9;
  p.speed=damp(p.speed,desired,brake?5.2:burst?7:2.1,dt);
  let yaw=stick.x*(brake?2.38:1.65), up=stick.y*1.18;
  if(guide){
    const a=sight(p,guide);
    const gain=clamp(2.8+p.speed/Math.max(35,a.d),2.8,5.9);
    const lock=clamp(stick.lock??1);
    yaw+=clamp(wrap(a.yaw-p.yaw)*gain,-2.6,2.6)*lock*(1-.70*Math.abs(stick.x));
    up+=clamp((a.pitch-p.pitch)*gain,-1.7,1.7)*lock*(1-.68*Math.abs(stick.y));
  }else if(Math.abs(stick.y)<.04)up-=p.pitch*.8;
  p.turn=damp(p.turn,yaw,8.2,dt);p.lift=damp(p.lift,up,8.7,dt);
  p.yaw=wrap(p.yaw+p.turn*dt);
  p.pitch=clamp(p.pitch+(p.lift+lift*.078)*dt,-1.19,1.15);
  p.bank=damp(p.bank,clamp(p.turn*.56,-1.07,1.07),5.1,dt);
  if(p.spin){
    p.roll+=dt*1.41;
    if(p.roll>=1){p.roll=0;p.spin=0;}
  }
  const d=p.speed*dt,r=d*Math.cos(p.pitch);
  p.x+=Math.sin(p.yaw)*r;p.z-=Math.cos(p.yaw)*r;p.y+=Math.sin(p.pitch)*d;
}
export function angleOfRoll(p){return -p.spin*2*Math.PI*p.roll*p.roll*(3-2*p.roll);}

// Signed plane crossing with a radial test at the actual intersection.
// A dash between sim steps cannot skip a narrow hoop.
export function crossDisc(a,b,center,normal) {
  const side=v=>(v.x-center.x)*normal.x+(v.y-center.y)*normal.y+(v.z-center.z)*normal.z;
  const start=side(a), end=side(b);
  if(start>0||end<=0)return null;
  const f=start/(start-end);
  return Math.hypot(a.x+(b.x-a.x)*f-center.x,a.y+(b.y-a.y)*f-center.y,a.z+(b.z-a.z)*f-center.z);
}
