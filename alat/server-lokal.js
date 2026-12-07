// Server untuk mencoba di komputer sendiri:  DATABASE_URL=... node alat/server-lokal.js
const http = require('http');
const path = require('path');
const rute = {
  '/api/exec': require(path.join(__dirname, '..', 'api', 'exec')),
  '/api/rpc': require(path.join(__dirname, '..', 'api', 'rpc')),
  '/api/berkas': require(path.join(__dirname, '..', 'api', 'berkas')),
  '/api/impor': require(path.join(__dirname, '..', 'api', 'impor')),
  '/api/cron': require(path.join(__dirname, '..', 'api', 'cron')),
};
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  let p = u.pathname;
  if (p === '/' || p === '/exec' || p === '/dev') p = '/api/exec';
  if (p.startsWith('/berkas/')) { req.url = '/api/berkas?id=' + p.split('/').pop() + (u.search ? '&' + u.search.slice(1) : ''); p = '/api/berkas'; }
  const h = rute[p];
  if (!h) { res.statusCode = 404; return res.end('404'); }
  Promise.resolve(h(req, res)).catch((e) => { console.error(e); res.statusCode = 500; res.end(String(e)); });
}).listen(process.env.PORT || 3000, () => console.log('Buka http://localhost:' + (process.env.PORT || 3000)));
