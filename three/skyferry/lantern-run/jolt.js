import {radius} from './charts.js';

// Local editions keep the bytes inside the HTML. Web players request the engine
// only on entry, so a walk around town never downloads a physics engine.
let loading;
async function loadModule() {
  const embedded = document.getElementById('cargo-wasm');
  let url = '/three/jolt-1.1.2.js';
  if (embedded) {
    const raw = atob(embedded.textContent);
    const bytes = new Uint8Array(raw.length);
    for (let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
    url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
  }
  try { return await (await import(url)).default(); }
  finally { if(embedded) URL.revokeObjectURL(url); }
}
export function loadJolt(){
  return loading ||= loadModule().catch(err=>{loading=null;throw err;});
}

// Position, quaternion, linear and angular velocities per pearl.
export const stride=13;
export function makeTable(J,level,spawns){
  const cfg=new J.JoltSettings();
  cfg.mMaxBodies=256;cfg.mMaxBodyPairs=2048;cfg.mMaxContactConstraints=1024;
  cfg.mMaxWorkerThreads=0;
  const filter=new J.ObjectLayerPairFilterTable(2);
  filter.EnableCollision(0,1);filter.EnableCollision(1,1);
  const bp=new J.BroadPhaseLayerInterfaceTable(2,2);
  for(let i=0;i<2;i++){
    const layer=new J.BroadPhaseLayer(i);
    bp.MapObjectToBroadPhaseLayer(i,layer);
    J.destroy(layer);
  }
  cfg.mObjectLayerPairFilter=filter;cfg.mBroadPhaseLayerInterface=bp;
  cfg.mObjectVsBroadPhaseLayerFilter=new J.ObjectVsBroadPhaseLayerFilterTable(bp,2,filter,2);
  const world=new J.JoltInterface(cfg);J.destroy(cfg);
  const sys=world.GetPhysicsSystem(), api=sys.GetBodyInterface();
  const p=new J.RVec3(),q=new J.Quat(),v=new J.Vec3(),w=new J.Vec3();
  const all=[], balls=[];
  q.Set(0,0,0,1);
  function add(shape,x,y,z,moving=false) {
    p.Set(x,y,z);
    const config=new J.BodyCreationSettings(shape,p,q,moving?J.EMotionType_Dynamic:J.EMotionType_Static,moving?1:0);
    config.mRestitution=moving?.41:.33;config.mFriction=.25;
    if(moving) {
      config.mAllowSleeping=false;
      config.mLinearDamping=.47;config.mAngularDamping=.56;
      config.mMaxLinearVelocity=10;
    }
    const body=api.CreateBody(config);
    J.destroy(config);
    const item={body,id:body.GetID(),inPlay:true};
    api.AddBody(item.id,moving?J.EActivation_Activate:J.EActivation_DontActivate);
    all.push(item);if(moving)balls.push(item);
  }
  function dispose(){
    for(const o of all){
      if(o.inPlay)api.RemoveBody(o.id);
      api.DestroyBody(o.id);
    }
    all.length=balls.length=0;
    for(const item of [v,w,p,q,world])J.destroy(item);
  }
  try {
    for(const [x,y,z,a,b,c] of [[0,-.3,0,6,.3,8],[-6.2,.6,0,.2,.9,8],[6.2,.6,0,.2,.9,8],
      [0,.6,-8.2,6.4,.9,.2],[0,.6,8.2,6.4,.9,.2]]){
      v.Set(a,b,c);add(new J.BoxShape(v,.01),x,y,z);
    }
    for(const post of level.posts)add(new J.CylinderShape(.63,post.r,.02),post.x,.5,post.z);
    const ball=new J.SphereShape(radius);
    for(const a of spawns)add(ball,a.x,a.y,a.z,true);
    sys.OptimizeBroadPhase();
  } catch(e){dispose();throw e;}

  function active(o,on) {
    if(o.inPlay===on)return;
    if(on)api.AddBody(o.id,J.EActivation_Activate);
    else api.RemoveBody(o.id);
    o.inPlay=on;
  }
  function read(dest) {
    for(let i=0;i<balls.length;i++){
      const o=balls[i];let k=i*stride;
      if(!o.inPlay){dest[k+1]=-1;continue;}
      const a=o.body.GetPosition(),b=o.body.GetRotation();
      const c=o.body.GetLinearVelocity(),d=o.body.GetAngularVelocity();
      dest[k++]=a.GetX();dest[k++]=a.GetY();dest[k++]=a.GetZ();
      dest[k++]=b.GetX();dest[k++]=b.GetY();dest[k++]=b.GetZ();dest[k++]=b.GetW();
      dest[k++]=c.GetX();dest[k++]=c.GetY();dest[k++]=c.GetZ();
      dest[k++]=d.GetX();dest[k++]=d.GetY();dest[k++]=d.GetZ();
    }
  }
  function restore(src){
    for(let i=0;i<balls.length;i++){
      const k=i*stride,o=balls[i];
      active(o,src[k+1]>=0);
      if(!o.inPlay)continue;
      p.Set(src[k],src[k+1],src[k+2]);q.Set(src[k+3],src[k+4],src[k+5],src[k+6]);
      v.Set(src[k+7],src[k+8],src[k+9]);w.Set(src[k+10],src[k+11],src[k+12]);
      api.SetPositionAndRotation(o.id,p,q,J.EActivation_Activate);
      api.SetLinearAndAngularVelocity(o.id,v,w);
    }
  }
  function step(x,z,brake){
    if(brake){
      for(const o of balls)if(o.inPlay){
        const a=o.body.GetLinearVelocity(),b=o.body.GetAngularVelocity();
        v.Set(a.GetX()*.9,a.GetY(),a.GetZ()*.9);w.Set(b.GetX()*.9,b.GetY()*.9,b.GetZ()*.9);
        api.SetLinearAndAngularVelocity(o.id,v,w);
      }
    }
    v.Set(x,-11.5,z);sys.SetGravity(v);world.Step(1/60,1);
  }
  function bounce(i,side){
    const o=balls[i];
    v.Set(side===0?4:-4,1.1,5);w.Set(4,0,side===0?-3:3);
    api.SetLinearAndAngularVelocity(o.id,v,w);
  }
  return {step,restore,read,bounce,remove:i=>active(balls[i],false),dispose};
}

