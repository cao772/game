import * as T from 'three';

// Several figures can share a palette or mesh primitive while in the same scene.
const owners = new Map();
export function stageFigure(model) {
  const group = new T.Group();
  group.add(model.root);
  const bounds = new T.Box3().setFromObject(model.root);
  if (bounds.isEmpty()) throw new Error('Cannot stage an empty figure');
  const center = bounds.getCenter(new T.Vector3());
  group.position.set(-center.x, -bounds.min.y, -center.z);
  const root = new T.Group();
  root.add(group);
  const size = bounds.getSize(new T.Vector3());
  let focus;
  if(model.focus){
    const {object,point,radius}=model.focus;
    const target=root.worldToLocal(object.localToWorld(point.clone()));
    const scale=object.getWorldScale(new T.Vector3());
    focus={center:target,radius:radius*Math.max(scale.x,scale.y,scale.z)};
  }else{
    const large=Math.max(size.x,size.y,size.z);
    focus={center:new T.Vector3(0,size.y*.55,0),radius:large*.37};
  }
  const resources = new Set();
  model.root.traverse(part => {
    if (part.geometry) resources.add(part.geometry);
    for (const material of [].concat(part.material || [])) {
      resources.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
    }
  });
  for (const res of resources) owners.set(res, (owners.get(res) || 0) + 1);
  let disposed = false;
  return {root, size, focus,
    animate(time, mode) { model.animate?.(time, mode); },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      for (const res of resources) {
        const remaining = owners.get(res) - 1;
        if (remaining) owners.set(res, remaining);
        else { owners.delete(res); res.dispose(); }
      }
    }
  };
}

