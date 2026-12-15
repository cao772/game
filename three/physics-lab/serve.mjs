import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { access } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/jolt-physics.multithread.wasm-compat.js', ['jolt-physics.multithread.wasm-compat.js', 'text/javascript']]
]);

export async function serve(receive, nonce) {
  await access(new URL('dist/index.html', import.meta.url));
  const host = '127.0.0.1';
  const server = createServer(async (req, res) => {
    const reject = status => { res.writeHead(status); res.end(); };
    if (req.headers.host !== host + ':' + server.address().port) return reject(403);
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'GET' && assets.has(req.url)) {
      const [file, type] = assets.get(req.url);
      res.setHeader('Content-Type', type + '; charset=utf-8');
      createReadStream(new URL('dist/' + file, import.meta.url))
        .on('error', () => reject(404)).pipe(res);
      return;
    }
    if (receive && req.method === 'POST' && req.url === '/run/' + nonce &&
        req.headers.origin === 'http://' + req.headers.host &&
        req.headers['content-type'] === 'application/json') {
      let data = '';
      try {
        req.setEncoding('utf8');
        for await (const chunk of req) {
          data += chunk;
          if (data.length > 4000000) return reject(413);
        }
        const msg = JSON.parse(data);
        res.writeHead(204).end();
        receive(msg);
      } catch { if (!res.headersSent) reject(400); }
      return;
    }
    reject(404);
  });
  await new Promise((ok, fail) => server.once('error', fail).listen(0, host, ok));
  return { url: 'http://' + host + ':' + server.address().port + '/',
    close() { server.close(); server.closeAllConnections(); } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await serve();
  console.log('仅此电脑可访问 ' + url + '   按 Control+C 结束');
  if (process.argv.includes('--open') && process.platform === 'darwin') {
    spawn('/usr/bin/open', [url], { stdio: 'ignore' });
  }
}

