/* global window, document, navigator, btoa, atob */
(function (root) {
  'use strict';

  const PRESETS = [
    { id: 'spa', label: 'React / Vue SPA', domain: 'app.example.com', port: 3000 },
    { id: 'static', label: 'Static Website', domain: 'mysite.example.com', port: 80 },
    { id: 'proxy', label: 'Reverse Proxy API', domain: 'api.example.com', port: 3000 },
    { id: 'ws', label: 'WebSocket + API', domain: 'chat.example.com', port: 3001 },
    { id: 'lb', label: 'Load-Balanced Pool', domain: 'scale.example.com', port: 8080 },
  ];

  const LIFECYCLE_STAGES = [
    {
      id: 'dns',
      title: '1. DNS',
      summary: 'Resolves `example.com` to your server’s IP address before any HTTP packet reaches NGINX.',
      directive: 'DNS A / AAAA records',
    },
    {
      id: 'tls',
      title: '2. TLS / HTTP2',
      summary: 'NGINX negotiates `TLSv1.3` / `TLSv1.2`, validates certificates, and selects HTTP/2 multiplexing.',
      directive: 'listen 443 ssl; http2 on;',
    },
    {
      id: 'vhost',
      title: '3. server_name',
      summary: 'Inspects the `Host` header to pick the matching `server {}` block (unknown hosts hit `default_server` → `444`).',
      directive: 'server_name example.com;',
    },
    {
      id: 'ratelimit',
      title: '4. Rate Limit',
      summary: 'Checks the leaky-bucket counter per `$binary_remote_addr`. Overflows return `429 Too Many Requests`.',
      directive: 'limit_req zone=api burst=20 nodelay;',
    },
    {
      id: 'cache',
      title: '5. Proxy Cache',
      summary: 'Checks disk/RAM cache key. On `HIT`, returns immediately without touching the backend; on `STALE`, protects against outages.',
      directive: 'proxy_cache api_cache;',
    },
    {
      id: 'upstream',
      title: '6. Upstream LB',
      summary: 'On cache `MISS`, forwards over warm HTTP/1.1 keepalive sockets using `least_conn` or round-robin.',
      directive: 'proxy_pass http://api_pool;',
    },
    {
      id: 'response',
      title: '7. Response',
      summary: 'Applies compression (`gzip`/`br`), security headers (`add_header ... always;`), and writes JSON access logs.',
      directive: 'gzip on; add_header ... always;',
    },
  ];

  function encodeOptsToHash(opts) {
    try {
      return `#cfg=${encodeURIComponent(btoa(JSON.stringify(opts)))}`;
    } catch {
      return '';
    }
  }

  function decodeOptsFromHash(hashStr) {
    try {
      const m = String(hashStr || '').match(/cfg=([^&]+)/);
      if (!m) return null;
      return JSON.parse(atob(decodeURIComponent(m[1])));
    } catch {
      return null;
    }
  }

  function generateConfig(opts) {
    const domain = (opts.domain || 'example.com').trim();
    const port = Number(opts.port) || 3000;
    const lines = [];
    let score = 45;

    if (opts.preset === 'ws') {
      lines.push('map $http_upgrade $connection_upgrade {');
      lines.push('  default upgrade;');
      lines.push('  "" close;');
      lines.push('}');
      lines.push('');
    }

    if (opts.preset === 'lb') {
      lines.push('upstream app_cluster {');
      lines.push('  least_conn;');
      lines.push(`  server 10.0.1.10:${port} max_fails=3 fail_timeout=15s;`);
      lines.push(`  server 10.0.1.11:${port} max_fails=3 fail_timeout=15s;`);
      lines.push(`  server 10.0.1.12:${port} backup;`);
      lines.push('  keepalive 32;');
      lines.push('}');
      lines.push('');
      score += 10;
    }

    if (opts.rateLimit) {
      lines.push('limit_req_zone $binary_remote_addr zone=api_rl:10m rate=10r/s;');
      lines.push('limit_req_status 429;');
      lines.push('');
      score += 10;
    }

    if (opts.tls) {
      lines.push('server {');
      lines.push('  listen 80;');
      lines.push('  listen [::]:80;');
      lines.push(`  server_name ${domain} www.${domain};`);
      lines.push('  return 301 https://$host$request_uri;');
      lines.push('}');
      lines.push('');
      score += 15;
    }

    lines.push('server {');
    if (opts.tls) {
      lines.push('  listen 443 ssl;');
      lines.push('  listen [::]:443 ssl;');
      if (opts.http2) {
        lines.push('  http2 on;');
        score += 5;
      }
      lines.push(`  server_name ${domain};`);
      lines.push('');
      lines.push(`  ssl_certificate /etc/letsencrypt/live/${domain}/fullchain.pem;`);
      lines.push(`  ssl_certificate_key /etc/letsencrypt/live/${domain}/privkey.pem;`);
      lines.push('  ssl_protocols TLSv1.2 TLSv1.3;');
      lines.push('  ssl_prefer_server_ciphers off;');
      lines.push('  ssl_session_cache shared:SSL:10m;');
      lines.push('  ssl_session_tickets off;');
    } else {
      lines.push('  listen 80;');
      lines.push(`  server_name ${domain};`);
    }

    if (opts.hideTokens) {
      lines.push('  server_tokens off;');
      score += 5;
    }

    if (opts.secHeaders) {
      lines.push('');
      if (opts.tls) {
        lines.push('  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;');
      }
      lines.push('  add_header X-Content-Type-Options "nosniff" always;');
      lines.push('  add_header X-Frame-Options "SAMEORIGIN" always;');
      lines.push('  add_header Referrer-Policy "strict-origin-when-cross-origin" always;');
      score += 10;
    }

    if (opts.gzip) {
      lines.push('');
      lines.push('  gzip on;');
      lines.push('  gzip_vary on;');
      lines.push('  gzip_comp_level 5;');
      lines.push('  gzip_min_length 1024;');
      lines.push('  gzip_types text/plain text/css application/json application/javascript image/svg+xml;');
      score += 5;
    }

    if (opts.preset === 'static' || opts.preset === 'spa') {
      lines.push('');
      lines.push(`  root /var/www/${domain.split('.')[0]};`);
      lines.push('  index index.html;');
      lines.push('  sendfile on;');
      lines.push('');
      lines.push('  location / {');
      lines.push(opts.preset === 'spa' ? '    try_files $uri $uri/ /index.html;' : '    try_files $uri $uri/ =404;');
      lines.push('  }');
      if (opts.assetCache) {
        lines.push('');
        lines.push('  location ~* \\.(?:css|js|svg|png|jpg|webp|woff2)$ {');
        lines.push('    expires 1y;');
        lines.push('    add_header Cache-Control "public, max-age=31536000, immutable" always;');
        lines.push('    access_log off;');
        lines.push('  }');
        score += 5;
      }
    } else if (opts.preset === 'proxy' || opts.preset === 'lb' || opts.preset === 'ws') {
      lines.push('');
      lines.push('  location = /healthz {');
      lines.push('    access_log off;');
      lines.push('    return 200 "ok\\n";');
      lines.push('  }');
      lines.push('');
      lines.push('  location / {');
      if (opts.rateLimit) lines.push('    limit_req zone=api_rl burst=20 nodelay;');
      lines.push(`    proxy_pass ${opts.preset === 'lb' ? 'http://app_cluster' : `http://127.0.0.1:${port}`};`);
      lines.push('    proxy_http_version 1.1;');
      lines.push('    proxy_set_header Host $host;');
      lines.push('    proxy_set_header X-Real-IP $remote_addr;');
      lines.push('    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;');
      lines.push('    proxy_set_header X-Forwarded-Proto $scheme;');
      if (opts.preset === 'lb') {
        lines.push('    proxy_set_header Connection "";');
      }
      lines.push('  }');
      if (opts.preset === 'ws') {
        lines.push('');
        lines.push('  location /ws/ {');
        lines.push(`    proxy_pass http://127.0.0.1:${port};`);
        lines.push('    proxy_http_version 1.1;');
        lines.push('    proxy_set_header Upgrade $http_upgrade;');
        lines.push('    proxy_set_header Connection $connection_upgrade;');
        lines.push('    proxy_read_timeout 3600s;');
        lines.push('  }');
      }
    }

    if (opts.blockDotfiles) {
      lines.push('');
      lines.push('  location ~ /\\.(?!well-known) {');
      lines.push('    deny all;');
      lines.push('    access_log off;');
      lines.push('  }');
      score += 5;
    }

    lines.push('}');
    return { code: lines.join('\n'), score: Math.min(100, score) };
  }

  function lintConfig(raw) {
    const text = String(raw || '');
    const lines = text.split('\n');
    const findings = [];
    let score = 100;

    const add = (severity, line, title, detail, penalty) => {
      findings.push({ severity, line, title, detail });
      score = Math.max(0, score - penalty);
    };

    const openCount = (text.match(/\{/g) || []).length;
    const closeCount = (text.match(/\}/g) || []).length;
    if (openCount !== closeCount) {
      add('error', 1, 'Unbalanced curly braces', `Found ${openCount} "{" and ${closeCount} "}".`, 25);
    }

    let inLocation = false;
    let locDepth = 0;
    let hasServerAddHeader = false;
    let locHasAddHeader = false;
    let locAddHeaderLine = 0;
    let denyAllLine = 0;
    let allowLine = 0;
    let inIf = false;

    lines.forEach((line, idx) => {
      const t = line.trim();
      const lineNo = idx + 1;
      if (!t || t.startsWith('#')) return;

      if (/^location\b/.test(t)) {
        inLocation = true;
        locDepth = 1;
        locHasAddHeader = false;
        locAddHeaderLine = 0;
        denyAllLine = 0;
        allowLine = 0;
      } else if (inLocation) {
        if (t.includes('{')) locDepth += (t.match(/\{/g) || []).length;
        if (t.includes('}')) locDepth -= (t.match(/\}/g) || []).length;
        if (/^add_header\b/.test(t)) {
          locHasAddHeader = true;
          if (!locAddHeaderLine) locAddHeaderLine = lineNo;
        }
        if (/^deny\s+all\s*;/.test(t) && !denyAllLine) denyAllLine = lineNo;
        if (/^allow\b/.test(t) && !allowLine) allowLine = lineNo;
        if (/^if\s*\(/.test(t)) {
          inIf = true;
          if (/\{\s*(proxy_pass|add_header|root|alias|try_files)\b/.test(t)) {
            add('warning', lineNo, 'Risky directive inside `if` in `location`', 'Only `return` and `rewrite ... last` are 100% safe inside `location` `if` blocks ("if is evil"). Prefer `map`.', 10);
          }
        } else if (inIf && /^(proxy_pass|add_header|root|alias|try_files)\b/.test(t)) {
          add('warning', lineNo, 'Risky directive inside `if` in `location`', 'Only `return` and `rewrite ... last` are 100% safe inside `location` `if` blocks ("if is evil"). Prefer `map`.', 10);
        }
        if (inIf && t.includes('}')) inIf = false;
        if (locDepth <= 0) {
          if (hasServerAddHeader && locHasAddHeader) {
            add('warning', locAddHeaderLine || lineNo, '`add_header` overrides parent `server {}` headers', 'Defining any `add_header` inside `location {}` drops inherited security headers. Re-include your security headers snippet.', 8);
          }
          if (denyAllLine && allowLine && denyAllLine < allowLine) {
            add('error', denyAllLine, '`deny all;` appears before `allow`', 'NGINX evaluates access rules top-to-bottom—nobody will match the `allow` rule below.', 15);
          }
          inLocation = false;
          inIf = false;
        }
      } else if (/^add_header\b/.test(t)) {
        hasServerAddHeader = true;
      }

      if (!t.endsWith(';') && !t.endsWith('{') && !t.endsWith('}') && !t.endsWith('\\')) {
        if (/^(listen|server_name|root|index|proxy_pass|return|add_header|ssl_protocols|worker_processes|gzip|client_max_body_size)\s+/.test(t)) {
          add('error', lineNo, 'Possible missing semicolon (;)', `Line looks like a directive without a trailing ";": ${t.slice(0, 60)}`, 15);
        }
      }
      if (/listen\s+443\s+ssl\s+http2/i.test(t)) {
        add('warning', lineNo, 'Deprecated HTTP/2 listen syntax', 'NGINX 1.25.1+ prefers `listen 443 ssl;` with a separate `http2 on;` directive.', 6);
      }
      if (/ssl_protocols[^;]*(TLSv1\.0|TLSv1\.1|SSLv2|SSLv3|TLSv1(?!\.\d))/i.test(t)) {
        add('error', lineNo, 'Insecure legacy TLS protocol', 'Remove SSLv2/SSLv3/TLSv1/TLSv1.1 and allow only `TLSv1.2 TLSv1.3`.', 20);
      }
      if (/autoindex\s+on\s*;/i.test(t)) {
        add('warning', lineNo, 'Directory listing enabled', '`autoindex on;` exposes raw directory contents to visitors.', 8);
      }
      if (/proxy_pass\s+https?:\/\/[^;]+:\d+\/;/.test(t)) {
        add('info', lineNo, 'Trailing slash on proxy_pass', 'Verify you intentionally want NGINX to strip the matched `location` prefix.', 0);
      }
    });

    if (/upstream\b[\s\S]*keepalive\s+\d+/.test(text)) {
      if (!/proxy_http_version\s+1\.1\s*;/.test(text) || !/proxy_set_header\s+Connection\s+""\s*;/.test(text)) {
        add('warning', 0, 'Upstream `keepalive` missing HTTP/1.1 or empty `Connection`', 'Add `proxy_http_version 1.1;` and `proxy_set_header Connection "";` inside `location {}` so keepalive pooling activates.', 8);
      }
    }

    if (!/server_tokens\s+off\s*;/i.test(text)) {
      add('warning', 0, 'NGINX version exposed', 'Add `server_tokens off;` to hide your exact NGINX version from headers and error pages.', 8);
    }
    if (!/X-Content-Type-Options/i.test(text)) {
      add('warning', 0, 'Missing X-Content-Type-Options header', 'Add `add_header X-Content-Type-Options "nosniff" always;` to prevent MIME sniffing.', 7);
    }
    if (!/X-Frame-Options|frame-ancestors/i.test(text)) {
      add('info', 0, 'Missing clickjacking defense', 'Add `X-Frame-Options "SAMEORIGIN"` or CSP `frame-ancestors`.', 5);
    }
    if (!/gzip\s+on\s*;/i.test(text)) {
      add('info', 0, 'Compression not enabled', 'Consider adding `gzip on;` for text/CSS/JS/JSON responses.', 5);
    }
    if (/proxy_pass/i.test(text) && !/X-Forwarded-For/i.test(text)) {
      add('warning', 0, 'Missing X-Forwarded-For header', 'Pass `X-Forwarded-For` and `X-Forwarded-Proto` so backends see the real client IP and scheme.', 8);
    }
    if (/listen\s+443/i.test(text) && !/Strict-Transport-Security/i.test(text)) {
      add('info', 0, 'HSTS header not set', 'Once HTTPS works reliably everywhere, add `Strict-Transport-Security`.', 4);
    }
    if (/add_header/i.test(text) && !/\balways\s*;/.test(text)) {
      add('info', 0, 'add_header missing `always` flag', 'Without `always`, headers are omitted on `4xx`/`5xx` error pages.', 3);
    }

    return { score, findings };
  }

  const VIZ_RULES = [
    { id: 'r1', modifier: '=', pattern: '/healthz', label: 'location = /healthz', rank: 1, note: 'Exact match runs FIRST and stops immediately.' },
    { id: 'r2', modifier: '^~', pattern: '/uploads/', label: 'location ^~ /uploads/', rank: 2, note: 'Longest `^~` prefix skips all regex checks.' },
    { id: 'r3', modifier: '~*', pattern: '\\.(css|js|png|svg|jpg)$', label: 'location ~* \\.(css|js|png|svg|jpg)$', rank: 3, note: 'Case-insensitive regex checked in file order.' },
    { id: 'r4', modifier: '', pattern: '/api/', label: 'location /api/', rank: 4, note: 'Plain prefix match (longest prefix wins if no regex matched).' },
    { id: 'r5', modifier: '', pattern: '/', label: 'location /', rank: 5, note: 'Fallback catch-all prefix match.' },
  ];

  function evaluateLocationMatch(rawPath) {
    const uri = (rawPath || '/').startsWith('/') ? (rawPath || '/') : `/${rawPath}`;
    const steps = [];
    let winnerId = null;

    const exact = VIZ_RULES.find((r) => r.modifier === '=' && r.pattern === uri);
    steps.push({ rule: VIZ_RULES[0], hit: Boolean(exact), reason: exact ? 'Exact character match! Search stops immediately.' : 'URI does not equal `/healthz`.' });
    if (exact) {
      winnerId = exact.id;
      return { uri, winnerId, steps };
    }

    const prefixMatches = VIZ_RULES.filter((r) => (r.modifier === '' || r.modifier === '^~') && uri.startsWith(r.pattern));
    prefixMatches.sort((a, b) => b.pattern.length - a.pattern.length);
    const bestPrefix = prefixMatches[0] || null;

    const upRule = VIZ_RULES[1];
    const upHit = bestPrefix && bestPrefix.id === upRule.id;
    steps.push({
      rule: upRule,
      hit: Boolean(upHit),
      reason: upHit ? 'Longest prefix has `^~` — skips regex evaluation completely!' : 'Not the winning `^~` prefix.',
    });
    if (upHit) {
      winnerId = upRule.id;
      return { uri, winnerId, steps };
    }

    const rxRule = VIZ_RULES[2];
    const rx = new RegExp(rxRule.pattern, 'i');
    const rxHit = rx.test(uri);
    steps.push({
      rule: rxRule,
      hit: rxHit,
      reason: rxHit ? 'Case-insensitive regex matched file extension!' : 'URI did not match static asset regex.',
    });
    if (rxHit) {
      winnerId = rxRule.id;
      return { uri, winnerId, steps };
    }

    winnerId = bestPrefix ? bestPrefix.id : 'r5';
    steps.push({
      rule: VIZ_RULES[3],
      hit: winnerId === 'r4',
      reason: winnerId === 'r4' ? 'Longest plain prefix match `/api/` wins.' : 'URI does not start with `/api/`.',
    });
    steps.push({
      rule: VIZ_RULES[4],
      hit: winnerId === 'r5',
      reason: winnerId === 'r5' ? 'Catch-all fallback `location /` handles the request.' : 'A more specific rule already won.',
    });

    return { uri, winnerId, steps };
  }

  function stepBucket(level, capacity, incomingCount) {
    let cur = Math.max(0, level);
    const results = [];
    for (let i = 0; i < incomingCount; i++) {
      if (cur < capacity) {
        cur += 1;
        results.push(200);
      } else {
        results.push(429);
      }
    }
    return { level: cur, results };
  }

  function render(container, initialTab = 'generator', initialViz = 'location') {
    const U = root.N4AUtils;
    let activeTab = ['generator', 'linter', 'visualizer', 'composer'].includes(initialTab) ? initialTab : 'generator';
    let vizMode = ['location', 'bucket', 'lifecycle'].includes(initialViz) ? initialViz : 'location';

    const defaultGenOpts = {
      preset: 'spa',
      domain: 'app.example.com',
      port: 3000,
      tls: true,
      http2: true,
      hideTokens: true,
      secHeaders: true,
      gzip: true,
      assetCache: true,
      blockDotfiles: true,
      rateLimit: false,
    };
    const fromHash = typeof window !== 'undefined' ? decodeOptsFromHash(window.location.hash) : null;
    const genOpts = { ...defaultGenOpts, ...(fromHash && typeof fromHash === 'object' ? fromHash : {}) };

    let lintInput = `server {\n  listen 443 ssl http2;\n  server_name example.com;\n  ssl_protocols TLSv1.1 TLSv1.2 TLSv1.3;\n  add_header X-Frame-Options "SAMEORIGIN" always;\n\n  location /admin/ {\n    deny all;\n    allow 10.0.0.0/8;\n  }\n\n  location /api/ {\n    add_header Cache-Control "no-store";\n    proxy_pass http://127.0.0.1:3000/;\n  }\n}`;
    let vizPath = '/uploads/avatar.png';
    let selectedVizStep = null;
    let selectedLifecycleId = 'cache';

    const BUCKET_CAPACITY = 8;
    let bucketLevel = 0;
    let bucketLog = [];
    let bucketTimer = setInterval(() => {
      if (activeTab !== 'visualizer' || vizMode !== 'bucket') return;
      if (bucketLevel > 0) {
        bucketLevel = Math.max(0, bucketLevel - 1);
        updateBucketDom();
      }
    }, 850);

    function updateBucketDom() {
      const water = container.querySelector('#bucketWater');
      const label = container.querySelector('#bucketLevelLabel');
      if (!water || !label) return;
      const pct = Math.round((bucketLevel / BUCKET_CAPACITY) * 100);
      water.style.height = `${pct}%`;
      water.classList.toggle('hot', pct >= 60 && pct < 100);
      water.classList.toggle('full', pct >= 100);
      label.textContent = `${bucketLevel} / ${BUCKET_CAPACITY} queued`;
    }

    const compOpts = {
      tool: 'curl',
      target: 'http://localhost/',
      includeHeaders: true,
      gzip: true,
      sudo: true,
      testBeforeReload: true,
    };

    function composeCommand() {
      const s = compOpts.sudo ? 'sudo ' : '';
      if (compOpts.tool === 'curl') {
        const flags = [];
        if (compOpts.includeHeaders) flags.push('-I');
        if (compOpts.gzip) flags.push('-H "Accept-Encoding: gzip"');
        return `curl ${flags.join(' ')} ${compOpts.target}`.replace(/\s+/g, ' ').trim();
      }
      if (compOpts.tool === 'reload') {
        return compOpts.testBeforeReload ? `${s}nginx -t && ${s}nginx -s reload` : `${s}nginx -s reload`;
      }
      if (compOpts.tool === 'certbot') {
        return `${s}certbot --nginx -d ${compOpts.target.replace(/^https?:\/\//, '').split('/')[0]}`;
      }
      return `${s}ss -tlnp | grep nginx`;
    }

    function syncUrl() {
      const hash = activeTab === 'generator' ? encodeOptsToHash(genOpts) : '';
      const q = activeTab === 'visualizer' ? `?tab=visualizer&viz=${vizMode}` : `?tab=${activeTab}`;
      window.history.replaceState({}, '', `/builder${q}${hash}`);
    }

    function paint() {
      const gen = generateConfig(genOpts);
      const lint = lintConfig(lintInput);
      const viz = evaluateLocationMatch(vizPath);
      const composed = composeCommand();
      const activeStage = LIFECYCLE_STAGES.find((s) => s.id === selectedLifecycleId) || LIFECYCLE_STAGES[0];

      container.innerHTML = `
        <div class="page-hero">
          <span class="eyebrow">4-in-1 Offline Toolkit</span>
          <h1>NGINX Studio & Visual Tools</h1>
          <p>Generate shareable production configs, lint pasted files for subtle gotchas, explore 3 interactive visualizers, and compose copy-ready commands.</p>
        </div>

        <div class="pill-tabs-wrap">
          <div class="pill-tabs" role="tablist">
            <button type="button" class="pill-tab ${activeTab === 'generator' ? 'active' : ''}" data-studio-tab="generator">Config Generator</button>
            <button type="button" class="pill-tab ${activeTab === 'linter' ? 'active' : ''}" data-studio-tab="linter">Linter & Analyzer</button>
            <button type="button" class="pill-tab ${activeTab === 'visualizer' ? 'active' : ''}" data-studio-tab="visualizer">Visualizers (3)</button>
            <button type="button" class="pill-tab ${activeTab === 'composer' ? 'active' : ''}" data-studio-tab="composer">Command Composer</button>
          </div>
        </div>

        ${activeTab === 'generator' ? `
          <div class="studio-grid">
            <section class="card">
              <h2>Stack & Options</h2>
              <div class="form-group">
                <label for="genPreset">Preset</label>
                <select id="genPreset">
                  ${PRESETS.map((p) => `<option value="${p.id}" ${genOpts.preset === p.id ? 'selected' : ''}>${U.escapeHtml(p.label)}</option>`).join('')}
                </select>
              </div>
              <div class="grid-2">
                <div class="form-group">
                  <label for="genDomain">Domain Name</label>
                  <input type="text" id="genDomain" value="${U.escapeHtml(genOpts.domain)}">
                </div>
                <div class="form-group">
                  <label for="genPort">Backend Port</label>
                  <input type="number" id="genPort" min="1" max="65535" value="${genOpts.port}">
                </div>
              </div>
              <div class="toggle-grid">
                ${[
                  ['tls', 'HTTPS / Modern TLS'],
                  ['http2', 'HTTP/2 (http2 on;)'],
                  ['hideTokens', 'Hide Version (server_tokens off)'],
                  ['secHeaders', 'Security Headers'],
                  ['gzip', 'Gzip Compression'],
                  ['assetCache', 'Immutable Asset Cache'],
                  ['blockDotfiles', 'Block .env / .git'],
                  ['rateLimit', 'Rate Limiting (429)'],
                ]
                  .map(([k, label]) => `
                    <label class="toggle-item">
                      <input type="checkbox" data-gen-toggle="${k}" ${genOpts[k] ? 'checked' : ''}>
                      <span>${U.escapeHtml(label)}</span>
                    </label>
                  `)
                  .join('')}
              </div>
            </section>

            <section class="card">
              <div class="score-bar-card">
                <div class="score-row">
                  <span>Best-Practice Score</span>
                  <span class="badge ${gen.score >= 85 ? 'badge-green' : gen.score >= 65 ? 'badge-amber' : 'badge-danger'}" id="genScoreBadge">${gen.score} / 100</span>
                </div>
                <div class="progress-bar"><div class="progress-fill" id="genScoreFill" style="width:${gen.score}%;"></div></div>
                <div style="font-size:12px;color:var(--text-subtle);margin-top:6px;">URL updates automatically so you can bookmark or share this exact config!</div>
              </div>

              <div class="code-block-wrap" style="margin:0 0 12px;">
                <div class="code-header">
                  <span id="genFileName">${U.escapeHtml(genOpts.domain)}.conf</span>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="copy-btn" id="genCopyBtn">Copy</button>
                    <button type="button" class="copy-btn" id="genShareLinkBtn">Copy Link</button>
                    <button type="button" class="copy-btn" id="genDownloadBtn">Download</button>
                    <button type="button" class="copy-btn" id="genShareBtn">Share</button>
                  </div>
                </div>
                <pre><code id="genCodeOutput">${U.highlightCode(gen.code, 'nginx')}</code></pre>
              </div>
            </section>
          </div>
        ` : ''}

        ${activeTab === 'linter' ? `
          <div class="studio-grid">
            <section class="card">
              <h2>Paste NGINX Config</h2>
              <p style="font-size:0.9rem;margin-bottom:10px;">Detects braces, missing ${U.renderInlineMd('`;`')}, legacy TLS, ${U.renderInlineMd('`add_header`')} override traps, ${U.renderInlineMd('`deny all;`')} ordering, ${U.renderInlineMd('`if`')} pitfalls, and upstream ${U.renderInlineMd('`keepalive`')} gaps. Press <kbd>Ctrl+Enter</kbd> to analyze.</p>
              <textarea class="code-input" id="lintTextarea" spellcheck="false" aria-label="NGINX config to lint">${U.escapeHtml(lintInput)}</textarea>
              <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary" id="runLintBtn">Analyze Config</button>
                <button type="button" class="btn" id="loadCleanSampleBtn">Load Clean Sample</button>
              </div>
            </section>
            <section class="card">
              <div class="score-bar-card">
                <div class="score-row">
                  <span>Health Score</span>
                  <span class="badge ${lint.score >= 85 ? 'badge-green' : lint.score >= 60 ? 'badge-amber' : 'badge-danger'}">${lint.score} / 100</span>
                </div>
                <div class="progress-bar"><div class="progress-fill" style="width:${lint.score}%;"></div></div>
              </div>
              <h2 style="font-size:1.1rem;margin-bottom:10px;">Findings (${lint.findings.length})</h2>
              ${lint.findings.length === 0
                ? `<div class="empty-state">Zero issues detected! This config looks clean and hardened.</div>`
                : lint.findings
                    .map((f) => {
                      const cls = f.severity === 'error' ? 'badge-danger' : f.severity === 'warning' ? 'badge-amber' : 'badge-info';
                      return `
                        <div class="finding-item">
                          <div class="finding-head">
                            <span class="badge ${cls}">${f.severity.toUpperCase()}</span>
                            ${f.line > 0 ? `<span class="badge">Line ${f.line}</span>` : ''}
                            <strong>${U.renderInlineMd(f.title)}</strong>
                          </div>
                          <p style="font-size:0.88rem;">${U.renderInlineMd(f.detail)}</p>
                        </div>
                      `;
                    })
                    .join('')}
            </section>
          </div>
        ` : ''}

        ${activeTab === 'visualizer' ? `
          <section class="card">
            <div class="pill-tabs-wrap">
              <div class="pill-tabs" role="tablist">
                <button type="button" class="pill-tab ${vizMode === 'location' ? 'active' : ''}" data-viz-mode="location">Location Matcher</button>
                <button type="button" class="pill-tab ${vizMode === 'bucket' ? 'active' : ''}" data-viz-mode="bucket">Rate-Limit Leaky Bucket</button>
                <button type="button" class="pill-tab ${vizMode === 'lifecycle' ? 'active' : ''}" data-viz-mode="lifecycle">Request Lifecycle Flow</button>
              </div>
            </div>

            ${vizMode === 'location' ? `
              <h2>Interactive ${U.renderInlineMd('`location`')} Match Visualizer</h2>
              <p style="font-size:0.92rem;margin-bottom:14px;">Enter any URL path to watch NGINX evaluate exact (${U.renderInlineMd('`=`')}), non-regex prefix (${U.renderInlineMd('`^~`')}), regex (${U.renderInlineMd('`~*`')}), and fallback prefix rules.</p>
              <div class="filter-row" style="margin-bottom:10px;">
                <input type="text" id="vizPathInput" value="${U.escapeHtml(vizPath)}" placeholder="/uploads/avatar.png" aria-label="Request URI path">
                <button type="button" class="btn btn-primary" id="vizEvalBtn">Trace Request</button>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px;">
                ${['/healthz', '/uploads/avatar.png', '/assets/app.js', '/api/users', '/about'].map((p) =>
                  `<button type="button" class="pill-tab" data-viz-sample="${p}">${p}</button>`
                ).join('')}
              </div>
              <div class="viz-flow">
                ${viz.steps.map((step) => `
                  <div class="viz-step ${step.rule.id === viz.winnerId ? 'matched' : ''} ${selectedVizStep === step.rule.id ? 'selected' : ''}" data-viz-step="${step.rule.id}">
                    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
                      <strong>${U.renderInlineMd('`' + step.rule.label + '`')}</strong>
                      <span class="badge ${step.rule.id === viz.winnerId ? 'badge-green' : 'badge-info'}">${step.rule.id === viz.winnerId ? 'WINNER' : `Priority #${step.rule.rank}`}</span>
                    </div>
                    <p style="font-size:0.88rem;margin:6px 0 0;">${U.renderInlineMd(step.reason)}</p>
                  </div>
                `).join('')}
              </div>
              ${selectedVizStep ? `<div class="callout callout-info"><h4>Step Note</h4><p>${U.renderInlineMd((VIZ_RULES.find((r) => r.id === selectedVizStep) || {}).note || '')}</p></div>` : ''}
            ` : ''}

            ${vizMode === 'bucket' ? `
              <h2>Rate-Limit Leaky Bucket Simulator</h2>
              <p style="font-size:0.92rem;margin-bottom:14px;">Simulates ${U.renderInlineMd('`limit_req zone=api burst=8 nodelay;`')} draining steadily at ~1.2 req/s. Hammer <strong>Burst 10</strong> to watch ${U.renderInlineMd('`429 Too Many Requests`')} trigger!</p>
              <div class="bucket-layout">
                <div class="bucket-visual">
                  <div class="bucket-tank">
                    <div class="bucket-water" id="bucketWater" style="height:${Math.round((bucketLevel / BUCKET_CAPACITY) * 100)}%;"></div>
                  </div>
                  <strong id="bucketLevelLabel">${bucketLevel} / ${BUCKET_CAPACITY} queued</strong>
                  <span style="font-size:12px;color:var(--text-subtle);">Drains 1 req every 850ms</span>
                </div>
                <div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
                    <button type="button" class="btn btn-primary" id="bucketSend1">Send 1 Request</button>
                    <button type="button" class="btn" id="bucketBurst10">Fire Burst (10 reqs)</button>
                    <button type="button" class="btn" id="bucketResetBtn">Empty Bucket</button>
                  </div>
                  <p style="font-size:0.88rem;color:var(--text-muted);margin:0 0 8px;">Recent outcomes (most recent first):</p>
                  <div class="bucket-log">
                    ${bucketLog.length
                      ? bucketLog.slice(0, 32).map((code) => `<span class="badge ${code === 200 ? 'badge-green' : 'badge-danger'}">${code}</span>`).join('')
                      : '<span style="font-size:0.85rem;color:var(--text-subtle);">No requests sent yet.</span>'
                    }
                  </div>
                </div>
              </div>
            ` : ''}

            ${vizMode === 'lifecycle' ? `
              <h2>Request Lifecycle & Proxy Flow</h2>
              <p style="font-size:0.92rem;margin-bottom:10px;">Tap any stage below to see what NGINX executes and which directive controls it.</p>
              <div class="lifecycle-grid">
                ${LIFECYCLE_STAGES.map((st) => `
                  <button type="button" class="lifecycle-node ${selectedLifecycleId === st.id ? 'active' : ''}" data-lifecycle-id="${st.id}">
                    ${U.escapeHtml(st.title)}
                  </button>
                `).join('')}
              </div>
              <div class="callout callout-tip" style="margin-top:14px;">
                <h4>${U.escapeHtml(activeStage.title)}</h4>
                <p>${U.renderInlineMd(activeStage.summary)}</p>
                <div style="margin-top:8px;font-size:0.86rem;">Key Directive: <code>${U.escapeHtml(activeStage.directive)}</code></div>
              </div>
            ` : ''}
          </section>
        ` : ''}

        ${activeTab === 'composer' ? `
          <div class="studio-grid">
            <section class="card">
              <h2>Visual Command Composer</h2>
              <div class="form-group">
                <label for="compTool">Command Type</label>
                <select id="compTool">
                  <option value="curl" ${compOpts.tool === 'curl' ? 'selected' : ''}>Test HTTP Headers (curl)</option>
                  <option value="reload" ${compOpts.tool === 'reload' ? 'selected' : ''}>Validate & Reload (nginx)</option>
                  <option value="certbot" ${compOpts.tool === 'certbot' ? 'selected' : ''}>Issue Free TLS (certbot)</option>
                  <option value="ports" ${compOpts.tool === 'ports' ? 'selected' : ''}>Check Listening Ports (ss)</option>
                </select>
              </div>
              <div class="form-group">
                <label for="compTarget">URL / Domain</label>
                <input type="text" id="compTarget" value="${U.escapeHtml(compOpts.target)}">
              </div>
              <div class="toggle-grid">
                <label class="toggle-item"><input type="checkbox" id="compSudo" ${compOpts.sudo ? 'checked' : ''}><span>Prefix with sudo</span></label>
                <label class="toggle-item"><input type="checkbox" id="compHeaders" ${compOpts.includeHeaders ? 'checked' : ''}><span>Headers only (-I)</span></label>
                <label class="toggle-item"><input type="checkbox" id="compGzip" ${compOpts.gzip ? 'checked' : ''}><span>Test Gzip encoding</span></label>
                <label class="toggle-item"><input type="checkbox" id="compTestReload" ${compOpts.testBeforeReload ? 'checked' : ''}><span>Chain nginx -t first</span></label>
              </div>
            </section>
            <section class="card">
              <h2>Generated Command</h2>
              <div class="code-block-wrap">
                <div class="code-header">
                  <span>bash</span>
                  <button type="button" class="copy-btn" id="compCopyBtn">Copy</button>
                </div>
                <pre><code id="compCodeOutput">${U.highlightCode(composed, 'bash')}</code></pre>
              </div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary" id="runInSandboxBtn">Run in Sandbox →</button>
              </div>
            </section>
          </div>
        ` : ''}
      `;

      container.querySelectorAll('[data-studio-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTab = btn.getAttribute('data-studio-tab');
          syncUrl();
          paint();
        });
      });

      if (activeTab === 'generator') {
        syncUrl();
        const refreshGenInPlace = () => {
          const updated = generateConfig(genOpts);
          const codeEl = container.querySelector('#genCodeOutput');
          const fileEl = container.querySelector('#genFileName');
          const scoreBadge = container.querySelector('#genScoreBadge');
          const scoreFill = container.querySelector('#genScoreFill');
          if (codeEl) codeEl.innerHTML = U.highlightCode(updated.code, 'nginx');
          if (fileEl) fileEl.textContent = `${genOpts.domain || 'nginx'}.conf`;
          if (scoreBadge) {
            scoreBadge.textContent = `${updated.score} / 100`;
            scoreBadge.className = `badge ${updated.score >= 85 ? 'badge-green' : updated.score >= 65 ? 'badge-amber' : 'badge-danger'}`;
          }
          if (scoreFill) scoreFill.style.width = `${updated.score}%`;
          syncUrl();
          return updated;
        };

        container.querySelector('#genPreset').addEventListener('change', (e) => {
          genOpts.preset = e.target.value;
          const p = PRESETS.find((x) => x.id === genOpts.preset);
          if (p) {
            genOpts.domain = p.domain;
            genOpts.port = p.port;
          }
          paint();
        });
        container.querySelector('#genDomain').addEventListener('input', (e) => {
          genOpts.domain = e.target.value;
          refreshGenInPlace();
        });
        container.querySelector('#genPort').addEventListener('input', (e) => {
          genOpts.port = Number(e.target.value) || 3000;
          refreshGenInPlace();
        });
        container.querySelectorAll('[data-gen-toggle]').forEach((cb) => {
          cb.addEventListener('change', () => {
            genOpts[cb.getAttribute('data-gen-toggle')] = cb.checked;
            refreshGenInPlace();
          });
        });
        container.querySelector('#genCopyBtn').addEventListener('click', (e) => {
          U.copyText(generateConfig(genOpts).code);
          U.flashCopyButton(e.currentTarget);
        });
        container.querySelector('#genShareLinkBtn').addEventListener('click', (e) => {
          U.copyText(window.location.href, 'Shareable config link copied!');
          U.flashCopyButton(e.currentTarget, 'Link Copied ✓');
        });
        container.querySelector('#genDownloadBtn').addEventListener('click', () =>
          U.downloadFile(`${genOpts.domain || 'nginx'}.conf`, generateConfig(genOpts).code)
        );
        container.querySelector('#genShareBtn').addEventListener('click', async () => {
          const code = generateConfig(genOpts).code;
          if (navigator.share) {
            try {
              await navigator.share({ title: `${genOpts.domain} NGINX Config`, text: code });
            } catch {
              // cancelled
            }
          } else {
            U.copyText(code, 'Web Share unavailable — config copied!');
          }
        });
      } else if (activeTab === 'linter') {
        const ta = container.querySelector('#lintTextarea');
        const analyze = () => {
          lintInput = ta.value;
          paint();
        };
        container.querySelector('#runLintBtn').addEventListener('click', analyze);
        ta.addEventListener('keydown', (e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            analyze();
          }
        });
        container.querySelector('#loadCleanSampleBtn').addEventListener('click', () => {
          lintInput = generateConfig(genOpts).code;
          paint();
        });
      } else if (activeTab === 'visualizer') {
        container.querySelectorAll('[data-viz-mode]').forEach((btn) => {
          btn.addEventListener('click', () => {
            vizMode = btn.getAttribute('data-viz-mode');
            syncUrl();
            paint();
          });
        });

        if (vizMode === 'location') {
          const inp = container.querySelector('#vizPathInput');
          container.querySelector('#vizEvalBtn').addEventListener('click', () => {
            vizPath = inp.value.trim() || '/';
            selectedVizStep = null;
            paint();
          });
          inp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              vizPath = inp.value.trim() || '/';
              selectedVizStep = null;
              paint();
            }
          });
          container.querySelectorAll('[data-viz-sample]').forEach((btn) => {
            btn.addEventListener('click', () => {
              vizPath = btn.getAttribute('data-viz-sample');
              selectedVizStep = null;
              paint();
            });
          });
          container.querySelectorAll('[data-viz-step]').forEach((el) => {
            el.addEventListener('click', () => {
              selectedVizStep = el.getAttribute('data-viz-step');
              paint();
            });
          });
        } else if (vizMode === 'bucket') {
          updateBucketDom();
          container.querySelector('#bucketSend1').addEventListener('click', () => {
            const res = stepBucket(bucketLevel, BUCKET_CAPACITY, 1);
            bucketLevel = res.level;
            bucketLog = [...res.results.reverse(), ...bucketLog].slice(0, 40);
            paint();
          });
          container.querySelector('#bucketBurst10').addEventListener('click', () => {
            const res = stepBucket(bucketLevel, BUCKET_CAPACITY, 10);
            bucketLevel = res.level;
            bucketLog = [...res.results.reverse(), ...bucketLog].slice(0, 40);
            paint();
          });
          container.querySelector('#bucketResetBtn').addEventListener('click', () => {
            bucketLevel = 0;
            bucketLog = [];
            paint();
          });
        } else if (vizMode === 'lifecycle') {
          container.querySelectorAll('[data-lifecycle-id]').forEach((btn) => {
            btn.addEventListener('click', () => {
              selectedLifecycleId = btn.getAttribute('data-lifecycle-id');
              paint();
            });
          });
        }
      } else if (activeTab === 'composer') {
        const refreshCompInPlace = () => {
          const out = container.querySelector('#compCodeOutput');
          if (out) out.innerHTML = U.highlightCode(composeCommand(), 'bash');
        };
        container.querySelector('#compTool').addEventListener('change', (e) => {
          compOpts.tool = e.target.value;
          refreshCompInPlace();
        });
        container.querySelector('#compTarget').addEventListener('input', (e) => {
          compOpts.target = e.target.value;
          refreshCompInPlace();
        });
        container.querySelector('#compSudo').addEventListener('change', (e) => {
          compOpts.sudo = e.target.checked;
          refreshCompInPlace();
        });
        container.querySelector('#compHeaders').addEventListener('change', (e) => {
          compOpts.includeHeaders = e.target.checked;
          refreshCompInPlace();
        });
        container.querySelector('#compGzip').addEventListener('change', (e) => {
          compOpts.gzip = e.target.checked;
          refreshCompInPlace();
        });
        container.querySelector('#compTestReload').addEventListener('change', (e) => {
          compOpts.testBeforeReload = e.target.checked;
          refreshCompInPlace();
        });
        container.querySelector('#compCopyBtn').addEventListener('click', (e) => {
          U.copyText(composeCommand());
          U.flashCopyButton(e.currentTarget);
        });
        container.querySelector('#runInSandboxBtn').addEventListener('click', () => {
          if (root.N4AApp && root.N4AApp.navigateTo) {
            root.N4AApp.navigateTo(`/sandbox?cmd=${encodeURIComponent(composeCommand())}`);
          }
        });
      }

      U.attachPillTabFades(container);
    }

    paint();
    return () => {
      if (bucketTimer) {
        clearInterval(bucketTimer);
        bucketTimer = null;
      }
    };
  }

  root.N4AStudio = {
    PRESETS,
    LIFECYCLE_STAGES,
    encodeOptsToHash,
    decodeOptsFromHash,
    generateConfig,
    lintConfig,
    evaluateLocationMatch,
    stepBucket,
    render,
  };
})(typeof window !== 'undefined' ? window : globalThis);
