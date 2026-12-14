import * as T from 'three';

// Store historical world positions, never the aircraft's local velocity. Two
// vertices per sample keep turns and rolls continuous even at low frame rates.
export function wake(scene,anchors,low){
  const steps=low?26:56, tint=new T.Color(), q=new T.Vector3(), side=new T.Vector3(), dir=new T.Vector3();
  const indices=[];
  for(let i=0;i<(steps-1)*2;i+=2)indices.push(i,i+1,i+2,i+1,i+3,i+2);
  const lines=Object.entries(anchors).map(([name,anchor])=>{
    const jet=name.startsWith('jet'), points=Array.from({length:steps},()=>new T.Vector3());
    const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(steps*6),3).setUsage(T.DynamicDrawUsage);
    const uv=new T.BufferAttribute(new Float32Array(steps*4),2);
    for(let i=0;i<steps;i++){uv.setXY(i*2,0,i/(steps-1));uv.setXY(i*2+1,1,i/(steps-1));}
    geo.setIndex(indices);geo.setAttribute('position',pos);geo.setAttribute('uv',uv);
    const mat=new T.ShaderMaterial({uniforms:{tint:{value:tint},amount:{value:1}},
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
      forceSinglePass:true,vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v; uniform vec3 tint;uniform float amount;
        void main(){
          float s=abs(v.x*2.-1.),a=(1.-s)*(1.-s)*(1.-v.y);
          gl_FragColor=vec4(mix(tint,vec3(1.),pow(a,3.)),a*amount);
          #include <colorspace_fragment>
        }`});
    const obj=new T.Mesh(geo,mat);obj.frustumCulled=false;obj.renderOrder=4;scene.add(obj);
    return {jet,anchor,points,pos,obj};
  });
  let clear=true,elapsed=0;
  return {reset(){clear=true;for(const l of lines)l.obj.visible=false;},update(camera,dt,speed,boost,color){
    tint.set(color);elapsed+=dt;
    const advance=elapsed>=.016;
    if(advance)elapsed%=.016;
    for(const {jet,anchor,points,pos,obj} of lines){
      obj.visible=speed>10;if(!obj.visible)continue;
      anchor.getWorldPosition(q);
      if(clear||q.distanceToSquared(points[0])>1600)for(const pt of points)pt.copy(q);
      if(advance)for(let i=steps-1;i>0;i--)points[i].copy(points[i-1]);
      points[0].copy(q);
      obj.material.uniforms.amount.value=(jet ? .49:.37)+boost*.58;
      for(let i=0;i<steps;i++){
        const a=points[i],k=i/(steps-1);
        dir.subVectors(points[Math.min(steps-1,i+1)],points[Math.max(0,i-1)]);
        side.subVectors(camera.position,a).cross(dir).normalize().multiplyScalar((jet ? .34:.093)*(1+boost*1.6)*(1+k));
        pos.setXYZ(i*2,a.x-side.x,a.y-side.y,a.z-side.z);pos.setXYZ(i*2+1,a.x+side.x,a.y+side.y,a.z+side.z);
      }
      pos.needsUpdate=true;
    }
    clear=speed<=10;
  }};
}
