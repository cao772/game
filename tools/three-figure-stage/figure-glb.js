import {AnimationClip,VectorKeyframeTrack,QuaternionKeyframeTrack} from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';

const fields=[['position',3,VectorKeyframeTrack],['quaternion',4,QuaternionKeyframeTrack],['scale',3,VectorKeyframeTrack]];
const actions=[['idle','站姿',4],['gesture','招呼',2.7],['walk','行走',Math.PI*4/2.9]];

// Sample the real animation callbacks on a private instance. Leaves can move
// independently too (a beak, wing or jaw), so do not limit tracks to Groups.
function motionClips(figure){
  figure.animate(0,'idle');
  const nodes=[];
  figure.root.traverse(node=>{
    node.name=(node.name||node.type)+'_'+nodes.length;
    nodes.push({node,rest:fields.map(([field])=>node[field].toArray())});
  });
  const clips=[];
  for(const [mode,name,seconds] of actions){
    const times=[],steps=Math.ceil(seconds*18);
    const values=nodes.map(()=>fields.map(()=>null));
    for(let i=0;i<=steps;i++){
      const t=i*seconds/steps;times.push(t);figure.animate(t,mode);
      nodes.forEach(({node,rest},j)=>{
        fields.forEach(([field,width],k)=>{
          const batch=values[j];
          const transform=node[field];
          if(!batch[k]){
            const changed=Math.abs(transform.x-rest[k][0])>1e-5||Math.abs(transform.y-rest[k][1])>1e-5||
              Math.abs(transform.z-rest[k][2])>1e-5||(width===4&&Math.abs(transform.w-rest[k][3])>1e-5);
            if(!changed)return;
            batch[k]=[];for(let previous=0;previous<i;previous++)batch[k].push(...rest[k]);
          }
          transform.toArray(batch[k],batch[k].length);
        });
      });
    }
    const tracks=[];
    nodes.forEach(({node},j)=>fields.forEach(([field,,Track],k)=>{
      if(values[j][k])tracks.push(new Track(node.uuid+'.'+field,times,values[j][k]));
    }));
    if(tracks.length)clips.push(new AnimationClip(name,seconds,tracks).optimize());
  }
  figure.animate(0,'idle');
  return clips;
}
export async function figureGLB(figure){
  return new GLTFExporter().parseAsync(figure.root,{binary:true,trs:true,animations:motionClips(figure)});
}
