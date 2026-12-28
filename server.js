'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const data = require('./data/index');

const PUBLIC_DIR = path.resolve(__dirname, 'public');
const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '0.0.0.0';
const APP_VERSION = '1.1.1';

const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
});

const COMPRESSIBLE_EXTS = new Set([
  '.html',
  '.css',
  '.js',
  '.mjs',
  '.json',
  '.svg',
  '.txt',
  '.webmanifest',
]);

const SPA_ROUTES = new Set([
  '/',
  '/learn',
  '/sandbox',
  '/builder',
  '/projects',
  '/glossary',
  '/cheatsheet',
  '/quiz',
  '/profile',
]);

const SECURITY_HEADERS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
});

function makeEtag(buffer) {
  const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
  return `"${APP_VERSION}-${hash}"`;
}

function selectEncoding(req) {
  const header = String(req.headers['accept-encoding'] || '');
  if (/\bbr\b/i.test(header)) return 'br';
  if (/\bgzip\b/i.test(header)) return 'gzip';
  return null;
}

function compressBuffer(buffer, encoding) {
  if (encoding === 'br') {
    return zlib.brotliCompressSync(buffer, {
      params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: 5,
      },
    });
  }
  if (encoding === 'gzip') {
    return zlib.gzipSync(buffer, { level: 6 });
  }
  return buffer;
}

function applySecurityHeaders(res) {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(key, value);
  }
}

function matchesIfNoneMatch(req, etag) {
  const inm = req.headers['if-none-match'];
  if (!inm) return false;
  return inm.split(',').some((tag) => {
    const trimmed = tag.trim();
    return trimmed === '*' || trimmed === etag || trimmed === `W/${etag}`;
  });
}

const apiCache = new Map();

function getCompressedBuffer(entry, encoding) {
  if (!encoding) return entry.buffer;
  if (!entry.compressed) entry.compressed = Object.create(null);
  if (!entry.compressed[encoding]) {
    entry.compressed[encoding] = compressBuffer(entry.buffer, encoding);
  }
  return entry.compressed[encoding];
}

function sendPayload(req, res, statusCode, rawBuffer, contentType, options = {}) {
  applySecurityHeaders(res);
  res.setHeader('Content-Type', contentType);
  res.setHeader('Vary', 'Accept-Encoding');

  if (options.cacheControl) {
    res.setHeader('Cache-Control', options.cacheControl);
  }
  if (options.extraHeaders) {
    for (const [k, v] of Object.entries(options.extraHeaders)) {
      res.setHeader(k, v);
    }
  }

  const etag = options.etag || makeEtag(rawBuffer);
  res.setHeader('ETag', etag);

  if (statusCode === 200 && matchesIfNoneMatch(req, etag)) {
    res.statusCode = 304;
    res.end();
    return;
  }

  let body = rawBuffer;
  const shouldCompress = options.compress !== false && rawBuffer.length > 256;
  const encoding = shouldCompress ? selectEncoding(req) : null;
  if (encoding) {
    body = options.cacheEntry
      ? getCompressedBuffer(options.cacheEntry, encoding)
      : compressBuffer(rawBuffer, encoding);
    res.setHeader('Content-Encoding', encoding);
  }

  res.setHeader('Content-Length', body.length);
  res.statusCode = statusCode;
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(body);
}

function sendJson(req, res, statusCode, payload, cacheControl = 'public, max-age=300', cacheKey = null) {
  if (cacheKey && statusCode === 200) {
    let entry = apiCache.get(cacheKey);
    if (!entry) {
      const buffer = Buffer.from(JSON.stringify(payload), 'utf8');
      entry = { buffer, etag: makeEtag(buffer), compressed: Object.create(null) };
      apiCache.set(cacheKey, entry);
    }
    return sendPayload(req, res, statusCode, entry.buffer, 'application/json; charset=utf-8', {
      cacheControl,
      compress: true,
      etag: entry.etag,
      cacheEntry: entry,
    });
  }
  const buffer = Buffer.from(JSON.stringify(payload), 'utf8');
  sendPayload(req, res, statusCode, buffer, 'application/json; charset=utf-8', {
    cacheControl,
    compress: true,
  });
}

