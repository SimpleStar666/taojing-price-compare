import http from 'node:http';
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { compareProducts } from './lib/compare.mjs';
import { DealsSourceError, SOURCE, dealsCacheStats } from './lib/mmb.mjs';
import { recognizeImage, warmupRecognize, getRecognizeStatus, RecognizeError } from './lib/recognize.mjs';
import { norm } from './lib/catalog.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, 'public');
const DEFAULT_PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';
const BODY_LIMIT = 12 * 1024 * 1024;
const FEATURED_QUERY = '森马 衬衫';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.statusCode = status;
  }
}

const compareCache = new Map();
const COMPARE_TTL = 3 * 60 * 1000;
let featuredCache = null;

function securityHeaders(extra = {}) {
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
    ...extra,
  };
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, securityHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  }));
  res.end(body);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > BODY_LIMIT) {
        reject(new HttpError(413, '请求内容过大，请换一张小于 8MB 的图片'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new HttpError(400, '请求格式有误'));
      }
    });
    req.on('error', () => reject(new HttpError(400, '读取请求失败')));
  });
}

function compactFeatured(result) {
  const pick = (platform) => {
    const p = result.platforms[platform];
    const best = p.offers[0] || null;
    return {
      low: p.low,
      count: p.count,
      best: best ? { title: best.title, img: best.img, mall: best.mall, price: best.price, attrSummary: best.attrSummary } : null,
    };
  };
  return {
    query: result.query,
    verdict: result.verdict,
    platforms: { taobao: pick('taobao'), jd: pick('jd') },
    fetchedAt: result.fetchedAt,
  };
}

async function getFeatured(force = false) {
  if (!force && featuredCache && Date.now() - featuredCache.cachedAt < 6 * 60 * 1000) {
    return featuredCache.value;
  }
  try {
    const result = await compareProducts(FEATURED_QUERY);
    const value = { featured: compactFeatured(result), source: result.source };
    featuredCache = { cachedAt: Date.now(), value };
    return value;
  } catch {
    return null;
  }
}

async function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  try { rel = decodeURIComponent(rel); } catch { throw new HttpError(400, '无效路径'); }
  const filePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== path.join(PUBLIC_DIR, 'index.html')) {
    throw new HttpError(403, '禁止访问');
  }
  let stat;
  try {
    stat = await fs.stat(filePath);
  } catch {
    throw new HttpError(404, '未找到页面');
  }
  if (stat.isDirectory()) throw new HttpError(404, '未找到页面');
  const ext = path.extname(filePath).toLowerCase();
  const isAsset = filePath.includes(`${path.sep}assets${path.sep}`) || filePath.includes(`${path.sep}fonts${path.sep}`);
  res.writeHead(200, securityHeaders({
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': isAsset ? 'public, max-age=604800' : 'no-cache',
  }));
  if (req.method === 'HEAD') { res.end(); return; }
  createReadStream(filePath).pipe(res);
}

