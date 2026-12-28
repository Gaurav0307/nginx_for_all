'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const zlib = require('node:zlib');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { createServer } = require('../server');
const data = require('../data/index');

let server;
let baseUrl;

function request(urlPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      `${baseUrl}${urlPath}`,
      { method: 'GET', headers },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            raw: Buffer.concat(chunks),
          });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

function decodeBody(res) {
  const enc = res.headers['content-encoding'];
  if (enc === 'br') return zlib.brotliDecompressSync(res.raw).toString('utf8');
  if (enc === 'gzip') return zlib.gunzipSync(res.raw).toString('utf8');
  return res.raw.toString('utf8');
}

function loadClientModule(relPath, sandboxExtras = {}) {
  const abs = path.resolve(__dirname, '..', relPath);
  const src = fs.readFileSync(abs, 'utf8');
  const ctx = {
    window: {},
    console,
    Date,
    Math,
    Set,
    RegExp,
    JSON,
    Number,
    String,
    Array,
    Object,
    Boolean,
    ...sandboxExtras,
  };
  ctx.globalThis = ctx.window;
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: abs });
  return ctx.window;
}

test.before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

/* ==================== 1. Server, Compression, Security & SPA ==================== */
test('API endpoints return expected payloads and stats', async () => {
  const health = await request('/api/health');
  assert.equal(health.status, 200);
  const hJson = JSON.parse(decodeBody(health));
  assert.equal(hJson.status, 'ok');
  assert.equal(hJson.stats.tracks, 3);
  assert.equal(hJson.stats.lessons, 36);
  assert.ok(hJson.stats.glossaryTerms >= 40);
  assert.ok(hJson.stats.cheatsheetCommands >= 50);
  assert.equal(hJson.stats.quizQuestions, 48);
  assert.equal(hJson.stats.projects, 3);

  const curr = JSON.parse(decodeBody(await request('/api/curriculum')));
  assert.equal(curr.tracks.length, 3);
  for (const t of curr.tracks) {
    assert.equal(t.lessons.length, 12);
    assert.ok(t.commonMistakes.length >= 3);
    assert.ok(t.interviewQA.length >= 3);
  }

  const lessons = JSON.parse(decodeBody(await request('/api/lessons')));
  assert.equal(lessons.total, 36);

  const one = JSON.parse(decodeBody(await request('/api/lessons/location-matching-priority')));
  assert.equal(one.lesson.slug, 'location-matching-priority');
  assert.ok(one.prev);
  assert.ok(one.next);

  const glossary = JSON.parse(decodeBody(await request('/api/glossary')));
  assert.ok(glossary.total >= 40);

  const cheat = JSON.parse(decodeBody(await request('/api/cheatsheet')));
  assert.ok(cheat.total >= 50);

  const quizzes = JSON.parse(decodeBody(await request('/api/quizzes')));
  assert.equal(quizzes.total, 48);

  const projects = JSON.parse(decodeBody(await request('/api/projects')));
  assert.equal(projects.total, 3);

  const search = JSON.parse(decodeBody(await request('/api/search?q=proxy_pass')));
  assert.ok(search.total > 0);
  assert.ok(search.results.length > 0);
});

test('Brotli, gzip compression, ETag 304, and security headers work', async () => {
  const brRes = await request('/api/curriculum', { 'Accept-Encoding': 'br, gzip' });
  assert.equal(brRes.status, 200);
  assert.equal(brRes.headers['content-encoding'], 'br');
  assert.ok(brRes.headers['content-security-policy']);
  assert.equal(brRes.headers['x-content-type-options'], 'nosniff');
  assert.equal(brRes.headers['x-frame-options'], 'DENY');
  assert.ok(brRes.headers['referrer-policy']);
  assert.ok(brRes.headers['permissions-policy']);
  assert.ok(brRes.headers.etag);

  const parsed = JSON.parse(decodeBody(brRes));
  assert.equal(parsed.tracks.length, 3);

  const gzRes = await request('/api/curriculum', { 'Accept-Encoding': 'gzip' });
  assert.equal(gzRes.status, 200);
  assert.equal(gzRes.headers['content-encoding'], 'gzip');

  const notMod = await request('/api/curriculum', { 'If-None-Match': brRes.headers.etag });
  assert.equal(notMod.status, 304);
});

