import * as T from 'three';

// Flatten painted primitives onto their rigid parent. Keep every animated
// pivot, textured sign and authored transform. This is a bind-pose bake;
// it adds no frame callbacks or extra silhouette passes to the player.
export function bakeRigidInk(root,moving){
  root.updateWorldMatrix(true,true);
  const batches=new Map(),owned=new Set(),kept=new Set();
  const shared=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const direction=new T.Vector3(-.45,.64,.63).normalize();
  root.traverse(part=>{
    if(!part.isMesh || !part.material.userData?.inkPalette)return;
    const keep=moving.has(part)||part.children.length>0;
    const target=keep?part:part.parent;
    if(!batches.has(target))batches.set(target,{positions:[],colors:[],normals:[],indices:[],remove:[]});
    const batch=batches.get(target),geometry=part.geometry,p=geometry.attributes.position,n=geometry.attributes.normal;
    const base=batch.positions.length/3;
    const worldNormal=new T.Matrix3().getNormalMatrix(part.matrixWorld);
    const localNormal=new T.Matrix3().getNormalMatrix(part.matrix);
    const point=new T.Vector3(),normal=new T.Vector3(),bindNormal=new T.Vector3(),color=part.material.color;
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i);normal.fromBufferAttribute(n,i);
      bindNormal.copy(normal).applyNormalMatrix(worldNormal);
      if(!keep){point.applyMatrix4(part.matrix);normal.applyNormalMatrix(localNormal);}
      const value=direction.dot(bindNormal);
      const shadow=1-T.MathUtils.smoothstep(value,-.20,-.10),light=T.MathUtils.smoothstep(value,.38,.48);
      const gain=1-.38*shadow+.16*light;
      batch.positions.push(point.x,point.y,point.z);batch.normals.push(normal.x,normal.y,normal.z);
      batch.colors.push(color.r*gain*(1+.035*light),color.g*gain,color.b*(gain+.07*shadow));
    }
    if(geometry.index){for(const i of geometry.index.array)batch.indices.push(base+i);}
    else for(let i=0;i<p.count;i++)batch.indices.push(base+i);
    owned.add(geometry);owned.add(part.material);
    if(keep)kept.add(part);else batch.remove.push(part);
  });
  for(const [parent,b] of batches){
    const geometry=new T.BufferGeometry();
    for(const [key,data] of [['position',b.positions],['color',b.colors],['normal',b.normals]]){
      geometry.setAttribute(key,new T.Float32BufferAttribute(data,3));
    }
    geometry.setIndex(b.indices);geometry.computeBoundingSphere();
    if(kept.has(parent)){parent.geometry=geometry;parent.material=shared;}
    else parent.add(new T.Mesh(geometry,shared));
    for(const child of b.remove)child.removeFromParent();
  }
  // Input primitives can share geometry with an independently textured sign.
  root.traverse(part=>{owned.delete(part.geometry);for(const m of [].concat(part.material||[]))owned.delete(m);});
  for(const resource of owned)resource.dispose();
  if(batches.size===0)shared.dispose();
}
