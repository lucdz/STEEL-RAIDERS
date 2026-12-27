'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const { createHash } = require('node:crypto');
const { attachArena } = require('./arena.cjs');
const { createAuth } = require('./auth.cjs');
const { createAdmin } = require('./admin.cjs');

const contentTypes = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.woff2':'font/woff2',
  '.svg':'image/svg+xml', '.txt':'text/plain; charset=utf-8'
};
function readAssets(dir, prefix = '/', assets = new Map()) {
  for (const file of fs.readdirSync(dir, {withFileTypes:true})) {
    if (file.name.startsWith('.')) continue;
    const full = path.join(dir, file.name);
    const key = prefix + file.name;
    if (file.isDirectory()) readAssets(full, key + '/', assets);
    const mime = contentTypes[path.extname(file.name)];
    if (!file.isFile() || !mime) continue;
    const data = fs.readFileSync(full);
    const etag = `W/"${createHash('sha256').update(data).digest('base64url')}"`;
    const zipped = data.length > 750 && !mime.startsWith('font/') ? gzipSync(data, {level: 7}) : null;
    assets.set(key, {mime, data, zipped, etag});
  }
  return assets;
}
const pages = new Map([['/','/index.html'], ['/admin','/admin/index.html'], ['/admin/','/admin/index.html']]);
function createApp(options = {}) {
  const assets = readAssets(path.join(__dirname,'../public'));
  const accounts = createAuth(options);
  const admin = createAdmin({ office: accounts.office, arena: () => arena });
  const server=http.createServer((req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; connect-src 'self' wss: ws:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'");
    const route=req.url.split('?')[0];
    for (const service of [accounts, admin]) if (service.routes.has(route)) return service.handle(route, req, res);
    if (!['HEAD','GET'].includes(req.method)) {
      res.writeHead(405,{Allow:'GET, HEAD'});return res.end();
    }
    if(route==='/healthz'||route==='/api/arena'){
      const value=route==='/healthz'?{ok:true}:{...arena.stats(),version:1};
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});
      return res.end(JSON.stringify(value));
    }
    const asset=assets.get(pages.get(route)||route);
    if(!asset){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});return res.end('Not found')}
    res.setHeader('ETag',asset.etag);
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
    res.setHeader('Vary','Accept-Encoding');
    if(req.headers['if-none-match']===asset.etag){res.writeHead(304);return res.end()}
    const compress=asset.zipped&&/\bgzip\b/.test(req.headers['accept-encoding']||'');
    const data=compress?asset.zipped:asset.data;
    if(compress)res.setHeader('Content-Encoding','gzip');
    res.writeHead(200,{'Content-Type':asset.mime,'Content-Length':data.length});
    res.end(req.method==='HEAD'?undefined:data);
  });
  const arena=attachArena(server, accounts.arena);
  server.once('close', accounts.close);
  const close=()=>{arena.close();server.close();server.closeIdleConnections()};
  return {server,arena,close};
}
module.exports = { createApp };
if(require.main===module){
  const port=Number(process.env.PORT||3180);
  const app=createApp();
  app.server.listen(port,process.env.HOST||'0.0.0.0',()=>console.log(`Steel Raiders listening at http://localhost:${port}`));
  process.once('SIGTERM',app.close);process.once('SIGINT',app.close);
}