test('PWA manifest, service worker headers, and icons serve correctly', async () => {
  const manifest = await request('/manifest.json');
  assert.equal(manifest.status, 200);
  assert.match(manifest.headers['content-type'], /application\/manifest\+json/);
  const mJson = JSON.parse(decodeBody(manifest));
  assert.equal(mJson.name, 'NGINX for All');
  assert.ok(Array.isArray(mJson.shortcuts) && mJson.shortcuts.length >= 3);

  const sw = await request('/sw.js');
  assert.equal(sw.status, 200);
  assert.equal(sw.headers['service-worker-allowed'], '/');
  assert.match(sw.headers['cache-control'], /no-cache/);

  for (const icon of ['icon.svg', 'icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png']) {
    const res = await request(`/icons/${icon}`);
    assert.equal(res.status, 200, `Icon missing: ${icon}`);
    assert.ok(res.raw.length > 200, `Icon suspiciously tiny: ${icon}`);
  }
});

test('All SPA routes serve index.html and path traversal is blocked', async () => {
  const spaRoutes = [
    '/',
    '/learn',
    '/learn/what-is-nginx-and-why',
    '/sandbox',
    '/builder',
    '/projects',
    '/glossary',
    '/cheatsheet',
    '/quiz',
    '/profile',
  ];
  for (const route of spaRoutes) {
    const res = await request(route);
    assert.equal(res.status, 200, `SPA route failed: ${route}`);
    assert.match(decodeBody(res), /NGINX for All/);
  }

  const { port } = server.address();
  for (const evil of ['/../../etc/passwd', '/%2e%2e/server.js', '/..%2f..%2fpackage.json']) {
    const status = await new Promise((resolve, reject) => {
      const socket = net.connect(port, '127.0.0.1', () => {
        socket.write(`GET ${evil} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n`);
      });
      let dataStr = '';
      socket.on('data', (chunk) => { dataStr += chunk.toString('utf8'); });
      socket.on('end', () => {
        const m = dataStr.match(/^HTTP\/1\.\d\s+(\d+)/);
        resolve(m ? Number(m[1]) : 0);
      });
      socket.on('error', reject);
    });
    assert.ok(status === 403 || status === 400, `Traversal not blocked for ${evil} (got ${status})`);
  }
});

/* ==================== 2. Pedagogy & Content Integrity ==================== */
test('Every single lesson satisfies full pedagogy requirements', () => {
  const glossaryIds = new Set(data.glossary.map((g) => g.id));
  const seenSlugs = new Set();
  const seenIds = new Set();

  for (const lesson of data.allLessons) {
    assert.ok(!seenSlugs.has(lesson.slug), `Duplicate slug: ${lesson.slug}`);
    assert.ok(!seenIds.has(lesson.id), `Duplicate lesson id: ${lesson.id}`);
    seenSlugs.add(lesson.slug);
    seenIds.add(lesson.id);

    assert.equal(lesson.objectives.length, 3, `${lesson.slug} should have 3 objectives`);
    assert.ok(lesson.plainEnglish && lesson.plainEnglish.length > 60, `${lesson.slug} missing rich plainEnglish`);
    assert.ok(Array.isArray(lesson.keyTerms) && lesson.keyTerms.length >= 1, `${lesson.slug} missing keyTerms`);
    for (const tid of lesson.keyTerms) {
      assert.ok(glossaryIds.has(tid), `${lesson.slug} references unknown glossary ID: ${tid}`);
    }

    const codeSections = lesson.sections.filter((s) => s.type === 'code');
    assert.ok(codeSections.length >= 1, `${lesson.slug} needs at least one code section`);
    for (const cs of codeSections) {
      assert.ok(Array.isArray(cs.breakdown) && cs.breakdown.length >= 2, `${lesson.slug} code block missing breakdown`);
    }

    assert.ok(lesson.proTip && lesson.proTip.length > 20, `${lesson.slug} missing proTip`);
    assert.ok(lesson.dosAndDonts.dos.length >= 3, `${lesson.slug} needs >= 3 dos`);
    assert.ok(lesson.dosAndDonts.donts.length >= 3, `${lesson.slug} needs >= 3 donts`);
    assert.ok(lesson.miniQuiz && lesson.miniQuiz.options.length >= 3, `${lesson.slug} missing miniQuiz`);
    assert.ok(
      lesson.miniQuiz.answer >= 0 && lesson.miniQuiz.answer < lesson.miniQuiz.options.length,
      `${lesson.slug} miniQuiz answer out of range`
    );
    assert.ok(lesson.miniQuiz.explanation.length > 10, `${lesson.slug} miniQuiz missing explanation`);
  }
});

