import * as T from 'three';
import {stride} from './jolt.js';
import {radius} from './charts.js';

// The moving parts share two instanced meshes. Flare, trail and fountain
// lights are packed into one point buffer in deck-local coordinates.
export function makeLights(deck,sim,level,low){
  const root=new T.Group();deck.add(root);
  const count=sim.spawn.length, n=low?100:240, tail=low?2:5;
  const gold=0xffb233, jade=0x20ffdc;
  const colors=[gold,jade,0xfff2c6].map(c=>new T.Color(c));
  const marble=new T.InstancedMesh(new T.SphereGeometry(radius,low?12:20,low?8:14),
    new T.MeshStandardMaterial({roughness:.23,metalness:.18,emissive:0x371a08}),count);
  const band=new T.InstancedMesh(new T.TorusGeometry(radius*.97,.023,4,20),
    new T.MeshBasicMaterial({color:0xfff6cf,toneMapped:false}),count);
  for(const mesh of [marble,band]){
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(mesh);
  }
  const atlas=document.createElement('canvas');atlas.width=atlas.height=96;
  const ctx=atlas.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
  for(const [d,c] of [[0,'#fff'],[.15,'#fffc'],[.4,'#ffffff59'],[1,'#ffffff00']])g.addColorStop(d,c);
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  const texture=new T.CanvasTexture(atlas);
  const points=new T.BufferGeometry(),total=count*(tail+2)+n;
  const positions=new T.BufferAttribute(new Float32Array(total*3),3);
  const tint=new T.BufferAttribute(new Float32Array(total*3),3);
  const size=new T.BufferAttribute(new Float32Array(total),1);
  for(const [name,a] of [['position',positions],['tint',tint],['diam',size]]){
    a.setUsage(T.DynamicDrawUsage);points.setAttribute(name,a);
  }
  const fx=new T.ShaderMaterial({
    uniforms:{spark:{value:texture},pixel:{value:24}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec3 tint;attribute float diam;uniform float pixel;varying vec3 shade;
      void main(){shade=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=diam*pixel;}`,
    fragmentShader:`uniform sampler2D spark;varying vec3 shade;void main(){
      vec4 texel=texture2D(spark,gl_PointCoord);gl_FragColor=vec4(shade,texel.a);
    }`
  });
  const sparks=new T.Points(points,fx);sparks.frustumCulled=false;root.add(sparks);
  const proxy=new T.Object3D(),pool=Array.from({length:n},()=>({age:10,life:0}));
  let index=0,head=0;
  function burst(side,x,z,how=12){
    for(let i=0;i<how;i++){
      const particle=pool[head++%n],a=Math.random()*Math.PI*2,s=.85+Math.random()*2.7;
      Object.assign(particle,{side,x,z,age:0,y:.25,vx:s*Math.sin(a),vz:s*Math.cos(a),
        vy:3+Math.random()*(how>15?9:4),life:.42+Math.random()*.48});
    }
  }
  function dot(x,y,z,c,s,a){
    positions.setXYZ(index,x,y,z);size.setX(index,s);
    tint.setXYZ(index,c.r*a,c.g*a,c.b*a);index++;
  }
  function update(time,dt,pixel){
    fx.uniforms.pixel.value=pixel;
    index=0;
    const p=sim.poses;
    let active=0;
    for(let i=0,k=0;i<count;i++,k+=stride){
      if(p[k+1]<0)continue;
      const x=p[k],y=p[k+1],z=p[k+2],c=colors[sim.spawn[i].kind];
      proxy.position.set(x,y,z);proxy.quaternion.fromArray(p,k+3);proxy.updateMatrix();
      marble.setMatrixAt(active,proxy.matrix);marble.setColorAt(active,c);
      band.setMatrixAt(active++,proxy.matrix);
      const fast=Math.min(1,Math.hypot(p[k+7],p[k+9])*.19);
      dot(x,y+.34,z,c,1.41,.58+fast*.32);
      dot(x,.032,z+.09,c,1.28,.35);
      if(fast<.22)continue;
      for(let m=1;m<=tail;m++){
        const t=m/tail;
        dot(x-p[k+7]*.109*t,y+.08,z-p[k+9]*.109*t,sim.state.rewinding?colors[1]:c,.53-.23*t,.7-.55*t);
      }
    }
    for(const ball of [marble,band]){ball.count=active;ball.instanceMatrix.needsUpdate=true;}
    if(marble.instanceColor)marble.instanceColor.needsUpdate=true;
    for(const b of pool){
      if(b.age>=b.life)continue;
      if(sim.state.rewinding){b.age=b.life;continue;}
      b.age+=dt;b.vy-=12*dt;b.y+=b.vy*dt;b.x+=b.vx*dt;b.z+=b.vz*dt;
      const life=Math.max(0,1-b.age/b.life);
      dot(b.x,b.y,b.z,colors[b.side],.09+.42*life,life);
    }
    points.setDrawRange(0,index);positions.needsUpdate=tint.needsUpdate=size.needsUpdate=true;
  }
  return {burst,update,dispose(){
    deck.remove(root);
    for(const item of [marble,band,sparks]){item.geometry.dispose();item.material.dispose();}
    marble.dispose();band.dispose();texture.dispose();
  }};
}

