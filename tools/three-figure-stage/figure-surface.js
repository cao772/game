import * as T from 'three';

// u runs around the perimeter. Duplicate UV vertices at the seam share a normal.
export function surfaceGeometry(columns, rows, point, {wrap=true, reverse=false}={}) {
  const positions=[], uv=[], indices=[];
  for(let j=0;j<=rows;j++) {
    for(let i=0;i<=columns;i++) {
      const u=i/columns, v=j/rows;
      positions.push(...point(u,v)); uv.push(u,v);
      if(i===columns || j===rows) continue;
      const a=j*(columns+1)+i, b=a+1, c=a+columns+1, d=c+1;
      indices.push(...(reverse?[a,c,b,b,c,d]:[a,b,c,b,d,c]));
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  if(wrap) {
    const normals=geometry.attributes.normal, start=new T.Vector3(), end=new T.Vector3();
    for(let j=0;j<=rows;j++) {
      const a=j*(columns+1), b=a+columns;
      start.fromBufferAttribute(normals,a).add(end.fromBufferAttribute(normals,b)).normalize();
      normals.setXYZ(a,start.x,start.y,start.z); normals.setXYZ(b,start.x,start.y,start.z);
    }
  }
  return geometry;
}

// Rounded, tapered cross sections keep a lock of hair or feather solid in profile.
export function sweptBlade(points,widths,facing,thickness=.32) {
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal');
  const samples=(points.length-1)*4;
  const frames=Array.from({length:samples+1},(_,i)=>{
    const v=i/samples, t=curve.getTangent(v), outer=new T.Vector3(...facing);
    outer.addScaledVector(t,-outer.dot(t));
    if(outer.lengthSq()<.005) {
      outer.set(Math.abs(t.y)<.8?0:1,Math.abs(t.y)<.8?1:0,0);
      outer.addScaledVector(t,-outer.dot(t));
    }
    outer.normalize();
    const section=v*(widths.length-1), k=Math.min(Math.floor(section),widths.length-2);
    return {p:curve.getPoint(v),side:outer.clone().cross(t).normalize(),outer,
      w:T.MathUtils.lerp(widths[k],widths[k+1],section-k)};
  });
  return surfaceGeometry(8,samples,(u,v)=>{
    const {p,side,outer,w}=frames[Math.round(v*samples)],angle=u*Math.PI*2;
    return p.clone().addScaledVector(side,w*Math.cos(angle))
      .addScaledVector(outer,w*thickness*Math.sin(angle)).toArray();
  });
}
