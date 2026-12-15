import * as T from 'three';

// Each moving part gets one indexed mesh. The fourth surface component
// selects a livery pigment; fixed metal, recesses and luminous inlays retain
// their own physical properties when the player changes the paint finish.
function alloy(color, roughness, metalness, light=0, pigment=0) {
  const {r,g,b}=new T.Color(color);
  return {r,g,b,roughness,metalness,light,pigment};
}
export const base=alloy(0xffffff,-1,0,0,1);
export const trim=alloy(0xffffff,-1,0,0,2);
export const light=alloy(0xffffff,.24,.16,1.8,3);
export const filament=alloy(0xffffff,.23,.12,.65,3);
export const whiteHot=alloy(0xebffff,.21,.08,3.0);
export const amber=alloy(0xffad42,.28,.16,.84);
export const brass=alloy(0xe9b763,.29,.74);
export const champagne=alloy(0xf4daa4,.25,.63);
export const steel=alloy(0x8c9baa,.34,.72);
export const nickel=alloy(0xc0cbd0,.23,.79);
export const gunmetal=alloy(0x3d4a5a,.36,.62);
export const ink=alloy(0x182535,.35,.40);
export const gasket=alloy(0x0c1622,.79,.09);
export const glass=alloy(0x123849,.13,.48);
export const scarlet=alloy(0xd45239,.36,.3);

export function enamel(){
  const primary=new T.Color('#edf5f3'),secondary=new T.Color('#126b76'),glow=new T.Color('#56f6ff');
  const pulse={value:1};
  const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.37,roughness:.29});
  material.name='天渡 · 分区烤漆与金属';
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      skyPaint:{value:primary},skyAccent:{value:secondary},skyGlow:{value:glow},skyPulse:pulse
    });
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`
      #include <common>
      attribute vec4 hullSurface;
      uniform vec3 skyPaint, skyAccent, skyGlow;
      varying vec3 vHullSurface;
    `).replace('#include <color_vertex>',`
      #include <color_vertex>
      vHullSurface=hullSurface.xyz;
      if (hullSurface.w > 2.5) vColor.rgb*=skyGlow;
      else if (hullSurface.w > 1.5) vColor.rgb*=skyAccent;
      else if (hullSurface.w > .5) vColor.rgb*=skyPaint;
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
      #include <common>
      varying vec3 vHullSurface;
      uniform float skyPulse;
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      if(vHullSurface.x>=0.) {
        roughnessFactor=vHullSurface.x;
        metalnessFactor=vHullSurface.y;
      }
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=vHullSurface.z*skyPulse*diffuseColor.rgb;
    `);
  };
  function paint(options){
    if(options.primary)primary.set(options.primary);
    if(options.secondary)secondary.set(options.secondary);
    if(options.glow)glow.set(options.glow);
    const finish=options.finish;
    if(finish==='ceramic'){material.roughness=.27;material.metalness=.24;}
    if(finish==='metal'){material.roughness=.24;material.metalness=.73;}
    if(finish==='matte'){material.roughness=.66;material.metalness=.15;}
  }
  return {material,paint,glow,pulse};
}

export function joint(parent,name,x=0,y=0,z=0){
  const node=new T.Group();
  node.name=name;node.position.set(x,y,z);parent.add(node);
  return node;
}
export function pin(parent,name,point){
  const node=new T.Object3D();node.name=name;node.position.fromArray(point);parent.add(node);return node;
}

const axisY=new T.Vector3(0,1,0);
const unit=new T.Vector3(1,1,1);
const toVec=p=>new T.Vector3().fromArray(p);
const identity=new T.Quaternion();
const fromEuler=angles=>new T.Quaternion().setFromEuler(new T.Euler(...angles));