test('Zero odd backticks, odd **, duplicate IDs, or invalid quiz answers across all data', () => {
  const checkText = (text, label) => {
    if (typeof text !== 'string') return;
    const ticks = (text.match(/`/g) || []).length;
    assert.equal(ticks % 2, 0, `Odd backtick count in ${label}: ${text}`);
    // Strip code spans before counting **
    const noCode = text.replace(/`[^`]*`/g, '');
    const stars = (noCode.match(/\*\*/g) || []).length;
    assert.equal(stars % 2, 0, `Odd ** count in ${label}: ${text}`);
  };

  for (const g of data.glossary) {
    checkText(g.shortDef, `glossary:${g.id}.shortDef`);
    checkText(g.definition, `glossary:${g.id}.definition`);
    checkText(g.analogy, `glossary:${g.id}.analogy`);
  }
  assert.equal(new Set(data.glossary.map((g) => g.id)).size, data.glossary.length, 'Duplicate glossary IDs');

  for (const c of data.cheatsheet) {
    checkText(c.title, `cheatsheet:${c.id}.title`);
    checkText(c.description, `cheatsheet:${c.id}.description`);
  }
  assert.equal(new Set(data.cheatsheet.map((c) => c.id)).size, data.cheatsheet.length, 'Duplicate cheatsheet IDs');

  const quizIds = new Set();
  for (const q of data.quizzes) {
    assert.ok(!quizIds.has(q.id), `Duplicate quiz id: ${q.id}`);
    quizIds.add(q.id);
    assert.ok(q.answer >= 0 && q.answer < q.options.length, `Invalid quiz answer on ${q.id}`);
    checkText(q.question, `quiz:${q.id}.question`);
    q.options.forEach((opt, idx) => checkText(opt, `quiz:${q.id}.options[${idx}]`));
    checkText(q.explanation, `quiz:${q.id}.explanation`);
  }

  for (const l of data.allLessons) {
    checkText(l.title, `lesson:${l.slug}.title`);
    checkText(l.summary, `lesson:${l.slug}.summary`);
    checkText(l.plainEnglish, `lesson:${l.slug}.plainEnglish`);
    checkText(l.proTip, `lesson:${l.slug}.proTip`);
    l.objectives.forEach((o, i) => checkText(o, `lesson:${l.slug}.obj[${i}]`));
    checkText(l.miniQuiz.question, `lesson:${l.slug}.miniQuiz.q`);
    l.miniQuiz.options.forEach((o, i) => checkText(o, `lesson:${l.slug}.miniQuiz.opt[${i}]`));
    checkText(l.miniQuiz.explanation, `lesson:${l.slug}.miniQuiz.exp`);
  }
});

/* ==================== 3. Interactive Client Modules ==================== */
test('Inline markdown parser and syntax highlighter work safely', () => {
  const { N4AUtils } = loadClientModule('public/js/utils.js');
  const html = N4AUtils.renderInlineMd('Use `proxy_pass` and `server_name` with **bold** and *italic*');
  assert.match(html, /<code>proxy_pass<\/code>/);
  assert.match(html, /<code>server_name<\/code>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<em>italic<\/em>/);
  assert.equal(N4AUtils.renderInlineMd('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');

  const hi = N4AUtils.highlightCode('server {\n  proxy_pass http://127.0.0.1:3000; # backend\n  server_name $host;\n}', 'nginx');
  assert.match(hi, /class="tok-block">server</);
  assert.match(hi, /class="tok-directive">proxy_pass</);
  assert.match(hi, /class="tok-var">\$host</);
  assert.match(hi, /class="tok-comment"> # backend</);
  assert.match(N4AUtils.highlightCode('return 200 "<script>";', 'nginx'), /&lt;script&gt;/);
  assert.match(N4AUtils.highlightCode('rewrite ^/a/(.*)$ /b/$1 permanent;', 'nginx'), /class="tok-var">\$1</);
  assert.match(N4AUtils.highlightCode('sudo nginx -t && sudo nginx -s reload', 'bash'), /tok-directive">nginx<[\s\S]*tok-directive">nginx</);
  assert.ok(!N4AUtils.highlightInteractiveCode('line1\nline2', 'nginx').includes('\n'), 'highlightInteractiveCode must not add literal \\n between block spans');
});

test('Sandbox simulator executes commands, live config editing, cache HIT, and 413 fix', () => {
  const mem = {};
  const localStorage = {
    getItem: (k) => mem[k] || null,
    setItem: (k, v) => { mem[k] = v; },
  };
  const { N4ASandbox } = loadClientModule('public/js/sandbox.js', { localStorage });
  let state = N4ASandbox.createInitialState();

  state = N4ASandbox.runCommandLine(state, 'nginx -v && nginx -t && nginx -s reload');
  assert.equal(state.seen.version, true);
  assert.equal(state.seen.tested, true);
  assert.equal(state.seen.reloaded, true);
  assert.equal(state.reloads, 1);

  state = N4ASandbox.runCommandLine(state, 'ln -s /etc/nginx/sites-available/portfolio.conf /etc/nginx/sites-enabled/ && nginx -s reload');
  assert.ok(state.enabledSites.includes('portfolio.conf'));

  // Proxy cache MISS -> HIT
  state = N4ASandbox.runCommandLine(state, 'curl -I http://localhost/cached/ && curl -I http://localhost/cached/');
  assert.equal(state.seen.cacheHit, true);

  // 413 upload limit -> fix -> 200 OK
  state = N4ASandbox.runCommandLine(state, 'curl -X POST --data 5m http://localhost/upload');
  assert.equal(state.seen.uploadOk, false);
  state = N4ASandbox.runCommandLine(state, 'fix-upload && nginx -s reload && curl -X POST --data 5m http://localhost/upload');
  assert.equal(state.seen.uploadOk, true);

  // Editable config: server_tokens off + missing semicolon caught
  state.defaultConf = state.defaultConf.replace('server_tokens on;', 'server_tokens off;');
  state = N4ASandbox.runCommandLine(state, 'nginx -t && nginx -s reload');
  assert.equal(state.seen.hidTokens, true);
  assert.equal(N4ASandbox.parseLiveConfig('server { listen 80 }').ok, false);

  // Trigger debug scenario and fix it
  const dbg = N4ASandbox.DEBUG_SCENARIOS.find((d) => d.id === 'dbg-502');
  dbg.setup(state);
  assert.equal(state.upstreamUp, false);
  state = N4ASandbox.runCommandLine(state, 'fix-upstream && curl -I http://localhost/api/');
  assert.equal(state.upstreamUp, true);
  assert.equal(state.seen.curledApiOk, true);
  assert.equal(dbg.check(state), true);
});

test('Studio generator, smarter linter, leaky bucket, and location visualizer work', () => {
  const { N4AStudio } = loadClientModule('public/js/studio.js', { btoa, atob });

  const genOpts = {
    preset: 'lb',
    domain: 'scale.example.com',
    port: 8080,
    tls: true,
    http2: true,
    hideTokens: true,
    secHeaders: true,
    gzip: true,
    assetCache: true,
    blockDotfiles: true,
    rateLimit: true,
  };
  const hash = N4AStudio.encodeOptsToHash(genOpts);
  assert.deepEqual(N4AStudio.decodeOptsFromHash(hash), genOpts);

  const gen = N4AStudio.generateConfig(genOpts);
  assert.ok(gen.score >= 90);
  assert.match(gen.code, /upstream app_cluster/);
  assert.match(gen.code, /limit_req_status 429/);
  assert.match(gen.code, /http2 on;/);

  const badLint = N4AStudio.lintConfig(
    'upstream pool { server 10.0.0.1:8080; keepalive 16; }\nserver {\n listen 443 ssl http2;\n ssl_protocols TLSv1.1 TLSv1.2;\n add_header X-Frame-Options "DENY" always;\n location /admin/ {\n  deny all;\n  allow 10.0.0.0/8;\n }\n location /api/ {\n  add_header Cache-Control "no-store";\n  if ($args) { proxy_pass http://pool; }\n }\n}'
  );
  assert.ok(badLint.score < 50);
  assert.ok(badLint.findings.some((f) => /deny all/i.test(f.title)));
  const overrideFinding = badLint.findings.find((f) => /add_header/i.test(f.title) && /overrides/i.test(f.title));
  assert.ok(overrideFinding);
  assert.equal(overrideFinding.line, 11, 'add_header override should point at the add_header line, not closing brace');
  assert.ok(badLint.findings.some((f) => /keepalive/i.test(f.title)));
  assert.ok(badLint.findings.some((f) => /if/i.test(f.title)));

  const goodLint = N4AStudio.lintConfig(gen.code);
  assert.ok(goodLint.score >= 90);

  const burst = N4AStudio.stepBucket(0, 8, 10);
  assert.equal(burst.level, 8);
  assert.equal(burst.results.filter((x) => x === 200).length, 8);
  assert.equal(burst.results.filter((x) => x === 429).length, 2);

  assert.equal(N4AStudio.evaluateLocationMatch('/healthz').winnerId, 'r1');
  assert.equal(N4AStudio.evaluateLocationMatch('/uploads/avatar.png').winnerId, 'r2');
  assert.equal(N4AStudio.evaluateLocationMatch('/assets/app.js').winnerId, 'r3');
  assert.equal(N4AStudio.evaluateLocationMatch('/api/users').winnerId, 'r4');
  assert.equal(N4AStudio.evaluateLocationMatch('/about').winnerId, 'r5');
});

test('README and SVG visuals stay in sync with live dataset stats', () => {
  const stats = data.getStats();
  const readme = fs.readFileSync(path.resolve(__dirname, '..', 'README.md'), 'utf8');
  const banner = fs.readFileSync(path.resolve(__dirname, '..', 'assets', 'banner.svg'), 'utf8');
  const roadmap = fs.readFileSync(path.resolve(__dirname, '..', 'assets', 'roadmap.svg'), 'utf8');

  assert.ok(readme.includes(`${stats.lessons} lessons`), 'README lesson count out of sync');
  assert.ok(readme.includes(`${stats.quizQuestions} quiz questions`), 'README quiz count out of sync');
  assert.ok(banner.includes(`${stats.lessons} Rich Lessons`), 'banner.svg lesson count out of sync');
  assert.ok(roadmap.includes('12 Lessons'), 'roadmap.svg track count out of sync');
});
