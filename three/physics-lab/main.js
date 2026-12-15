import { createDeck } from './deck.js';
import { engines, sizes, initialPoses, tide } from './scene.js';
import { run, statistics, summarize } from './bench.js';

const $ = id => document.getElementById(id);
const capture = location.hostname === '127.0.0.1' && location.hash.match(/^#sample=([0-9a-f]{32})$/)?.[1];
const send = async msg => {
  if (!capture) return;
  const response = await fetch('/run/' + capture, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(msg)
  });
  if (!response.ok) throw Error('本机记录写入失败');
};
function fail(err) {
  const error = String(err?.stack || err?.message || err).slice(0, 600);
  $('status').textContent = '采样未完成';
  $('hint').textContent = String(err?.message || err).slice(0, 180);
  if (capture) send({ error }).catch(() => {});
}
window.addEventListener('error', e => fail(e.error || e.message));
window.addEventListener('unhandledrejection', e => fail(e.reason));
let deck, controller, selected = 2048, shown;
const saved = JSON.parse($('saved').textContent);
const isolated = globalThis.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined' && location.protocol !== 'file:';
const available = Object.keys(engines).filter(k => isolated || !k.startsWith('mt'));
const format = v => v.toFixed(3);

function preview() {
  readout();
  deck.setCount(selected);
  deck.draw(initialPoses(selected), 0, tide(0));
  $('engine').textContent = '装船预览';
  $('load').textContent = selected + ' 箱';
  for (const btn of $('sizes').children) btn.setAttribute('aria-pressed', String(+btn.value === selected));
}

function update({ key, phase, index, count, total }) {
  if (capture && phase !== '记录中') send({ progress: [phase, key, count].join(' ') }).catch(fail);
  $('engine').textContent = engines[key];
  $('load').textContent = count ? count + ' 箱' : '960 × 540';
  $('status').textContent = phase;
  $('progress').textContent = index + ' / ' + total;
  $('bar').style.width = Math.max(0, (index - 1) / total * 100) + '%';
}

let filter = 0, summaries = [];

function readout() {
  const rows = summaries.filter(r => r.count === selected);
  const base = rows.find(r => r.key === 'mt0');
  const multi = rows.find(r => r.key === 'mt3');
  $('readout').hidden = !rows.length || !!controller;
  if (!rows.length) return;
  const label = shown === saved ? '随附基准' : '本次采样';
  if (base && multi && base.step.p95 > 0) {
    const diff = (multi.step.p95 / base.step.p95 - 1) * 100;
    $('measure').textContent = label + ' · ' + selected + ' 箱 · MT 0 → ≤3';
    $('delta').textContent = '物理 P95 ' + (diff > 0 ? '+' : '') + diff.toFixed(1) + '%';
    $('detail').textContent = format(base.step.p95) + ' → ' + format(multi.step.p95) + ' ms';
  } else {
    const best = rows.reduce((a, b) => a.step.p95 <= b.step.p95 ? a : b);
    $('measure').textContent = label + ' · ' + selected + ' 箱';
    $('delta').textContent = format(best.step.p95) + ' ms';
    $('detail').textContent = engines[best.key] + ' · 物理 P95';
  }
}

function table() {
  const groups = [...new Set(summaries.map(r => r.count))].sort((a, b) => a - b);
  if (!groups.includes(filter)) filter = 0;
  $('tabs').replaceChildren();
  $('rows').replaceChildren();
  if (groups.length > 1) for (const n of [0, ...groups]) {
    const btn = document.createElement('button');
    btn.textContent = n ? n + ' 箱' : '全部';
    btn.setAttribute('aria-pressed', String(filter === n));
    btn.onclick = () => {
      filter = n;
      if (n && !controller && deck) { selected = n; preview(); }
      table();
    };
    $('tabs').append(btn);
  }
  const order = Object.keys(engines);
  for (const n of groups) {
    if (filter && n !== filter) continue;
    const rows = summaries.filter(r => r.count === n)
      .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    const tail = rows.map(r => r.step.p95);
    const max = Math.max(...tail, .001), min = Math.min(...tail);
    for (const [i, row] of rows.entries()) {
      const tr = $('rows').insertRow();
      tr.classList.toggle('group', !i);
      tr.classList.toggle('best', rows.length > 1 && row.step.p95 === min);
      tr.style.setProperty('--bar', (100 * row.step.p95 / max) + '%');
      for (const value of [row.count, engines[row.key], format(row.step.p50), format(row.step.p95),
        format(row.read.p95), format(row.draw.p95), format(row.submit.p95), format(row.frame.p95),
        row.frame.over20 + ' / ' + row.n]) tr.insertCell().textContent = value;
      if (row.submit.p95 > 1000 / 60) tr.cells[6].className = 'late';
    }
  }
}

