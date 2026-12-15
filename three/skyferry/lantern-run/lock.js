// The travel bag keeps finished crossings only. Physics snapshots never enter a save.
export const emptyLog = () => ({ song:null, cleared: 0, amber: 0, jade: 0, times: [0,0,0], chains: [0,0,0] });
function songOK(song,cleared) {
  if(song==null)return true;
  if(typeof song!=='object'||Array.isArray(song)||
    !Object.keys(song).every(k=>['index','beats','best','arrived'].includes(k)))return false;
  const i=song.index;
  if(![0,1,2].includes(i))return false;
  const n=[8,12,18][i];
  return !!(cleared & 1<<i)&&typeof song.arrived==='boolean'&&
    Number.isInteger(song.best)&&song.best>=0&&song.best<=n&&
    Array.isArray(song.beats)&&song.beats.length===2*n&&
    song.beats.every(b=>Number.isInteger(b)&&b>=0&&b<16)&&song.beats.filter(b=>b&1).length===n;
}
export function validLog(v) {
  const values = (a, max) => Array.isArray(a) && a.length === 3 &&
    a.every(n => Number.isSafeInteger(n) && n >= 0 && n <= max);
  return !!v && typeof v === 'object' && !Array.isArray(v) &&
    Object.keys(v).every(k => Object.hasOwn(emptyLog(), k)) &&
    [0,1,3,7].includes(v.cleared) && [v.amber,v.jade].every(n => Number.isInteger(n) && n >= 0 && n <= 7) &&
    songOK(v.song,v.cleared) && (v.amber | v.jade) === v.cleared && values(v.times, 86400000) && values(v.chains, 128) &&
    v.times.every((n,i) => Boolean(n) === Boolean(v.cleared & 1 << i));
}
export function finishLog(old, index, first, elapsed, chain, beats) {
  const record = validLog(old) ? old : emptyLog();
  const times = record.times.slice(), chains = record.chains.slice();
  const ms = Math.max(1, Math.min(86400000, Math.round(elapsed * 1000)));
  times[index] = Math.min(times[index] || ms, ms);
  chains[index] = Math.max(chains[index], chain);
  return {
    song:{index,beats:beats.slice(),best:0,arrived:false},
    cleared:record.cleared | (1 << index), amber:record.amber | (first === 0 ? 1 << index : 0),
    jade:record.jade | (first === 1 ? 1 << index : 0), times, chains
  };
}

