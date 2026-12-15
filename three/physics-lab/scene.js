export const sizes = [128, 512, 2048, 4096];
export const engines = {
  st: 'Jolt · 标准版',
  mt0: 'Jolt MT · 0 辅助线程',
  mt3: 'Jolt MT · ≤3 辅助线程',
  rapier: 'Rapier · 标准版'
};
export const setup = Object.freeze({
  scene: 'cargo-deck-1', seed: 24019, dt: 1 / 60, side: .56,
  friction: .3, restitution: .08, density: 1, damping: 0, sleeping: false,
  warmup: 90, frames: 180, width: 960, height: 540
});
// Fixed cuboids: center, then half extents. Inner edges at x = ±11 and z = ±8.
export const fixed = [
  [0,-.4,0, 11,.4,8], [-11.3,4.5,0, .3,4.5,8], [11.3,4.5,0, .3,4.5,8],
  [0,4.5,-8.3, 11.6,4.5,.3], [0,4.5,8.3, 11.6,4.5,.3]
];

export function initialPoses(n) {
  let seed = setup.seed;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const poses = new Float32Array(n * 7);
  const cells = Array.from({ length: 28 * 20 }, (_, i) => i);
  for (let i = 0; i < n; i++) {
    if (i % cells.length === 0) {
      for (let k = cells.length - 1; k > 0; k--) {
        const j = Math.floor(random() * (k + 1));
        [cells[k], cells[j]] = [cells[j], cells[k]];
      }
    }
    const cell = cells[i % cells.length];
    const halfYaw = (random() - .5) * .08;
    const j = 7 * i;
    poses[j] = (cell % 28 - 13.5) * .71 + (random() - .5) * .02;
    poses[j+1] = 1 + Math.floor(i / cells.length) * .74;
    poses[j+2] = (Math.floor(cell / 28) - 9.5) * .71 + (random() - .5) * .02;
    poses[j+4] = Math.sin(halfYaw);
    poses[j+6] = Math.cos(halfYaw);
  }
  return poses;
}

// Use the same effective gravity vector in both deck-local coordinate systems.
export function tide(frame) {
  const t = frame * setup.dt;
  const x = 4.6 * Math.sin(t * 2.4);
  const z = 3.6 * Math.sin(t * 3.1 + .4);
  return { x, y: -Math.sqrt(9.81 ** 2 - x*x - z*z), z };
}

