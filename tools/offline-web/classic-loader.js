// The original Godot export asks for two byte streams. A local script tag can
// supply those bytes even when fetch(file://…) is unavailable.
window.streetClassic = (() => {
  const parts = new Map();
  const worklets = new Map();
  function append(name, encoded) {
    const raw = atob(encoded);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    if (!parts.has(name)) parts.set(name, []);
    parts.get(name).push(bytes);
  }
  function read(name) {
    if (!parts.has(name)) return Promise.reject(new Error('旧城资源未读到，请先解压整个游戏包。'));
    const mime = name === 'game.wasm' ? 'application/wasm' : 'application/octet-stream';
    const resource = new Blob(parts.get(name), {type:mime});
    parts.delete(name);
    return Promise.resolve(new Response(resource, {headers:{'Content-Type':mime, 'Content-Length':String(resource.size)}}));
  }
  function addWorklet(name, code) {
    worklets.set(name, URL.createObjectURL(new Blob([code], {type:'text/javascript'})));
  }
  return {append, read, addWorklet, audio:name => worklets.get(name)};
})();