// Long edges stay straight while the return bevel catches small glints when banked.
// Rows progress along one axis. Coordinates in the other two axes can drift to
// offset the knee, form the chest keel, or sweep a flight surface backwards.
function form(rows,axis){
  const positions=[],indices=[];
  for(const [t,w,d,a=0,b=0,cut=.32] of rows){
    const u=w*(1-cut),v=d*(1-cut);
    const corners=[[u,-d],[w,-v],[w,v],[u,d],[-u,d],[-w,v],[-w,-v],[-u,-d]];
    for(const [x,z] of corners){
      if(axis==='y')positions.push(x+a,t,z+b);
      else if(axis==='x')positions.push(t,a-x,z+b);
      else positions.push(x+a,b-z,t);
    }
  }
  const top=(rows.length-1)*8;
  for(let start=0;start<top;start+=8){
    for(let j=0;j<8;j++){
      const i=start+j,k=start+(j+1)%8;
      indices.push(i,i+8,k,k,i+8,k+8);
    }
  }
  for(let j=1;j<=6;j++)indices.push(0,j,j+1,top,top+j+1,top+j);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);
  const faceted=geo.toNonIndexed();
  geo.dispose();faceted.computeVertexNormals();
  return faceted;
}

// The builder discards the individual primitives once they have been packed.
export function forge(material){
  const batches=new Map();
  const coord=new T.Vector3(),normal=new T.Vector3(),normalMatrix=new T.Matrix3(),matrix=new T.Matrix4();
  function add(part,style,geo,origin=[0,0,0],rotation=identity){
    let batch=batches.get(part);
    if(!batch){
      batch={points:[],normals:[],surface:[],colors:[],indices:[]};
      batches.set(part,batch);
    }
    matrix.compose(toVec(origin),rotation,unit);
    normalMatrix.getNormalMatrix(matrix);
    const {position,normal:source}=geo.attributes;
    const first=batch.points.length/3;
    for(let i=0;i<position.count;i++){
      coord.fromBufferAttribute(position,i).applyMatrix4(matrix);
      normal.fromBufferAttribute(source,i).applyMatrix3(normalMatrix);
      batch.points.push(coord.x,coord.y,coord.z);
      batch.normals.push(normal.x,normal.y,normal.z);
      batch.colors.push(style.r,style.g,style.b);
      batch.surface.push(style.roughness,style.metalness,style.light,style.pigment);
    }
    if(geo.index){for(const i of geo.index.array)batch.indices.push(first+i);}
    else for(let i=0;i<position.count;i++)batch.indices.push(first+i);
    geo.dispose();
  }
  function hull(part,style,rows,axis='y'){
    add(part,style,form(rows,axis));
  }
  function panel(part,style,outline,z,depth=.04,bevel=.008){
    const shape=new T.Shape(outline.map(p=>new T.Vector2(...p)));
    const geo=new T.ExtrudeGeometry(shape,{
      steps:1,depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1
    });
    add(part,style,geo,[0,0,z-depth*.5]);
  }
  function block(part,style,pos,size,rot=[0,0,0]){
    add(part,style,new T.BoxGeometry(...size),pos,fromEuler(rot));
  }
  function rod(part,style,from,to,radius,tip=radius,segments=10){
    const d=toVec(to).sub(toVec(from));
    const h=d.length();
    const middle=toVec(from).addScaledVector(d,.5).toArray();
    const q=new T.Quaternion().setFromUnitVectors(axisY,d.normalize());
    add(part,style,new T.CylinderGeometry(tip,radius,h,segments),middle,q);
  }
  function ring(part,style,center,radius,gauge,rot=[0,0,0],arc=Math.PI*2,sides=28){
    add(part,style,new T.TorusGeometry(radius,gauge,6,sides,arc),center,fromEuler(rot));
  }
  function wire(part,style,points,radius){
    const path=new T.CatmullRomCurve3(points.map(toVec));
    add(part,style,new T.TubeGeometry(path,points.length*3,radius,6,false));
  }
  function finish(){
    for(const [part,batch] of batches){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(batch.points,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(batch.normals,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(batch.colors,3));
      geo.setAttribute('hullSurface',new T.Float32BufferAttribute(batch.surface,4));
      geo.setIndex(batch.indices);geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,material);mesh.name=part.name+' · 甲片';
      mesh.castShadow=true;mesh.receiveShadow=true;
      part.add(mesh);
    }
    batches.clear();
  }
  return {hull,panel,block,rod,ring,wire,finish};
}
