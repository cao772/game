import * as T from 'three';

const MAX_BOXES = 4096;
const EDGE = .56;
const HALF_X = 11, HALF_Z = 8;
const clamp = T.MathUtils.clamp;

function randomSource(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function paintMap(keep, width, height, paint) {
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  const ctx = surface.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('无法生成甲板纹理');
  paint(ctx);
  const map = keep(new T.CanvasTexture(surface));
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// Four padded tiles, each with a rolled edge, recessed stamping, straps
// and two steel lock plates. Nothing in this atlas depends on the engine.
function cargoMap(keep) {
  const paints = [
    ['#ffb153', '#fb7925', '#b54715', '#fff1bc'],
    ['#fffde9', '#eceddf', '#a8bbc1', '#ed631c'],
    ['#46edce', '#13b7a6', '#126374', '#e4ffef'],
    ['#939dff', '#526ac7', '#263373', '#fecc63']
  ];
  return paintMap(keep, 512, 512, ctx => {
    for (let i = 0; i < 4; i++) {
      const [light, body, shade, ribbon] = paints[i];
      ctx.save();
      ctx.translate((i % 2) * 256, (i >> 1) * 256);
      ctx.fillStyle = '#1a2f3a';
      ctx.fillRect(0, 0, 256, 256);
      ctx.translate(20, 20);
      ctx.fillStyle = shade;
      ctx.fillRect(4, 4, 208, 208);
      const enamel = ctx.createLinearGradient(0, 0, 64, 216);
      enamel.addColorStop(0, light);
      enamel.addColorStop(.24, body);
      enamel.addColorStop(.84, body);
      enamel.addColorStop(1, shade);
      ctx.fillStyle = enamel;
      ctx.fillRect(7, 7, 201, 198);
      ctx.lineWidth = 5;
      ctx.strokeStyle = light;
      ctx.strokeRect(11, 11, 193, 191);
      ctx.strokeStyle = shade;
      ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, 168, 168);
      for (let k = 0; k < 5; k++) {
        const y = 52 + k * 27;
        ctx.fillStyle = 'rgba(16,27,45,.19)';
        ctx.fillRect(48, y, 120, 6);
        ctx.fillStyle = 'rgba(255,255,255,.22)';
        ctx.fillRect(48, y + 6, 120, 3);
      }
      for (const x of [29, 171]) {
        ctx.fillStyle = shade;
        ctx.fillRect(x - 3, 5, 23, 206);
        ctx.fillStyle = ribbon;
        ctx.fillRect(x, 5, 16, 206);
        ctx.fillStyle = '#29424d';
        ctx.fillRect(x - 2, 94, 20, 28);
        ctx.fillStyle = '#ced8d2';
        ctx.fillRect(x, 101, 16, 12);
      }
      ctx.fillStyle = '#233c4d';
      ctx.fillRect(82, 19, 53, 14);
      ctx.fillStyle = ribbon;
      ctx.fillRect(94, 23, 29, 5);
      for (const x of [2, 193]) for (const y of [2, 193]) {
        ctx.fillStyle = '#354c57';
        ctx.fillRect(x, y, 21, 21);
        ctx.fillStyle = '#b7cbd0';
        ctx.fillRect(x + 3, y + 3, 13, 8);
      }
      ctx.restore();
    }
  });
}

function plateMap(keep) {
  const rand = randomSource(671);
  return paintMap(keep, 1408, 1024, ctx => {
    ctx.scale(64, 64);
    const rect = (paint, x, y, w, h) => {
      ctx.fillStyle = paint;
      ctx.fillRect(x, y, w, h);
    };
    const wash = ctx.createLinearGradient(.3, .1, 16, 15);
    wash.addColorStop(0, '#7c9090');
    wash.addColorStop(.44, '#536e78');
    wash.addColorStop(1, '#395163');
    rect(wash, 0, 0, 22, 16);
    // Two-metre plates, welds and countersunk studs.
    for (let u = 0; u < 22; u += 2) for (let v = 0; v < 16; v += 2) {
      ctx.globalAlpha = rand() * .068;
      rect(rand() < .5 ? '#f9dbac' : '#142f48', u, v, 2, 2);
      ctx.globalAlpha = 1;
      rect('#263c4877', u, v, 2, .027);
      rect('#263c4877', u, v, .027, 2);
      rect('#d9f6ff3d', u, v + .027, 2, .021);
      rect('#d9f6ff3d', u + .027, v, .021, 2);
      for (const x of [.11, 1.89]) for (const y of [.11, 1.89]) {
        rect('#19334384', u + x, v + y, .064, .064);
        rect('#e6fff797', u + x, v + y, .052, .018);
      }
    }
    // Painted guides stay in the texture to keep the physical floor flat.
    ctx.strokeStyle = '#182f3e';
    ctx.lineWidth = .29;
    ctx.strokeRect(.15, .15, 21.7, 15.7);
    ctx.strokeStyle = '#f4c576';
    ctx.lineWidth = .06;
    ctx.strokeRect(.36, .36, 21.28, 15.28);
    for (const x of [0, 22]) for (const y of [0, 16]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(x ? -1 : 1, y ? -1 : 1);
      for (let i = 0; i < 12; i++) {
        ctx.save();
        ctx.translate(.31 + i * .362, .025);
        ctx.transform(1, 0, -.7, 1, 0, 0);
        rect('#faaa47', 0, 0, .163, .232);
        ctx.restore();
      }
      rect('#e2ddc9', .7, .69, 1.54, .093);
      rect('#e2ddc9', .7, .69, .093, 1.48);
      for (let i = 0; i < 8; i++) {
        rect('#ded7bdab', .76, 2.58 + i * .62, i % 3 ? .147 : .37, .062);
      }
      ctx.restore();
    }
    for (let i = 0; i < 20; i++) {
      rect('#d4decc86', 1.25 + i, 7.974, .42, .071);
    }
    for (let i = 0; i < 14; i++) {
      rect('#d4decc86', 10.968, 1.3 + i, .07, .42);
    }
    for (const y of [3.6, 12.4]) for (const x of [5.5, 16.5]) {
      ctx.strokeStyle = '#f5e8c768';
      ctx.lineWidth = .055;
      ctx.strokeRect(x - .265, y - .265, .53, .53);
      rect('#f5e8c784', x - .08, y - .08, .16, .16);
    }
    for (let i = 0; i < 3200; i++) {
      rect(i % 3 ? '#14223717' : '#faedca20', rand() * 22, rand() * 16, .015 + rand() * .18, .012 + rand() * .018);
    }
    for (const [x, y, scale] of [[0, 0, 1], [22, 16, -1]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      const shade = ctx.createLinearGradient(0, 0, 0, .76);
      shade.addColorStop(0, '#0718257d');
      shade.addColorStop(1, '#14263a00');
      rect(shade, 0, 0, 22, .76);
      ctx.transform(0, 1, 1, 0, 0, 0);
      rect(shade, 0, 0, 16, .76);
      ctx.restore();
    }
  });
}

function cargo(keep) {
  const geometry = keep(new T.BoxGeometry(EDGE, EDGE, EDGE));
  const rand = randomSource(553);
  const liveries = new Float32Array(MAX_BOXES * 2);
  for (let i = 0; i < MAX_BOXES; i++) {
    const type = Math.floor(rand() * 4);
    liveries[2 * i] = (type % 2) * .5;
    liveries[2 * i + 1] = type < 2 ? .5 : 0;
  }
  geometry.setAttribute('livery', new T.InstancedBufferAttribute(liveries, 2));
  const material = keep(new T.ShaderMaterial({
    uniforms: { freight: { value: cargoMap(keep) } },
    vertexShader: `
      attribute vec2 livery;
      varying vec2 vAtlas;
      varying vec3 vLight;
      varying float vHeight;
      void main() {
        vec4 p = instanceMatrix * vec4(position, 1.);
        vec3 n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        float warm = max(dot(n, vec3(-.572, .749, .334)), 0.);
        float sky = max(dot(n, vec3(.817, .422, -.393)), 0.);
        vLight = vec3(.271, .314, .372) + .135 * n.y
               + warm * vec3(.924, .772, .564) + sky * vec3(.229, .293, .386);
        vAtlas = livery + (vec2(20.5) + uv * 215.) / 512.;
        vHeight = p.y;
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }
    `,
    fragmentShader: `
      uniform sampler2D freight;
      varying vec2 vAtlas;
      varying vec3 vLight;
      varying float vHeight;
      void main() {
        vec3 albedo = texture2D(freight, vAtlas).rgb;
        float foot = .49 + .51 * smoothstep(-.012, .155, vHeight);
        gl_FragColor = vec4(albedo * vLight * foot, 1.);
        #include <colorspace_fragment>
      }
    `
  }));
  const mesh = keep(new T.InstancedMesh(geometry, material, MAX_BOXES));
  mesh.name = 'Cargo · single draw';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

function ship(keep) {
  const ship = new T.Group();
  const floor = new T.Mesh(
    keep(new T.PlaneGeometry(22, 16)),
    keep(new T.MeshBasicMaterial({ map: plateMap(keep) }))
  );
  floor.rotation.x = -Math.PI / 2;
  ship.add(floor);
  // All hardware stays outside the inner wall and below the first layer.
  const fittings = [];
  const add = (color, x, y, z, sx, sy, sz) => fittings.push([color, x, y, z, sx, sy, sz]);
  const hull = 0x203947, rail = 0xf7c073, edge = 0x4b6772, dark = 0x142a39;
  add(hull, 0, -1.06, 0, 22.86, 1.98, 16.86);
  add(0xb14b28, 0, -1.46, 0, 22.92, .64, 16.92);
  add(0xe79549, 0, -.96, 0, 22.93, .084, 16.93);
  add(dark, 0, -.42, 0, 23.02, .37, 17.02);
  add(edge, 0, -.11, 0, 23.08, .196, 17.08);
  for (const side of [-1, 1]) for (const across of [false, true]) {
    const span = across ? HALF_X : HALF_Z;
    const outer = across ? HALF_Z : HALF_X;
    const run = (paint, u, y, v, w, h, d) => {
      const p = side * (outer + v);
      if (across) add(paint, u, y, p, w, h, d);
      else add(paint, p, y, u, d, h, w);
    };
    run(dark, 0, .036, .119, span * 2 + .29, .115, .196);
    run(0xffbe58, 0, .102, .12, span * 2 + .28, .022, .119);
    run(rail, 0, .306, .184, span * 2 + .4, .059, .064);
    run(0xc8d7cd, 0, -.036, .49, span * 2 + .76, .066, .102);
    const sections = across ? 12 : 9;
    for (let i = 0; i <= sections; i++) {
      const u = span * (i * 2 / sections - 1);
      run(hull, u, .145, .185, .083, .361, .113);
      run(rail, u, .31, .185, .107, .084, .104);
      if (i % 2 === 0) {
        run(edge, u, -.686, .463, .22, 1.22, .13);
        run(dark, u, -.517, .521, .38, .77, .176);
        run(0xf99037, u, -.521, .619, .33, .445, .064);
        run(0xffdf91, u, -.235, .615, .33, .083, .064);
      }
      if (i % 3 === 0) {
        run(dark, u, .061, .385, .68, .156, .255);
        run(rail, u, .154, .387, .55, .047, .182);
        run(0xffe5b4, u, .18, .387, .356, .038, .111);
      }
    }
  }
  const pieces = keep(new T.InstancedMesh(
    keep(new T.BoxGeometry(1, 1, 1)),
    keep(new T.MeshLambertMaterial()),
    fittings.length
  ));
  const matrix = new T.Matrix4(), paint = new T.Color();
  for (const [i, part] of fittings.entries()) {
    const [color, x, y, z, sx, sy, sz] = part;
    matrix.makeScale(sx, sy, sz).setPosition(x, y, z);
    pieces.setMatrixAt(i, matrix);
    pieces.setColorAt(i, paint.set(color));
  }
  ship.add(pieces);
  return ship;
}

// A periodic, directional wave field is generated once. Two differently
// scaled reads supply ripples, warm glints and the narrow line of wake.
function chopMap(keep) {
  const n = 128, pixels = new Uint8Array(n * n * 4);
  const rand = randomSource(293);
  for (let i = 0; i < n * n; i++) {
    const x = i % n * Math.PI * 2 / n;
    const y = Math.floor(i / n) * Math.PI * 2 / n;
    const a = Math.sin(4 * x + 8 * y + 1.2 * Math.cos(x + y));
    const b = Math.sin(19 * y - 3 * x + 2.4 * Math.cos(2 * x + y));
    const c = Math.sin(8 * x + 28 * y + 2 * a);
    pixels[4 * i] = 127 + 55 * a + 37 * b + 25 * c;
    pixels[4 * i + 1] = 127 + 60 * Math.sin(x * 2 + 3 * y + a) + 38 * c + 25 * b;
    pixels[4 * i + 2] = rand() * 255;
    pixels[4 * i + 3] = 255;
  }
  const map = keep(new T.DataTexture(pixels, n, n));
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

function sea(keep, time) {
  const plane = keep(new T.PlaneGeometry(174, 134, 76, 62));
  plane.rotateX(-Math.PI / 2);
  plane.translate(0, -1.58, -29);
  const material = keep(new T.ShaderMaterial({
    uniforms: { time, chop: { value: chopMap(keep) } },
    vertexShader: `
      uniform float time;
      varying vec2 vP;
      varying float vSlope;
      void main() {
        vec3 p = position;
        float a = .42 * p.x + .58 * p.z + .87 * time;
        float b = .24 * p.x - .86 * p.z - 1.14 * time;
        p.y += .093 * sin(a) + .057 * sin(b);
        vSlope = .56 * cos(a) + .44 * cos(b);
        vP = p.xz;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D chop;
      uniform float time;
      varying vec2 vP;
      varying float vSlope;
      void main() {
        vec3 swell = texture2D(chop, vP * .054 + time * vec2(.009, .014)).rgb;
        vec3 ripple = texture2D(chop, vP * .112 + time * vec2(-.018, .021)).rgb;
        float wave = .55 * swell.r + .45 * ripple.g + .097 * vSlope;
        float distanceTint = smoothstep(-8., 44., -vP.y - .32 * vP.x);
        vec3 blue = mix(vec3(.005, .041, .069), vec3(.029, .184, .219), distanceTint);
        blue *= .69 + .54 * wave + .161 * vSlope;
        blue += vec3(.016, .124, .12) * smoothstep(.37, .94, wave);
        float glints = smoothstep(.746, .918, wave + .082 * ripple.b);
        float path = abs(vP.x - .586 * vP.y + 16. + swell.g);
        float sun = 1. - smoothstep(1., 15., path);
        blue += vec3(.99, .562, .236) * sun * (.036 + .84 * glints);
        blue += vec3(.173, .39, .384) * glints * .36;
        vec2 edge = max(abs(vP) - vec2(11.23, 8.23), vec2(0.));
        float d = length(edge);
        float froth = d - .23 - .41 * swell.g - .19 * ripple.r;
        blue *= .53 + .47 * smoothstep(.06, 2.08, d);
        blue += vec3(.09, .37, .32) * (1. - smoothstep(.025, .73, abs(froth))) * ripple.g;
        blue += vec3(.28, .57, .56) * (1. - smoothstep(.04, .21, abs(froth))) * ripple.b;
        gl_FragColor = vec4(blue, 1.);
        #include <colorspace_fragment>
      }
    `
  }));
  const ocean = new T.Mesh(plane, material);
  ocean.renderOrder = 2;
  return ocean;
}

// Broken headlands at the far edge of the water. All layers share one
// static mesh, with the dusk light baked into the vertices.
function headlands(keep, camera) {
  const rand = randomSource(4309);
  const vertices = [], colors = [];
  const forward = camera.getWorldDirection(new T.Vector3());
  forward.y = 0;
  forward.normalize();
  const side = new T.Vector3(-forward.z, 0, forward.x);
  const color = new T.Color();
  const stone = new T.Color(0x294959), lit = new T.Color(0x63848a);
  const rim = new T.Color(0xc49368), mist = new T.Color(0x437684);
  const add = (p, c) => { vertices.push(...p); colors.push(c.r, c.g, c.b); };
  function island(x, z, span, depth, height) {
    const n = 21;
    let lower;
    for (let row = 0; row < 5; row++) {
      const ring = [];
      const width = [1, .92, .62, .42, .04][row];
      for (let j = 0; j < n; j++) {
        const a = j * Math.PI * 2 / n;
        const r = width * (.88 + .25 * rand());
        const u = x + span * (Math.cos(a) * r + .046 * row);
        const v = z + depth * Math.sin(a) * r;
        const y = row === 0 ? -2.18 : -1.75 + height * (.235 * row + .124 * rand());
        ring.push([camera.position.x + u * side.x + v * forward.x, y,
                   camera.position.z + u * side.z + v * forward.z]);
      }
      if (lower) for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        const light = .21 * rand() + .36 * (1 - Math.cos(j * Math.PI * 2 / n));
        color.copy(stone).lerp(lit, .74 * light).lerp(rim, row === 4 ? light * .56 : 0);
        color.lerp(mist, clamp((z - 42) / 19, 0, .72));
        add(lower[j], color); add(lower[k], color); add(ring[k], color);
        add(lower[j], color); add(ring[k], color); add(ring[j], color);
      }
      lower = ring;
    }
  }
  for (const params of [
    [-28, 50, 12, 3.1, 5.7], [-16, 51, 5.2, 1.8, 3.6],
    [13.2, 52, 8.5, 2.7, 3.5], [27.1, 49, 12, 4.1, 5.7],
    [-22, 43.8, 7.3, 2.1, 3.44], [-27, 42, 4.8, 2.7, 4.3],
    [16.2, 47.2, 6.7, 2.16, 3.4], [22.9, 45.9, 6.1, 3.1, 4.9],
    [26.9, 43.2, 5.9, 1.91, 3.17]
  ]) island(...params);
  const geo = keep(new T.BufferGeometry());
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return new T.Mesh(geo, keep(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
}

function rendererName(gl) {
  const details = gl.getExtension('WEBGL_debug_renderer_info');
  const name = details && gl.getParameter(details.UNMASKED_RENDERER_WEBGL);
  return String(name || gl.getParameter(gl.RENDERER) || 'unknown');
}

export function createDeck(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance'
  });
  const scene = new T.Scene();
  const resources = [];
  const keep = item => { resources.push(item); return item; };
  let disposed = false;
  let lost = false;
  const onLost = () => { lost = true; };
  const onRestored = () => { lost = false; };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    scene.clear();
    for (let i = resources.length - 1; i >= 0; i--) resources[i].dispose();
    resources.length = 0;
    renderer.dispose();
  }

  try {
    const gpu = rendererName(renderer.getContext());
    renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
      const reason = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)];
      throw new Error('甲板着色器编译失败 ' + reason.filter(Boolean).join(' '));
    };
    // Use the specified drawing buffer, independent of CSS and device DPR.
    renderer.setSize(960, 540, false);
    scene.background = new T.Color(0x5c949b);
    const camera = new T.PerspectiveCamera(38.4, 960 / 540, .25, 155);
    camera.position.set(6.8, 17.8, 24.8);
    camera.lookAt(-1.35, .04, .12);
    const sun = new T.DirectionalLight(0xffcd93, 2.42);
    sun.position.set(-9, 11, 5);
    const clock = { value: 0 };
    const deck = ship(keep);
    const boxes = cargo(keep);
    deck.add(boxes);
    scene.add(new T.HemisphereLight(0xe2f6ff, 0x658599, 1.8), sun, deck, headlands(keep, camera), sea(keep, clock));

    const position = new T.Vector3();
    const rotation = new T.Quaternion();
    const unit = new T.Vector3(1, 1, 1);
    const matrix = new T.Matrix4();
    const instance = boxes.instanceMatrix;
    const range = { start: 0, count: 0 };

    function setCount(n) {
      if (disposed) throw new Error('甲板已释放');
      if (!Number.isInteger(n) || n < 0 || n > MAX_BOXES) {
        throw new RangeError('货箱数量须在 0 到 4096 之间');
      }
      boxes.count = n;
      range.count = n * 16;
    }

    function draw(poses, tick, gravity) {
      if (disposed || lost) throw new Error(disposed ? '甲板已释放' : 'WebGL 上下文丢失');
      const count = boxes.count;
      if (poses.length < count * 7) throw new RangeError('缺少货箱姿态数据');
      for (let i = 0, p = 0; i < count; i++, p += 7) {
        position.fromArray(poses, p);
        rotation.fromArray(poses, p + 3);
        matrix.compose(position, rotation, unit).toArray(instance.array, i * 16);
      }
      if (count) {
        // Three clears the upload list after each frame. Reuse its single
        // span so the 128-box case never uploads a 4096-box buffer again.
        instance.clearUpdateRanges();
        instance.updateRanges.push(range);
        instance.needsUpdate = true;
      }
      // Only the common parent rocks. Local poses and the camera stay
      // unchanged, so a replay at a particular tick has the same framing.
      const t = tick / 60;
      clock.value = t;
      const pitch = clamp(gravity.z * .0046, -.019, .019) + Math.sin(t * .91) * .0032;
      const roll = clamp(-gravity.x * .0046, -.019, .019) + Math.sin(t * 1.24) * .004;
      deck.rotation.set(pitch, 0, roll);
      deck.position.y = .029 * Math.sin(t * 1.39);
      renderer.render(scene, camera);
    }
    return { setCount, draw, dispose, gpu };
  } catch (error) {
    dispose();
    throw error;
  }
}
