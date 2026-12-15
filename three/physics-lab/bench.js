import { setup, initialPoses, tide } from './scene.js';
import { prepare } from './physics.js';

const columns = ['step', 'read', 'draw', 'submit', 'frame'];
const rounded = v => Math.round(v * 1000) / 1000;
const clock = () => performance.now();
export function statistics(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const percentile = p => sorted[Math.ceil(p * sorted.length) - 1];
  return {
    p50: percentile(.50), p95: percentile(.95), p99: percentile(.99),
    mean: rounded(values.reduce((a, b) => a + b, 0) / values.length),
    overBudget: values.filter(n => n > 1000 / 60).length,
    over20: values.filter(n => n > 20).length
  };
}

export function summarize(trials) {
  const groups = new Map();
  for (const t of trials) {
    const id = t.count + '-' + t.key;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(t);
  }
  return Array.from(groups.values(), group => {
    const { count, key } = group[0];
    const summary = { count, key, n: group.length * setup.frames };
    for (const name of columns) summary[name] = statistics(group.flatMap(t => t.samples[name]));
    return summary;
  });
}

function verify(world, poses, count) {
  const awake = world.active();
  if (awake !== count) throw Error('活动刚体数异常，收到 ' + awake + ' / ' + count);
  if (!poses.every(Number.isFinite)) throw Error('出现无效姿态，已丢弃这轮');
  for (let i = 0; i < poses.length; i += 7) {
    if (Math.abs(poses[i]) > 11 || poses[i+1] < 0 || Math.abs(poses[i+2]) > 8)
      throw Error('货箱越过边界，已丢弃这轮');
  }
  return awake;
}

function trial(deck, world, poses, count, signal, phase) {
  return new Promise((resolve, reject) => {
    const samples = Object.fromEntries(columns.map(name => [name, new Array(setup.frames)]));
    let tick = 0, previous = 0, request;
    const active = [];
    const aborted = () => {
      cancelAnimationFrame(request);
      reject(signal.reason);
    };
    signal.throwIfAborted();
    signal.addEventListener('abort', aborted, { once: true });
    function frame() {
      try {
        const start = clock();
        const index = tick - setup.warmup;
        // A final callback closes the last interval without simulating an extra step.
        if (index > 0) samples.frame[index - 1] = rounded(start - previous);
        if (index === setup.frames) {
          active.push(verify(world, poses, count));
          signal.removeEventListener('abort', aborted);
          resolve({ active, samples, solver: world.solver });
          return;
        }
        previous = start;
        const gravity = tide(tick);
        const a = clock();
        world.step(gravity);
        const b = clock();
        world.read(poses);
        const c = clock();
        deck.draw(poses, tick, gravity);
        const d = clock();
        if (index >= 0) {
          samples.step[index] = rounded(b - a);
          samples.read[index] = rounded(c - b);
          samples.draw[index] = rounded(d - c);
          samples.submit[index] = rounded(d - a);
        }
        if (index === -1) {
          active.push(verify(world, poses, count));
          phase('记录中');
        }
        tick++;
        request = requestAnimationFrame(frame);
      } catch (err) {
        signal.removeEventListener('abort', aborted);
        reject(err);
      }
    }
    request = requestAnimationFrame(frame);
  });
}

export async function run({ deck, keys, counts, passes, signal, progress, completed }) {
  const report = {
    startedAt: new Date().toISOString(), scene: setup,
    dependencies: __VERSIONS__, environment: {
      browser: navigator.userAgent, gpu: deck.gpu, logicalCores: navigator.hardwareConcurrency,
      isolated: globalThis.crossOriginIsolated, resolution: [setup.width, setup.height]
    },
    trials: []
  };
  const schedule = counts.flatMap(count => keys.map(key => ({ count, key })));
  const total = schedule.length * passes;
  // Preload libraries before timing. Every pass starts with a new physics world.
  const factories = new Map();
  for (const key of keys) {
    signal.throwIfAborted();
    progress({ key, phase: '载入引擎', total, index: 0 });
    factories.set(key, await prepare(key));
  }
  for (let pass = 0; pass < passes; pass++) {
    const order = pass % 2 ? schedule.slice().reverse() : schedule;
    for (const { count, key } of order) {
      signal.throwIfAborted();
      const index = report.trials.length + 1;
      const update = phase => progress({ key, count, index, total, phase });
      update('预热中');
      const poses = initialPoses(count);
      deck.setCount(count);
      const world = factories.get(key)(poses);
      try {
        const data = await trial(deck, world, poses, count, signal, update);
        report.trials.push({ key, count, pass: pass + 1, ...data });
      } finally {
        world.dispose();
      }
      await completed(report, total);
    }
  }
  report.finishedAt = new Date().toISOString();
  return report;
}

