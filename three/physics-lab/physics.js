import { setup, fixed } from './scene.js';

const radius = setup.side / 2;
const contactCapacity = 18432;
const registry = new Map();

async function load(name) {
  if (name === 'mt') {
    if (!globalThis.crossOriginIsolated || !globalThis.SharedArrayBuffer)
      throw Error('多线程版需要跨源隔离。请从本地启动器打开。');
    const src = new URL('jolt-physics.multithread.wasm-compat.js', location.href);
    return (await import(src.href)).default();
  }
  const raw = atob(document.getElementById('lib-' + name).textContent);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }));
  try {
    const lib = (await import(url)).default;
    if (name === 'rapier') {
      await lib.init();
      return lib;
    }
    return await lib();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function prepare(key) {
  const kind = key.startsWith('mt') ? 'mt' : key;
  if (!registry.has(kind)) registry.set(kind, load(kind));
  try {
    const lib = await registry.get(kind);
    return poses => kind === 'rapier' ? rapierScene(lib, poses) : joltScene(lib, poses, key === 'mt3' ? 3 : 0);
  } catch (err) {
    registry.delete(kind);
    throw err;
  }
}

function joltScene(J, poses, workerCap) {
  const settings = new J.JoltSettings();
  settings.mMaxBodies = 8192;
  settings.mMaxBodyPairs = 65536;
  // Stay within the WASM build’s fixed 10 MiB temporary allocator.
  settings.mMaxContactConstraints = contactCapacity;
  settings.mMaxWorkerThreads = workerCap;
  const pairs = new J.ObjectLayerPairFilterTable(2);
  pairs.EnableCollision(0, 1);
  pairs.EnableCollision(1, 1);
  const layers = new J.BroadPhaseLayerInterfaceTable(2, 2);
  for (let i = 0; i < 2; i++) {
    const layer = new J.BroadPhaseLayer(i);
    layers.MapObjectToBroadPhaseLayer(i, layer);
    J.destroy(layer);
  }
  settings.mBroadPhaseLayerInterface = layers;
  settings.mObjectLayerPairFilter = pairs;
  settings.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(layers, 2, pairs, 2);
  const engine = new J.JoltInterface(settings);
  J.destroy(settings); // The interface owns the filters from here on.
  const system = engine.GetPhysicsSystem(), api = system.GetBodyInterface();
  const p = new J.RVec3(), q = new J.Quat(), force = new J.Vec3();
  const all = [], dynamic = [];
  function box(x, y, z) {
    const half = new J.Vec3(x, y, z);
    const shape = new J.BoxShape(half, 0);
    J.destroy(half);
    shape.SetDensity(setup.density);
    return shape; // Bodies retain a reference to their shape.
  }
  function add(shape, x, y, z, moving = false, qy = 0, qw = 1) {
    p.Set(x, y, z);
    q.Set(0, qy, 0, qw);
    const cfg = new J.BodyCreationSettings(shape, p, q,
      moving ? J.EMotionType_Dynamic : J.EMotionType_Static, moving ? 1 : 0);
    cfg.mAllowSleeping = false;
    cfg.mLinearDamping = cfg.mAngularDamping = setup.damping;
    cfg.mFriction = setup.friction;
    cfg.mRestitution = setup.restitution;
    const body = api.CreateBody(cfg);
    J.destroy(cfg);
    api.AddBody(body.GetID(), moving ? J.EActivation_Activate : J.EActivation_DontActivate);
    all.push(body);
    if (moving) dynamic.push(body);
  }
  function dispose() {
    for (const body of all) {
      const id = body.GetID();
      api.RemoveBody(id);
      api.DestroyBody(id);
    }
    J.destroy(force);
    J.destroy(engine);
  }
  try {
    for (const [x,y,z,a,b,c] of fixed) add(box(a,b,c), x,y,z);
    const cargo = box(radius, radius, radius);
    for (let j = 0; j < poses.length; j += 7)
      add(cargo, poses[j], poses[j+1], poses[j+2], true, poses[j+4], poses[j+6]);
    system.OptimizeBroadPhase();
  } catch (err) {
    dispose();
    throw err;
  } finally {
    J.destroy(p);
    J.destroy(q);
  }
  const cfg = system.GetPhysicsSettings();
  return {
    solver: { workerCap, contactCapacity, velocitySteps: cfg.mNumVelocitySteps, positionSteps: cfg.mNumPositionSteps },
    step(g) {
      force.Set(g.x, g.y, g.z);
      system.SetGravity(force);
      engine.Step(setup.dt, 1);
    },
    read(out) {
      let j = 0;
      for (const body of dynamic) {
        const p = body.GetPosition(), q = body.GetRotation();
        out[j++] = p.GetX(); out[j++] = p.GetY(); out[j++] = p.GetZ();
        out[j++] = q.GetX(); out[j++] = q.GetY(); out[j++] = q.GetZ(); out[j++] = q.GetW();
      }
    },
    active: () => system.GetNumActiveBodies(J.EBodyType_RigidBody),
    dispose
  };
}

function rapierScene(R, poses) {
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = setup.dt;
  const dynamic = [];
  function add(desc, a, b, c) {
    const body = world.createRigidBody(desc);
    world.createCollider(R.ColliderDesc.cuboid(a,b,c)
      .setDensity(setup.density).setFriction(setup.friction).setRestitution(setup.restitution), body);
    return body;
  }
  try {
    for (const [x,y,z,a,b,c] of fixed)
      add(R.RigidBodyDesc.fixed().setTranslation(x,y,z), a,b,c);
    for (let j = 0; j < poses.length; j += 7) {
      dynamic.push(add(R.RigidBodyDesc.dynamic()
        .setTranslation(poses[j], poses[j+1], poses[j+2])
        .setRotation({ x: 0, y: poses[j+4], z: 0, w: poses[j+6] })
        .setCanSleep(false).setLinearDamping(setup.damping).setAngularDamping(setup.damping),
      radius, radius, radius));
    }
  } catch (err) {
    world.free();
    throw err;
  }
  return {
    solver: { workerCap: 0, solverIterations: world.numSolverIterations },
    step(g) { world.gravity = g; world.step(); },
    read(out) {
      let j = 0;
      for (const body of dynamic) {
        const p = body.translation(), q = body.rotation();
        out[j++] = p.x; out[j++] = p.y; out[j++] = p.z;
        out[j++] = q.x; out[j++] = q.y; out[j++] = q.z; out[j++] = q.w;
      }
    },
    active() {
      let count = 0;
      world.forEachActiveRigidBody(body => { if (body.isDynamic()) count++; });
      return count;
    },
    dispose: () => world.free()
  };
}

