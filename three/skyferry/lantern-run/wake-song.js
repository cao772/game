import * as T from 'three';
import {forge} from '../airframe-forge.js';

// Each pair of arrivals writes one gate. Side controls lateral motion,
// spacing between notes influences both the distance and the harmony.
export function writeRoute(song){
  const voices=[0,0];
  const points=[new T.Vector3(0,516,1460)];
  const gates=[];
  let x=0,z=1460;
  for(let i=0;i<song.beats.length;i+=2){
    const pair=song.beats.slice(i,i+2).map(beat=>{
      const side=beat&1;
      return {side,rank:++voices[side],pause:beat>>1};
    });
    const [a,b]=pair;
    const bar=i/2;
    x=x*.8+((a.side?1:-1)*32+(b.side?1:-1)*14);
    z-=128+(a.pause+b.pause)*2.5;
    const y=520+41*Math.sin((bar+1)*.69)+(b.side?12:-12)+b.pause*2;
    const center=new T.Vector3(x,y,z);
    points.push(center);
    gates.push({center,pair});
  }
  return {points,gates,index:0,perfect:0,source:song.index,normal:new T.Vector3(0,0,-1),radius:32};
}

// Each gate has just two enamel assemblies. The central eleven-metre
// ring carries the second note and never rotates with the hanging lanterns.
const hues=[0xffb246,0x4affed],pi=Math.PI,tau=pi*2;
const white={r:1,g:1,b:1},shadow={r:.121,g:.07,b:.052},brass={r:.92,g:.64,b:.31};
function shapes(detail){
  const rim=new T.Group(),heart=new T.Group(),f=forge(null);
  const polar=(a,r,z=0)=>[r*Math.cos(a),r*Math.sin(a),z];
  f.ring(rim,white,[0,0,0],32,.59,[0,0,0],tau,76);
  f.ring(rim,shadow,[0,0,-.25],33.02,.54,[0,0,0],tau,76);
  f.ring(heart,white,[0,0,.04],11,.25,[0,0,0],tau,54);
  if(detail){
    for(let j=0;j<12;j++){
      const a=tau*j/12;
      f.ring(rim,brass,[0,0,0],34.1,.176,[0,0,a+.022],pi/6-.044,10);
      f.block(rim,white,polar(a,34),[2.12,2.12,.54],[0,0,a+pi/4]);
      f.block(rim,shadow,polar(a,34,.364),[.87,.87,.26],[0,0,a+pi/4]);
      f.ring(heart,white,[0,0,0],12.07,.097,[0,0,a],.298,6);
      if(j%3===0){
        f.block(heart,white,polar(a,12),[1.24,1.24,.61],[0,0,a+pi/4]);
        for(const s of [-1,1])f.wire(rim,white,[polar(a,39),polar(a+s*.079,36.1),
          polar(a+s*.22,35.2),polar(a+s*.297,36.4)],.187);
      }
    }
  }
  for(const s of [-1,1]){
    const x=s*37.35;
    f.rod(rim,brass,[s*31,3,0],[s*40.5,5.44,0],.44,.14,6);
    f.rod(rim,white,[x,4.68,0],[x,2.72,0],.14,.14,5);
    f.rod(rim,white,[x,-2.67,0],[x,2.67,0],2.28,2.28,10);
    for(const k of [-1,1]){
      const y=k*2.73;
      f.rod(rim,shadow,[x,y-.26,0],[x,y+.26,0],1.92,1.91,10);
      if(detail){
        f.rod(rim,brass,[x,y-.067,.01],[x,y+.067,.01],2.11,2.11,10);
        f.wire(rim,brass,[[x+k*1.1,-2.66,1.05],[x+k*1.41,0,1.95],[x+k*1.1,2.66,1.05]],.091);
      }
    }
    f.rod(rim,brass,[x,-3,0],[x,-7.1,0],.11,.49,5);
    f.block(rim,white,[x,-4.27,0],[1.17,1.17,.56],[0,0,pi/4]);
  }
  f.finish();
  return [rim.children[0].geometry,heart.children[0].geometry];
}