// Pre-built static cache (cleared automatically on restart; small footprint)
const fileCache = new Map();

function readStaticFile(absPath) {
  const stat = fs.statSync(absPath);
  const cached = fileCache.get(absPath);
  if (cached && cached.mtimeMs === stat.mtimeMs) {
    return cached;
  }
  const buffer = fs.readFileSync(absPath);
  const ext = path.extname(absPath).toLowerCase();
  const baseName = path.basename(absPath).toLowerCase();
  const isManifest = baseName === 'manifest.json' || baseName === 'manifest.webmanifest';
  const entry = {
    buffer,
    mtimeMs: stat.mtimeMs,
    etag: makeEtag(buffer),
    ext,
    contentType: isManifest
      ? 'application/manifest+json; charset=utf-8'
      : MIME_TYPES[ext] || 'application/octet-stream',
    compressible: COMPRESSIBLE_EXTS.has(ext) || isManifest,
    baseName,
    compressed: Object.create(null),
  };
  fileCache.set(absPath, entry);
  return entry;
}

function isSafeSubpath(rootDir, targetPath) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(targetPath);
  if (resolvedTarget === resolvedRoot) return true;
  return resolvedTarget.startsWith(resolvedRoot + path.sep);
}

function hasTraversalAttempt(rawPath) {
  if (rawPath.includes('\0')) return true;
  let decoded = rawPath;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return true;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return true;
  const segments = decoded.split('/');
  if (segments.some((seg) => seg === '..')) return true;
  return false;
}

function handleApi(req, res, pathname, urlObj) {
  if (pathname === '/api/health') {
    return sendJson(
      req,
      res,
      200,
      {
        status: 'ok',
        app: 'NGINX for All',
        version: APP_VERSION,
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
        stats: data.getStats(),
      },
      'no-store'
    );
  }

  if (pathname === '/api/curriculum') {
    return sendJson(req, res, 200, data.getCurriculum(), 'public, max-age=300', 'curriculum');
  }

  if (pathname === '/api/lessons') {
    const trackFilter = urlObj.searchParams.get('track');
    return sendJson(
      req,
      res,
      200,
      data.getLessonsList(trackFilter),
      'public, max-age=300',
      trackFilter ? `lessons:${trackFilter}` : 'lessons:all'
    );
  }

  if (pathname.startsWith('/api/lessons/')) {
    const slug = pathname.slice('/api/lessons/'.length);
    if (!slug || slug.includes('/') || !/^[a-z0-9-]+$/i.test(slug)) {
      return sendJson(req, res, 400, { error: 'Invalid lesson slug.' }, 'no-store');
    }
    const lesson = data.getLessonBySlug(slug);
    if (!lesson) {
      return sendJson(req, res, 404, { error: `Lesson "${slug}" not found.` }, 'no-store');
    }
    return sendJson(req, res, 200, lesson, 'public, max-age=300', `lesson:${slug}`);
  }

  if (pathname === '/api/glossary') {
    const q = urlObj.searchParams.get('q') || '';
    const category = urlObj.searchParams.get('category') || '';
    const key = !q && !category ? 'glossary:all' : null;
    return sendJson(req, res, 200, data.getGlossary({ q, category }), 'public, max-age=300', key);
  }

  if (pathname === '/api/cheatsheet') {
    const q = urlObj.searchParams.get('q') || '';
    const category = urlObj.searchParams.get('category') || '';
    const key = !q && !category ? 'cheatsheet:all' : null;
    return sendJson(req, res, 200, data.getCheatsheet({ q, category }), 'public, max-age=300', key);
  }

  if (pathname === '/api/quizzes') {
    const track = urlObj.searchParams.get('track') || '';
    return sendJson(req, res, 200, data.getQuizzes(track), 'public, max-age=300', `quizzes:${track || 'all'}`);
  }

  if (pathname === '/api/projects') {
    return sendJson(req, res, 200, data.getProjects(), 'public, max-age=300', 'projects:all');
  }

  if (pathname === '/api/search') {
    const q = (urlObj.searchParams.get('q') || '').trim();
    return sendJson(req, res, 200, data.search(q), 'no-store');
  }

  return sendJson(req, res, 404, { error: 'API endpoint not found.' }, 'no-store');
}