export function createApp() {
  return http.createServer(async (req, res) => {
    const started = Date.now();
    let url;
    try {
      url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    } catch {
      sendJson(res, 400, { ok: false, error: '无效请求' });
      return;
    }
    const pathname = url.pathname;

    try {
      if (pathname === '/api/health' && req.method === 'GET') {
        sendJson(res, 200, {
          ok: true,
          time: new Date().toISOString(),
          source: { name: SOURCE.name, url: SOURCE.url },
          models: getRecognizeStatus(),
          cache: dealsCacheStats(),
          uptimeSec: Math.round(process.uptime()),
        });
        return;
      }

      if (pathname === '/api/featured' && req.method === 'GET') {
        const payload = await getFeatured(url.searchParams.get('refresh') === '1');
        sendJson(res, 200, payload ? { ok: true, ...payload } : { ok: false, error: '暂时取不到示例数据' });
        return;
      }

      if (pathname === '/api/compare' && req.method === 'GET') {
        const q = (url.searchParams.get('q') || '').replace(/\s+/g, ' ').trim();
        if (!q) throw new HttpError(400, '请输入想比价的商品');
        if (q.length > 60) throw new HttpError(400, '商品名称请控制在 60 个字以内');
        const refresh = url.searchParams.get('refresh') === '1';
        const cacheKey = norm(q);
        const cached = compareCache.get(cacheKey);
        let result;
        if (!refresh && cached && Date.now() - cached.cachedAt < COMPARE_TTL) {
          result = { ...cached.value, cacheHit: true };
        } else {
          result = await compareProducts(q, { refresh });
          if (compareCache.size >= 60) compareCache.delete(compareCache.keys().next().value);
          compareCache.set(cacheKey, { cachedAt: Date.now(), value: result });
        }
        sendJson(res, 200, result);
        return;
      }

      if (pathname === '/api/recognize' && req.method === 'POST') {
        const body = await readJson(req);
        if (!body || typeof body.image !== 'string') throw new HttpError(400, '请选择一张图片');
        const result = await recognizeImage({
          image: body.image,
          hint: typeof body.hint === 'string' ? body.hint : '',
          filename: typeof body.filename === 'string' ? body.filename : '',
        });
        sendJson(res, 200, result);
        return;
      }

      if (pathname.startsWith('/api/')) {
        throw new HttpError(404, '接口不存在');
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        throw new HttpError(405, '不支持的请求方式');
      }
      await serveStatic(req, res, pathname);
    } catch (error) {
      const status = error instanceof HttpError || error instanceof DealsSourceError || error instanceof RecognizeError
        ? error.statusCode
        : 500;
      if (status >= 500) console.error(`[${new Date().toISOString()}] ${req.method} ${pathname} -> ${status}`, error?.message || error);
      if (!res.headersSent) {
        const message = status === 500 ? '服务开小差了，请稍后再试' : (error.message || '请求失败');
        sendJson(res, status, { ok: false, error: message, code: error.name || 'Error', elapsedMs: Date.now() - started });
      } else {
        res.end();
      }
    }
  });
}

function listenWithFallback(server, port, host) {
  return new Promise((resolve, reject) => {
    let current = port;
    let attempts = 0;
    const onError = (error) => {
      if (error.code === 'EADDRINUSE' && attempts < 12) {
        attempts++;
        current++;
        setTimeout(() => server.listen(current, host), 60);
      } else {
        reject(error);
      }
    };
    server.on('error', onError);
    server.once('listening', () => {
      server.off('error', onError);
      resolve(current);
    });
    server.listen(current, host);
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const server = createApp();
  const port = await listenWithFallback(server, DEFAULT_PORT, HOST);
  const openHost = HOST === '0.0.0.0' ? '127.0.0.1' : HOST;
  const pageUrl = `http://${openHost}:${port}`;
  console.log(`\n  价差 · 比价服务已启动  ${pageUrl}\n`);
  if (process.argv.includes('--open') && !process.argv.includes('--no-open')) {
    try {
      const cmd = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', pageUrl]] : process.platform === 'darwin' ? ['open', [pageUrl]] : ['xdg-open', [pageUrl]];
      const child = spawn(cmd[0], cmd[1], { detached: true, stdio: 'ignore' });
      child.on('error', () => {});
      child.unref();
    } catch { /* 打开浏览器失败不影响服务 */ }
  }
  // 后台预热：示例比价数据 + 图片识别模型
  getFeatured().then((f) => {
    if (f?.featured) console.log(`  示例数据就绪：${f.featured.query} → ${f.featured.verdict.headline}`);
  }).catch(() => {});
  warmupRecognize().then((s) => {
    console.log(`  图片识别模型：CLIP ${s.clip}${s.ocr === 'ready' ? ' · OCR ready' : s.ocr === 'error' ? ` · OCR 不可用（${s.ocrError}）` : ''}`);
  }).catch(() => {});
  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