function halo(parent){
  const material=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
    uniforms:{first:{value:new T.Color()},second:{value:new T.Color()},t:{value:0}},
    vertexShader:`
      varying vec2 q;
      void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,fragmentShader:`
      varying vec2 q; uniform vec3 first,second; uniform float t;
      float fall(float x){return 1./(1.+x*x);}
      void main(){
        float r=length(q);
        float lamps=length(abs(q)-vec2(37.35,0.));
        float shimmer=.71+.21*sin(atan(q.y,q.x+.0001)*6.+t*3.)+.08*sin(t*7.);
        float a=.45*fall((r-32.)*.54)+.52*fall(lamps*.248);
        float b=shimmer*.42*fall((r-11.)*.88);
        gl_FragColor=vec4((a*first+b*second)/max(.001,a+b),a+b);
        #include <colorspace_fragment>
      }
    `
  });
  const veil=new T.Mesh(new T.PlaneGeometry(98,87),material);
  parent.add(veil);return material.uniforms;
}

// The inner voice follows the actual note delay. The paired curved
// brushstrokes and their flying paper tabs share a single instance buffer.
function flourish(root){
  const brush=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}),216);
  brush.frustumCulled=false;brush.visible=false;root.add(brush);
  const stamp=new T.Object3D(),color=new T.Color(),direction=new T.Vector3();
  const colors=[new T.Color(),new T.Color()];
  let age=2,voices=1,delay=0;
  function start(route,i,double){
    const {center,pair}=route.gates[i];
    brush.position.copy(center);
    direction.subVectors(center,route.points[i]).normalize();
    voices=double?2:1;age=0;delay=.09+pair[1].pause*.041;
    for(let n=0;n<2;n++)colors[n].setHex(hues[pair[n].side]);
  }
  function update(dt){
    age+=dt;let count=0;
    for(let n=0;n<voices;n++){
      const u=(age-n*delay)/.91;
      if(u<0||u>=1)continue;
      const fade=(1-u)**1.32,spin=n?-1:1;
      for(let k=0;k<3;k++)for(let j=0;j<36;j++){
        const v=j/35,tab=j%5===0;
        const a=k*tau/3+spin*(v*1.82+u*(1.45+.51*v))+.79*n;
        const r=(n?11:32)+u*(11+v*12)+u*Math.sin(17*v)*3+(tab?u*4:0);
        stamp.position.copy(direction).multiplyScalar(age*92+u*19*v);
        stamp.position.x+=Math.cos(a)*r;stamp.position.y+=Math.sin(a)*r+u*u*12;
        stamp.rotation.set(tab?u*8:0,0,a+(tab?u*6:.01));
        stamp.scale.set((tab?1.13:.15+.53*v)*fade,(tab?2.78:r*.042)*fade,.51*fade);
        stamp.updateMatrix();brush.setMatrixAt(count,stamp.matrix);
        color.copy(colors[n]).lerp(white,tab?.76:.23*v);
        brush.setColorAt(count++,color);
      }
    }
    brush.count=count;brush.visible=count>0;
    if(count){brush.instanceMatrix.needsUpdate=true;brush.instanceColor.needsUpdate=true;}
    return brush.visible||age<delay&&voices===2;
  }
  return {start,update,reset(){age=2;brush.visible=false;voices=1;}};
}

export function skyChimes(scene){
  const root=new T.Group();root.name='两岸灯谱';scene.add(root);
  const fine=shapes(true),far=shapes(false);
  const gates=Array.from({length:6},(_,i)=>{
    const group=new T.Group();root.add(group);
    const parts=(i===0?fine:far).map(geometry=>{
      const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false});
      const mesh=new T.Mesh(geometry,m);group.add(mesh);return mesh;
    });
    return {group,parts};
  });
  const shine=halo(gates[0].group),echo=flourish(root);
  const trace=new T.BufferGeometry();
  const path=new T.Points(trace,new T.PointsMaterial({size:1.1,color:0xffdf9d,opacity:.76,
    transparent:true,depthWrite:false,toneMapped:false}));
  path.frustumCulled=false;root.add(path);
  const coords=new Float32Array((18*14+1)*3);
  const positions=new T.BufferAttribute(coords,3);trace.setAttribute('position',positions);
  let old=null,index=0,perfect=0;
  return (route,time,dt=1/60,active=true)=>{
    if(!active){
      old=null;root.visible=false;echo.reset();return;
    }
    // The voyage clears its route synchronously on the final crossing.
    // Read our retained reference once, before hiding its final gate.
    if(old&&(!route||route===old)&&old.index>index){
      echo.start(old,old.index-1,old.perfect>perfect);
    }
    if(route&&route!==old){
      echo.reset();
      const curve=new T.CatmullRomCurve3(route.points);
      curve.getPoints(route.gates.length*14).forEach((v,i)=>v.toArray(coords,i*3));
      positions.needsUpdate=true;
    }
    old=route;
    const ringing=echo.update(dt);
    root.visible=!!route||ringing;
    path.visible=!!route;
    if(!route){for(const gate of gates)gate.group.visible=false;return;}
    index=route.index;perfect=route.perfect;
    trace.setDrawRange(index*14,(route.gates.length-index)*14+1);
    for(let k=0;k<gates.length;k++){
      const {group,parts}=gates[k],source=route.gates[index+k];
      group.visible=!!source;
      if(!source)continue;
      group.position.copy(source.center);
      for(let i=0;i<2;i++){
        const part=parts[i];
        part.material.color.setHex(hues[source.pair[i].side]);
        part.material.opacity=k?.66/(k*.64+.56):1;
        part.visible=!i||!k;
      }
      if(!k){
        shine.t.value=time;
        shine.first.value.copy(parts[0].material.color);
        shine.second.value.copy(parts[1].material.color);
        parts[1].rotation.z=time*(source.pair[1].side?.35:-.35);
      }
    }
  };
}
