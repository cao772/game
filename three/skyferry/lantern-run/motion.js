import {makeTable,stride} from './jolt.js';
import {launchPoints,tideAt} from './charts.js';

const dt=1/60, limit=4*60;
const ease=(a,b)=>a+(b-a)*.118;
const fields=['tick','angleX','angleZ','first','chain','longest','last','current','left','right'];
// A branchable, bounded timeline. Only the real-time stopwatch runs forwards.
export function crossing(J,level,emit){
  const spawn=launchPoints(level);
  const table=makeTable(J,level,spawn);
  const state={tick:0,angleX:0,angleZ:0,first:-1,chain:0,longest:0,last:-999,current:0,
    left:0,right:0,elapsed:0,history:0,rewinding:false,won:false};
  // The current number collected is the write cursor. After a rewind the
  // replacement notes overwrite the abandoned branch before completion.
  const beats=new Array(level.goal*2);
  const poses=new Float32Array(level.count*stride);
  const buffer=Array.from({length:limit},()=>({poses:new Float32Array(poses.length)}));
  let cursor=0,remainder=0;
  table.read(poses);
  function push(){
    const snapshot=buffer[cursor];
    snapshot.poses.set(poses);
    for(const key of fields)snapshot[key]=state[key];
    cursor=(cursor+1)%limit;
    state.history=Math.min(limit,state.history+1);
  }
  function pop(){
    if(!state.history)return;
    cursor=(cursor+limit-1)%limit;
    const snapshot=buffer[cursor];
    poses.set(snapshot.poses);
    for(const key of fields)state[key]=snapshot[key];
    state.history--;
  }
  function forward(input) {
    push();
    state.tick++;
    const surge=tideAt(level,state.tick*dt);
    state.current=surge;
    const scale=1/Math.max(1,Math.hypot(input.x,input.y));
    state.angleX=ease(state.angleX,input.brake?0:input.x*scale+surge/9);
    state.angleZ=ease(state.angleZ,input.brake?0:-input.y*scale);
    table.step(state.angleX*9,state.angleZ*9,input.brake);
    table.read(poses);
    let refresh=false;
    for(let i=0,k=0;i<level.count;i++,k+=stride){
      if(poses[k+1]===-1)continue;
      const x=poses[k],z=poses[k+2];
      // A corrupted pose must not strand a voyage. Restore just this pearl.
      if(!(Math.abs(x)<=6.08 && Math.abs(z)<=8.08 && poses[k+1]>=0 && poses[k+1]<2)){
        poses.fill(0,k,k+stride);poses[k]=spawn[i].x;poses[k+1]=.62;poses[k+2]=spawn[i].z;poses[k+6]=1;
        refresh=true;continue;
      }
      if(z>-4.56)continue;
      const side=x>0?1:0,well=level.sinks[side],key=side?'right':'left';
      // Let a pearl that brushes the rim fall in, even along the upper rail.
      if((x-well.x)**2+(z-well.z)**2>(well.r+.22)**2)continue;
      if(state[key]>=level.goal || (level.split && spawn[i].kind!==side)){
        // Reflect towards the middle and down the board, never consume a wrong colour.
        if(poses[k+9]<3.1) {
          table.bounce(i,side);poses[k+7]=side?-4:4;poses[k+8]=1.1;poses[k+9]=5;
          poses[k+10]=4;poses[k+11]=0;poses[k+12]=side?3:-3;
          emit('reject',side,x,z);
        }
        continue;
      }
      table.remove(i);poses[k+1]=-1;
      const cursor=state.left+state.right;
      const pause=cursor?Math.min(7,Math.round(Math.sqrt(state.tick-state.last))):3;
      beats[cursor]=(pause<<1)|side;
      state[key]++;
      state.chain=state.tick-state.last<=72?state.chain+1:1;
      state.longest=Math.max(state.longest,state.chain);
      state.last=state.tick;
      if(state.first<0&&state[key]===level.goal)state.first=side;
      emit('catch',side,x,z);
      if(state.left===level.goal&&state.right===level.goal){
        state.won=true;break;
      }
    }
    if(refresh)table.restore(poses);
  }
  function update(elapsed,input){
    if(state.won)return;
    state.elapsed+=elapsed;
    const reverse=input.rewind;
    if(state.rewinding!==reverse){
      state.rewinding=reverse;
      remainder=0;
      emit(reverse?'reverse':'forward');
    }
    remainder+=Math.min(.1,elapsed)*(reverse?1.6:1);
    while(remainder>=dt&&!state.won){
      remainder-=dt;
      if(reverse)pop();else forward(input);
    }
    if(reverse)table.restore(poses);
  }
  return {state,poses,spawn,beats,update,dispose:table.dispose};
}

