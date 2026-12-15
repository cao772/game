import { spawn, execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir, cpus } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { serve } from './serve.mjs';
import { setup, engines, sizes } from './scene.js';

const nonce = randomBytes(16).toString('hex');
const dir = await mkdtemp(join(tmpdir(), 'deck-lab-'));
const browser = process.env.CHROME_PATH ||
  (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
let child, site, timeout, stderr = '';
const finish = Promise.withResolvers();
const armTimeout = () => {
  clearTimeout(timeout);
  timeout = setTimeout(() => finish.reject(Error('连续两分钟没有进展，本次记录已放弃')), 120000);
};
const stop = () => finish.reject(Error('采样中断'));
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop);
try {
  site = await serve(msg => {
    armTimeout();
    if (msg.error) finish.reject(Error(String(msg.error).slice(0, 700)));
    else if (msg.progress) console.log(msg.progress);
    else if (msg.report) finish.resolve(msg.report);
  }, nonce);
  const args = ['--headless', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-extensions', '--disable-breakpad',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--window-size=1440,1050', '--user-data-dir=' + dir, site.url + '#sample=' + nonce];
  child = spawn(browser, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  child.stderr.on('data', chunk => {
    const logs = String(chunk).split('\n').filter(l => l.includes('ERROR:') && !l.includes('cv_display_link_mac')).join('\n');
    stderr = (stderr + logs).slice(-1200);
  });
  child.once('error', err => finish.reject(err));
  child.once('exit', code => finish.reject(Error('Chrome 提前退出 ' + code)));
  armTimeout();
  const report = await finish.promise;
  for (const count of sizes) for (const key of Object.keys(engines)) {
    const rows = report.trials.filter(t => t.count === count && t.key === key);
    if (rows.length !== 2 || rows.some((t, i) =>
      t.pass !== i + 1 || t.active.length !== 2 || t.active.some(v => v !== count) ||
      ['step', 'read', 'draw', 'submit', 'frame'].some(key => {
        const samples = t.samples[key];
        return samples?.length !== setup.frames || !samples.every(v => Number.isFinite(v) && v >= 0);
      }))) {
      throw Error('不完整的采样 ' + count + ' / ' + key);
    }
  }
  report.environment.cpu = process.platform === 'darwin'
    ? execFileSync('/usr/sbin/sysctl', ['-n', 'machdep.cpu.brand_string'], { encoding: 'utf8' }).trim()
    : cpus()[0]?.model;
  report.environment.host = process.platform + ' ' + process.arch;
  report.environment.mode = 'headless';
  const file = 'runs/' + report.startedAt.replace(/[:.]/g, '-') + '.json';
  await mkdir('runs', { recursive: true });
  await writeFile(file, JSON.stringify(report) + '\n', { flag: 'wx' });
  console.log(file, report.environment);
} catch (err) {
  console.error(err.message, stderr.replaceAll(dir, '[temp]').replaceAll(nonce, '[run]'));
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
  site?.close();
  if (child?.pid && child.exitCode === null && !child.signalCode) {
    const exit = once(child, 'exit');
    child.kill('SIGTERM');
    await Promise.race([exit, delay(2000, undefined, { ref: false })]);
    if (child.exitCode === null && !child.signalCode) { child.kill('SIGKILL'); await exit; }
  }
  child?.stderr.destroy();
  await rm(dir, { recursive: true, force: true, maxRetries: 4 });
}

