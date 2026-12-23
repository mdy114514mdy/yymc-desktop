'use strict';
// OpusMC 单文件版 —— 只在本机内嵌并托管静态游戏资源，启动后自动开浏览器。
// P2P 联机由游戏客户端直连 PHP 信令服务器（si.mdy114514mdy.us.ci/signal.php）+ WebRTC；
// 本进程不内置任何代理、反代或隧道，只监听 127.0.0.1 提供游戏文件。
// 开发时直接 node server.js --dev 从 ./dist 读资源；打包后由 SEA 的 assets 提供。
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { exec } = require('node:child_process');

let sea = null;
try { sea = require('node:sea'); } catch (e) { sea = null; }
const IS_SEA = !!(sea && typeof sea.isSea === 'function' && sea.isSea());

const ARGV = process.argv.slice(2);
const HAS = f => ARGV.includes(f);
const DEV = HAS('--dev') || !IS_SEA;
const NO_OPEN = HAS('--no-open');
const PORT0 = Number((ARGV.find(a => /^--port=/.test(a)) || '').split('=')[1] || process.env.PORT || 8099);

// ---- 资源：dist/index.json + dist/pack<N>.bin（开发）；SEA assets（打包后）----
let INDEX = null;
const CHUNKS = [];
function loadIndex() {
  if (IS_SEA) INDEX = JSON.parse(Buffer.from(sea.getAsset('index')).toString('utf8'));
  else INDEX = JSON.parse(fs.readFileSync(path.join(__dirname, 'dist', 'index.json'), 'utf8'));
}
function chunk(n) {
  if (CHUNKS[n]) return CHUNKS[n];
  let buf;
  if (IS_SEA) buf = Buffer.from(sea.getAsset('pack' + n));
  else buf = fs.readFileSync(path.join(__dirname, 'dist', 'pack' + n + '.bin'));
  CHUNKS[n] = buf;
  return buf;
}
function asset(rel) { return INDEX.files[rel] || null; }

function sendAsset(req, res, rel) {
  const e = asset(rel);
  if (!e) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 ' + rel); return; }
  const all = chunk(e.c).subarray(e.o, e.o + e.l);
  const imm = !/\.html?$/.test(rel) && !/^index\.html$/.test(rel);
  const headers = {
    'Content-Type': e.m,
    'Accept-Ranges': 'bytes',
    'Cache-Control': imm ? 'public, max-age=31536000, immutable' : 'no-cache',
  };
  const range = req.headers.range;
  if (range && /^bytes=\d*-\d*$/.test(range)) {
    const [s, t] = range.replace('bytes=', '').split('-');
    let start = s ? Number(s) : 0;
    let end = t ? Math.min(Number(t), all.length - 1) : all.length - 1;
    if (start > end || start >= all.length) {
      res.writeHead(416, { 'Content-Range': `bytes */${all.length}` }).end();
      return;
    }
    res.writeHead(206, Object.assign({}, headers, {
      'Content-Range': `bytes ${start}-${end}/${all.length}`,
      'Content-Length': end - start + 1,
    }));
    res.end(req.method === 'HEAD' ? undefined : all.subarray(start, end + 1));
    return;
  }
  res.writeHead(200, Object.assign({}, headers, { 'Content-Length': all.length }));
  if (req.method === 'HEAD') { res.end(); return; }
  res.end(all);
}

function handle(req, res) {
  const url = req.url || '/';
  let p;
  try { p = decodeURIComponent(url.split('?')[0].split('#')[0]); }
  catch (e) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }).end('400 bad path'); return; }
  if (p === '/' || p === '') p = '/index.html';
  if (p.endsWith('/')) p += 'index.html';
  const rel = p.replace(/^\/+/, '');
  if (rel.split('/').includes('..')) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }).end('400 bad path'); return; }
  if (asset(rel)) { sendAsset(req, res, rel); return; }
  if (asset(rel + '.html')) { sendAsset(req, res, rel + '.html'); return; }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 ' + rel);
}

// 只有静态文件服务：不注册任何代理/反代路由，也不注册 WebSocket upgrade 隧道。
const server = http.createServer(handle);

function openBrowser(url) {
  if (NO_OPEN) return;
  if (process.platform === 'win32') exec(`start "" "${url}"`, { windowsHide: true });
  else if (process.platform === 'darwin') exec(`open "${url}"`);
  else exec(`xdg-open "${url}"`);
}

loadIndex();

let port = PORT0;
let tries = 0;
function listen() {
  server.once('error', err => {
    if (err.code === 'EADDRINUSE' && tries++ < 20) { port++; listen(); return; }
    console.error('启动失败：' + err.message);
    process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${port}/`;
    const mb = v => (v / 1048576).toFixed(1) + ' MB';
    console.log('');
    console.log('  OpusMC 单文件版已启动');
    console.log('  --------------------------------------------');
    console.log('  游戏入口:  ' + url);
    console.log('  运行模式:  本地静态资源（无代理、无反代、无隧道）');
    console.log('  P2P 联机:  PHP 信令 + WebRTC 直连');
    console.log('  内嵌资源:  ' + Object.keys(INDEX.files).length + ' 个文件，' + mb(INDEX.bytes));
    console.log('  --------------------------------------------');
    console.log('  关闭此窗口即退出游戏。');
    console.log('');
    openBrowser(url);
  });
}
listen();