function show(report) {
  if (shown !== report) filter = 0;
  shown = report;
  summaries = summarize(report.trials);
  readout();
  table();
  $('export').disabled = false;
  $('archive').hidden = !saved || saved === report || !!controller;
  $('source').textContent = (saved === report ? '随附基准' : '本次采样') + '  /  ' + report.trials.length + ' 组';
  $('summary').textContent = '色条仅在同档内比较，◆ 为该档最低物理 P95。橙色表示主线程 P95 超过 16.67 ms。';
  const { host, cpu, browser, gpu, mode, isolated } = report.environment;
  const agent = browser.match(/(HeadlessChrome|Chrome|Firefox|Version)\/[\d.]+/)?.[0] || '浏览器';
  const date = new Date(report.startedAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });
  $('env').textContent = [date + ' 北京时间', cpu, host, agent, mode === 'headless' ? '无头模式' : null,
    gpu, '960 × 540', isolated ? '跨源隔离' : '普通页面'].filter(Boolean).join('  ·  ');
}

function controls(running) {
  for (const element of [...$('sizes').children, $('choice')]) element.disabled = running;
  $('start').hidden = $('full').hidden = running;
  $('stop').hidden = !running;
  readout();
  $('archive').hidden = !saved || shown === saved || running;
}

async function start(full) {
  if (controller || !deck) return;
  if (document.hidden) throw Error('请保持当前窗口可见');
  hint();
  const keys = full || $('choice').value === 'all' ? available : [$('choice').value];
  const counts = full ? sizes : [selected];
  controller = new AbortController();
  controls(true);
  try {
    const report = await run({
      deck, keys, counts, passes: full ? 2 : 1, signal: controller.signal, progress: update,
      async completed(data, total) {
        const t = data.trials.at(-1);
        if (capture) {
          const step = statistics(t.samples.step), interval = statistics(t.samples.frame);
          await send({ progress: [data.trials.length + '/' + total, t.key, t.count, step.p50, step.p95, interval.p95].join('  ') });
        } else show(data);
      }
    });
    show(report);
    $('status').textContent = '采样完成';
    $('bar').style.width = '100%';
    await send({ report });
  } catch (err) {
    if (err.name === 'AbortError' && !capture) {
      $('status').textContent = '已停止';
      $('hint').textContent = '未完成的组已丢弃。表格保留最近完整的组。';
    } else fail(err);
  } finally {
    controller = null;
    controls(false);
  }
}

function hint() {
  $('hint').textContent = isolated ? '单档轮流跑所选引擎。全量双轮覆盖全部引擎与四档数量，约需 3 分钟。' :
    '可查看所有基准，当前能跑两个标准版。双击上级目录的「启动多线程.command」可重跑 MT。';
}

function init() {
  $('choice').add(new Option('全部可用 · ' + available.length + ' 组', 'all'));
  for (const key of available) $('choice').add(new Option(engines[key], key));
  for (const n of sizes) {
    const btn = document.createElement('button');
    btn.textContent = btn.value = n;
    btn.onclick = () => { selected = n; preview(); };
    $('sizes').append(btn);
  }
  hint();
  $('versions').textContent = Object.entries(__VERSIONS__).map(([name, version]) => name + ' ' + version).join('  ·  ');
  $('archive').onclick = () => show(saved);
  $('export').onclick = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(shown)], { type: 'application/json' }));
    link.download = 'deck-' + shown.startedAt.replace(/[:.]/g, '-') + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  if (saved) {
    selected = Math.max(...saved.trials.map(t => t.count));
    show(saved);
  }
  if (capture) send({ progress: '创建画面' });
  deck = createDeck($('scene'));
  preview();
  $('status').textContent = isolated ? '已启用跨源隔离' : '标准版就绪';
  $('start').onclick = () => start(false);
  $('full').onclick = () => start(true);
  $('stop').onclick = () => controller?.abort();
  document.addEventListener('visibilitychange', () => { if (document.hidden) controller?.abort(); });
  window.addEventListener('pagehide', event => { controller?.abort(); if (!event.persisted) deck.dispose(); });
  if (capture) {
    send({ progress: '绘制设备 ' + deck.gpu });
    start(true);
  }
}

try { init(); } catch (err) {
  $('start').disabled = $('full').disabled = true;
  fail(err);
}

