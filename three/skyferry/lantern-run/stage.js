import * as T from 'three';
import {forge,enamel,joint} from '../airframe-forge.js';

const pi=Math.PI,tau=pi*2,flat=[-pi/2,0,0],both=[-1,1];
function paint(hex,light=.12,metalness=.14){
  const {r,g,b}=new T.Color(hex);
  return {r,g,b,roughness:.47,metalness,light,pigment:0};
}
const red=paint(0xad3021),wine=paint(0x541d29),ink=paint(0x112433);
const gold=paint(0xf8b956,.48,.53),wood=paint(0x9e502c),jade=paint(0x1c6c6d);
const wick=paint(0xffb640,1.7),paper=paint(0xffedac,1.55),silk=paint(0xff5524,1.1);
function stream(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}

// Longitudinal teak boards with fine foil marquetry. All the ornament
// lies flush with the playfield, including the two approach fans.
function marquetry(level){
  const c=document.createElement('canvas');c.width=1152;c.height=1536;
  const g=c.getContext('2d'),rng=stream(137);
  g.scale(96,96);g.translate(6,8);
  g.fillStyle='#27161d';g.fillRect(-6,-8,12,16);
  for(let i=0;i<24;i++){
    const x=i*.5-6;
    g.fillStyle=['#774137','#693432','#7f4435','#874a39','#74382d'][Math.floor(rng()*5)];
    g.fillRect(x+.013,-8,.479,16);
    g.fillStyle='#ffc27f51';g.fillRect(x+.021,-8,.013,16);
    for(let j=0;j<94;j++){
      const u=x+.027+rng()*.44,v=rng()*18-10;
      g.beginPath();g.moveTo(u,v);
      g.bezierCurveTo(u+.042,v+.77,u-.045,v+1.14,u,v+1.71+rng()*1.8);
      g.strokeStyle=j%3?'#340d171a':'#ffd59721';g.lineWidth=.004+rng()*.01;g.stroke();
    }
    for(let v=-8+rng()*4;v<8;v+=4.42){
      g.fillStyle='#401a23';g.fillRect(x,v,.5,.019);
      g.fillStyle='#eda85e80';g.fillRect(x+.1,v+.046,.041,.041);
    }
  }
  const shade=g.createRadialGradient(-1,-2,1,0,0,9.8);
  shade.addColorStop(0,'#fe9c4512');shade.addColorStop(.72,'#260e2d48');shade.addColorStop(1,'#140b238f');
  g.fillStyle=shade;g.fillRect(-6,-8,12,16);
  for(const w of [.132,.19,.272]){
    g.lineWidth=w===.19?.045:.016;g.strokeStyle='#ffd27db0';g.strokeRect(-6+w,-8+w,12-2*w,16-2*w);
  }
  g.save();g.translate(0,1.22);g.strokeStyle='#f3c47a61';g.lineWidth=.025;
  for(let j=0;j<12;j++){
    g.rotate(pi/6);g.beginPath();g.moveTo(0,.49);
    g.bezierCurveTo(-.61,1.4,-.22,1.84,0,2.32);
    g.bezierCurveTo(.22,1.84,.61,1.4,0,.49);g.stroke();
  }
  for(const r of [.37,.44,2.408,2.51]){g.beginPath();g.arc(0,0,r,0,tau);g.stroke();}
  g.restore();
  for(const {x,z,r,color} of level.sinks){
    g.save();g.translate(x,z);
    const tint='#'+color.toString(16).padStart(6,'0');
    const halo=g.createRadialGradient(0,0,r,0,0,r+1.41);
    halo.addColorStop(0,tint+'99');halo.addColorStop(1,tint+'00');
    g.fillStyle=halo;g.fillRect(-3,-3,6,6);
    g.strokeStyle=tint+'a0';g.lineWidth=.026;
    for(let j=-4;j<=4;j++){
      g.save();g.rotate(j*.27);g.beginPath();g.moveTo(-.19,r+.15);
      g.quadraticCurveTo(-.22,r+.39,0,r+(j%2?.5:.79));
      g.quadraticCurveTo(.22,r+.39,.19,r+.15);g.stroke();g.restore();
    }
    g.restore();
  }
  for(const {x,z,r} of level.posts){
    const shadow=g.createRadialGradient(x,z,r*.45,x,z,r+.52);
    shadow.addColorStop(0,'#14071ad9');shadow.addColorStop(1,'#210b1700');
    g.fillStyle=shadow;g.fillRect(x-r-.6,z-r-.6,r*2+1.2,r*2+1.2);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return map;
}

function lamp(f,node,x,y,z,r){
  f.rod(node,silk,[x,y-r,z],[x,y+r,z],r*.87,r,10);
  f.rod(node,wick,[x,y-r*.66,z],[x,y+r*.65,z],r*1.03,r*1.06,10);
  for(const s of both)f.rod(node,gold,[x,y+s*r-.035,z],[x,y+s*r+.035,z],r*.67,r*.67,8);
  for(let j=0;j<6;j++){
    const a=j*pi/3,u=x+r*Math.cos(a),v=z+r*Math.sin(a);
    f.rod(node,red,[u,y-r,v],[u,y+r,v],.014,.014,4);
  }
  f.rod(node,paper,[x,y+r,z],[x,y+r+.059,z],r*.42,r*.28,8);
}

function ship(f,deck,level){
  const boards=new T.PlaneGeometry(12,16);boards.rotateX(-pi/2);
  const map=marquetry(level);
  deck.add(new T.Mesh(boards,new T.MeshBasicMaterial({map})));
  f.hull(deck,wine,[[-10.08,.24,.39,0,-.37],[-9.21,3.9,.88,0,-.9],
    [-8.31,6.27,1.46,0,-1.48,.031],[8.29,6.27,1.46,0,-1.48,.031],
    [8.82,4.54,1.14,0,-1.19],[9.17,.62,.91,0,-.98]],'z');
  for(const s of both){
    for(const cross of [false,true]){
      const rail=(style,y,width,h,offset)=>{
        const edge=s*((cross?8:6)+offset);
        f.block(deck,style,cross?[0,y,edge]:[edge,y,0],cross?[12.59,h,width]:[width,h,16]);
      };
      rail(wine,.097,.31,.475,.155);rail(red,.31,.279,.294,.14);
      rail(gold,.415,.285,.037,.143);rail(gold,.079,.333,.046,.159);
      rail(ink,.479,.322,.078,.161);
      const n=cross?6:8;
      for(let j=-n;j<n;j++){
        const u=j+.5,v=s*((cross?8:6)+.157);
        f.block(deck,copperColor(j),cross?[u,.524,v]:[v,.524,u],cross?[.852,.027,.14]:[.14,.027,.852]);
      }
    }
    for(const y of [-.45,-1.17,-1.77]){
      const x=s*6.29;
      f.wire(deck,gold,[[s*.17,y+.33,-10.01],[s*4.03,y,-9.22],[x,y,-8.12],[x,y,-4],
        [x,y,4],[x,y,8.17],[s*4,y,8.94],[s*.59,y,9.18]],.037);
    }
    for(let i=-4;i<=4;i++){
      const x=s*6.16,z=i*2;
      f.block(deck,red,[x,.284,z],[.356,.699,.326]);
      f.block(deck,gold,[x,.611,z],[.386,.067,.386]);
      f.block(deck,jade,[x,.688,z],[.271,.087,.265]);
      f.rod(deck,wick,[x,.738,z],[x,.795,z],.079,.051,7);
      f.rod(deck,red,[s*6.278,-1.91,z],[s*6.278,-.084,z],.092,.119,7);
      if(Math.abs(i)===4){
        f.rod(deck,gold,[x,.69,z],[x,1.55,z],.042,.031,6);
        f.rod(deck,gold,[x,1.51,z],[s*6.54,1.57,z],.045,.045,6);
        lamp(f,deck,s*6.51,1.23,z,.248);
      }
    }
    for(let i=0;i<4;i++){
      const x=s*(.41+i*.54);
      f.wire(deck,i%2?red:gold,[[x,.09,-8.42],[x*1.19,.29,-8.76],[x*1.36,.61,-9.09],[x*1.61,.95-i*.17,-9.21+i*.12]],.081);
    }
  }
  f.rod(deck,red,[0,-.42,-9.28],[0,.66,-9.28],.412,.173,9);
  f.ring(deck,gold,[0,.883,-9.29],.499,.045,[-.52,0,0]);
  lamp(f,deck,0,.887,-9.29,.274);
  for(const {x,z,r} of level.posts){
    f.rod(deck,wine,[x,0,z],[x,.74,z],r,r,16);
    f.rod(deck,jade,[x,.21,z],[x,.668,z],r+.002,r+.002,16);
    for(const y of [.078,.178,.674,.757])f.rod(deck,gold,[x,y-.026,z],[x,y+.026,z],r,r,16);
    f.rod(deck,ink,[x,.78,z],[x,.805,z],.94*r,.89*r,16);
    for(let i=0;i<6;i++){
      const a=i*pi/3;
      f.block(deck,gold,[x+.47*r*Math.sin(a),.811,z+.47*r*Math.cos(a)],[r*.155,.018,.54*r],[0,a,0]);
    }
    f.rod(deck,red,[x,.804,z],[x,.822,z],.23*r,.23*r,8);
  }
  return map;
}
function copperColor(i){return i%2===0?gold:wood;}

function well(f,deck,{x,z,r,color}){
  const node=joint(deck,'收光井',x,0,z);
  const glow=paint(color,1.14);
  f.rod(node,ink,[0,.002,0],[0,.021,0],r,r,48);
  for(const [radius,hue,gauge] of [[r+.105,gold,.024],[r,ink,.081],[r-.113,glow,.027],[r*.63,jade,.021]])
    f.ring(node,hue,[0,.043,0],radius,gauge,flat,tau,48);
  for(let i=0;i<24;i++){
    const a=i*tau/24;
    f.block(node,i%3?gold:paper,[Math.sin(a)*r,.132,Math.cos(a)*r],[.031,.024,.141],[0,a,0]);
  }
  const arc=new T.Mesh(new T.TorusGeometry(r,.063,6,96),
    new T.MeshBasicMaterial({color}));
  arc.rotation.set(-pi/2,0,-pi/2);arc.position.y=.166;node.add(arc);
  const core=new T.Mesh(new T.CircleGeometry(r*.88,48),new T.ShaderMaterial({
    uniforms:{hue:{value:new T.Color(color)},light:{value:0},time:{value:0}},
    vertexShader:`
      varying vec2 point;
      void main(){point=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,fragmentShader:`
      varying vec2 point;uniform vec3 hue;uniform float time,light;
      void main(){
        float d=length(point),a=atan(point.y,point.x+.0001);
        float swirl=pow(.5+.5*cos(a*5.+d*11.-time*2.2),4.)*d;
        float power=.021+.17*light+(.37+.32*light)*pow(d,5.)+.21*swirl;
        gl_FragColor=vec4(vec3(.007,.009,.028)+hue*power,1.);
        #include <colorspace_fragment>
      }
    `
  }));
  core.rotation.x=-pi/2;core.position.y=.033;node.add(core);
  const lantern=new T.PointLight(color,2,4.1,1.8);lantern.position.set(0,.92,0);node.add(lantern);
  return (t,value,finale)=>{
    arc.geometry.setDrawRange(0,Math.floor(value*96)*36);
    core.material.uniforms.time.value=t;
    core.material.uniforms.light.value=value+finale*.78;
    lantern.intensity=1.55+value*2.13+finale*4.22;
  };
}

function nightSea(scene,f,low){
  const sea=new T.Mesh(new T.PlaneGeometry(125,125),new T.ShaderMaterial({
    uniforms:{t:{value:0},lean:{value:new T.Vector2()},show:{value:0}},
    vertexShader:`
      varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      uniform float t,show;uniform vec2 lean;varying vec2 p;
      void main(){
        float wave=sin(p.y*4.9+t*1.8+sin(p.x*2.+p.y*.7))*.5+.5;
        float chop=sin(p.y*19.-t*1.4+sin(p.x*4.1+p.y*2.1)*1.8+wave*2.)*.5+.5;
        float glint=smoothstep(.61,.96,wave*.42+chop*.58);
        float moon=1.-smoothstep(.1,6.,abs(p.x-9.+p.y*.19+wave));
        float lights=pow(.5+.5*cos(p.x*2.3+wave*1.6+chop*.6),6.);
        vec3 water=mix(vec3(.002,.013,.044),vec3(.011,.097,.135),.63*wave+.21*chop);
        water+=vec3(.102,.47,.54)*moon*(.053+glint*.72);
        water+=vec3(.81,.221,.038)*lights*glint*(.48+.37*show);
        vec2 edge=abs(p+lean*.16)-vec2(6.07,8.17);
        float d=length(max(edge,vec2(0.)));
        float foam=abs(d-.51-.21*wave-.093*chop);
        water*=.34+.66*smoothstep(.22,1.98,d);
        water+=vec3(.11,.46,.52)*(1.-smoothstep(.04,.35,foam))*chop;
        water+=vec3(.59,.131,.016)*glint*(1.-smoothstep(.5,1.91,d));
        gl_FragColor=vec4(water,1.);
        #include <colorspace_fragment>
      }
    `
  }));
  sea.rotation.x=-pi/2;sea.position.y=-2.3;scene.add(sea);
  const rng=stream(741),floaters=[];
  for(const [x,z,yaw] of [[-9.8,-6,-.43],[10.6,1.9,.67],[-13.2,4.3,-1.12],[8.5,-12,.3]]){
    const boat=joint(scene,'夜渡',x,-2.29,z);boat.rotation.y=yaw;
    f.hull(boat,wood,[[-2.24,.04,.205,0,.36],[-1.3,.61,.32,0,.09],[1.17,.64,.31,0,.09],[2.11,.24,.25,0,.24]],'z');
    f.hull(boat,jade,[[-.85,.62,.45,0,.57,.41],[.91,.62,.45,0,.57,.41]],'z');
    for(const v of [-.86,-.06,.92])
      f.ring(boat,gold,[0,.438,v],.603,.024,[0,0,0],pi,12);
    lamp(f,boat,0,.71,-1.48,.217);
    floaters.push(boat);
  }
  for(let j=0;j<(low?27:55);j++){
    const s=j%2?1:-1,x=s*(7.4+9.7*rng()),z=-15+24*rng();
    const raft=joint(scene,'河灯',x,-2.29,z);
    f.rod(raft,red,[0,-.12,0],[0,.109,0],.171,.248,6);
    f.rod(raft,j%4?wick:paper,[0,.1,0],[0,.304,0],.113,.151,6);
    f.rod(raft,silk,[0,.091,0],[0,.125,0],.218,.216,6);
    floaters.push(raft);
  }
  return (time,x,z,show)=>{
    const u=sea.material.uniforms;
    u.t.value=time;u.lean.value.set(x,z);u.show.value=show;
    for(let i=0;i<floaters.length;i++){
      const boat=floaters[i],a=time*1.44+i*1.347;
      boat.position.y=-2.29+.071*Math.sin(a);
      boat.rotation.z=.079*Math.sin(a*1.3);
    }
  };
}

export function createStage({low=false,level}){
  const scene=new T.Scene();
  scene.background=new T.Color(0x081830);
  const deck=joint(scene,'潮灯船');
  const key=new T.DirectionalLight(0xffdfa9,2.39);key.position.set(-5,8,3);
  const rim=new T.DirectionalLight(0x6ae3ff,1.89);rim.position.set(7,4,-8);
  scene.add(key,rim,new T.HemisphereLight(0xbadaff,0x793643,1.46));
  const f=forge(enamel().material);
  const map=ship(f,deck,level);
  const wells=level.sinks.map(sink=>well(f,deck,sink));
  const tide=nightSea(scene,f,low);
  f.finish();
  // Capture only stage resources, before callers attach beads and effects.
  const owned=new Set([map]);
  scene.traverse(object=>{
    if(!object.isMesh)return;
    object.castShadow=false;object.receiveShadow=false;
    owned.add(object.geometry);owned.add(object.material);
  });
  let show=0;
  return {scene,deck,
    update({time,dt,tiltX,tiltZ,ratios,celebrate}){
      show+=((celebrate?1:0)-show)*(1-Math.exp(-dt*4));
      tide(time,tiltX,tiltZ,show);
      for(let i=0;i<wells.length;i++)wells[i](time,T.MathUtils.clamp(ratios[i],0,1),show);
    },
    dispose(){
      for(const asset of owned)asset.dispose();
      owned.clear();
    }
  };
}