function serveStaticEntry(req, res, entry) {
  let cacheControl = 'public, max-age=86400';
  const extraHeaders = {};

  if (entry.baseName === 'sw.js') {
    cacheControl = 'no-cache, no-store, must-revalidate';
    extraHeaders['Service-Worker-Allowed'] = '/';
  } else if (entry.ext === '.html') {
    cacheControl = 'no-cache';
  } else if (entry.baseName === 'manifest.json') {
    cacheControl = 'no-cache';
  } else if (entry.ext === '.png' || entry.ext === '.svg') {
    cacheControl = 'public, max-age=604800';
  } else if (entry.ext === '.css' || entry.ext === '.js') {
    cacheControl = 'public, max-age=86400';
  }

  sendPayload(req, res, 200, entry.buffer, entry.contentType, {
    etag: entry.etag,
    compress: entry.compressible,
    cacheControl,
    extraHeaders,
    cacheEntry: entry,
  });
}

function isSpaRoute(pathname) {
  if (SPA_ROUTES.has(pathname)) return true;
  if (pathname.startsWith('/learn/')) return true;
  return false;
}

function requestHandler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(req, res, 405, { error: 'Method not allowed.' }, 'no-store');
  }

  const rawUrl = req.url || '/';
  const rawPathname = rawUrl.split('?')[0];

  if (hasTraversalAttempt(rawPathname)) {
    return sendPayload(
      req,
      res,
      403,
      Buffer.from('Forbidden', 'utf8'),
      'text/plain; charset=utf-8',
      { cacheControl: 'no-store', compress: false }
    );
  }

  let urlObj;
  try {
    urlObj = new URL(rawUrl, `http://${req.headers.host || 'localhost'}`);
  } catch {
    return sendJson(req, res, 400, { error: 'Bad request URL.' }, 'no-store');
  }

  let pathname;
  try {
    pathname = decodeURIComponent(urlObj.pathname);
  } catch {
    return sendJson(req, res, 400, { error: 'Invalid URL encoding.' }, 'no-store');
  }

  if (pathname.startsWith('/api/')) {
    return handleApi(req, res, pathname, urlObj);
  }

  // Try exact static file inside public/
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const candidate = path.resolve(PUBLIC_DIR, relative);

  if (!isSafeSubpath(PUBLIC_DIR, candidate)) {
    return sendPayload(
      req,
      res,
      403,
      Buffer.from('Forbidden', 'utf8'),
      'text/plain; charset=utf-8',
      { cacheControl: 'no-store', compress: false }
    );
  }

  if (fs.existsSync(candidate)) {
    const stat = fs.statSync(candidate);
    if (stat.isFile()) {
      const entry = readStaticFile(candidate);
      return serveStaticEntry(req, res, entry);
    }
  }

  // SPA History API fallback for known app routes
  if (isSpaRoute(pathname)) {
    const indexHtml = path.join(PUBLIC_DIR, 'index.html');
    const entry = readStaticFile(indexHtml);
    return serveStaticEntry(req, res, entry);
  }

  // Unknown non-API path with no extension -> SPA shell with 404 or fallback
  if (!path.extname(pathname)) {
    const indexHtml = path.join(PUBLIC_DIR, 'index.html');
    const entry = readStaticFile(indexHtml);
    return sendPayload(req, res, 404, entry.buffer, entry.contentType, {
      etag: entry.etag,
      compress: true,
      cacheControl: 'no-cache',
    });
  }

  return sendPayload(
    req,
    res,
    404,
    Buffer.from('Not Found', 'utf8'),
    'text/plain; charset=utf-8',
    { cacheControl: 'no-store', compress: false }
  );
}

function createServer() {
  return http.createServer(requestHandler);
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    process.stdout.write(
      `NGINX for All v${APP_VERSION} running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}\n`
    );
  });

  const shutdown = (signal) => {
    process.stdout.write(`\nReceived ${signal}, shutting down gracefully...\n`);
    server.close(() => {
      process.stdout.write('Server closed.\n');
      process.exit(0);
    });
    setTimeout(() => {
      process.stderr.write('Forced shutdown after timeout.\n');
      process.exit(1);
    }, 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = { createServer, requestHandler, APP_VERSION };
