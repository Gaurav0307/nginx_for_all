/* global window, document, localStorage */
(function (root) {
  'use strict';

  const SANDBOX_STORAGE = 'n4a_sandbox_v2';

  const DEFAULT_CONF = `server {
  listen 80 default_server;
  server_name localhost;
  root /var/www/html;
  server_tokens on;
  gzip on;
  client_max_body_size 1m;

  location / {
    try_files $uri $uri/ =404;
  }

  location /api/ {
    proxy_pass http://127.0.0.1:3000;
  }

  location /cached/ {
    proxy_cache api_cache;
    proxy_pass http://127.0.0.1:3000;
  }
}`;

  const LABS = [
    {
      id: 'lab-1',
      title: '1. Inspect NGINX Version & Config',
      xp: 30,
      goal: 'Run `nginx -v` and validate syntax with `nginx -t`.',
      hint: 'Try chaining: nginx -v && nginx -t',
      check: (s) => s.seen.version && s.seen.tested,
    },
    {
      id: 'lab-2',
      title: '2. Test & Graceful Reload',
      xp: 40,
      goal: 'Reload NGINX safely with `nginx -s reload`.',
      hint: 'Run: nginx -t && nginx -s reload',
      check: (s) => s.seen.reloaded,
    },
    {
      id: 'lab-3',
      title: '3. Enable Your First Site',
      xp: 50,
      goal: 'Symlink `portfolio.conf` into `sites-enabled/` and reload.',
      hint: 'Run: ln -s /etc/nginx/sites-available/portfolio.conf /etc/nginx/sites-enabled/ && nginx -s reload',
      check: (s) => s.enabledSites.includes('portfolio.conf') && s.seen.reloadedAfterEnable,
    },
    {
      id: 'lab-4',
      title: '4. Probe Response Headers',
      xp: 40,
      goal: 'Inspect headers with `curl -I http://localhost/`.',
      hint: 'Run: curl -I http://localhost/',
      check: (s) => s.seen.curledHeaders,
    },
    {
      id: 'lab-5',
      title: '5. Verify Listening Sockets',
      xp: 40,
      goal: 'Check which ports NGINX binds with `ss -tlnp`.',
      hint: 'Run: ss -tlnp',
      check: (s) => s.seen.checkedPorts,
    },
    {
      id: 'lab-6',
      title: '6. Check Error Logs & Test Gzip',
      xp: 50,
      goal: 'Read `error.log` and test gzip with `curl -H "Accept-Encoding: gzip" -I http://localhost/`.',
      hint: 'Run: tail -n 10 /var/log/nginx/error.log && curl -H "Accept-Encoding: gzip" -I http://localhost/',
      check: (s) => s.seen.checkedErrorLog && s.seen.testedGzip,
    },
    {
      id: 'lab-7',
      title: '7. Test Proxy Cache MISS → HIT',
      xp: 50,
      goal: 'Call `curl -I http://localhost/cached/` twice to observe `X-Cache-Status: HIT`.',
      hint: 'Run: curl -I http://localhost/cached/ && curl -I http://localhost/cached/',
      check: (s) => s.seen.cacheHit,
    },
    {
      id: 'lab-8',
      title: '8. Fix 413 Large Upload Limit',
      xp: 60,
      goal: 'Raise `client_max_body_size` to `10m`+ (in Config Editor) or run `fix-upload`, then reload and POST 5 MB.',
      hint: 'Run: curl -X POST --data 5m http://localhost/upload && fix-upload && nginx -s reload && curl -X POST --data 5m http://localhost/upload',
      check: (s) => s.seen.uploadOk,
    },
    {
      id: 'lab-9',
      title: '9. Edit Live Config & Hide Version',
      xp: 60,
      goal: 'In the Config tab, change `server_tokens on;` to `server_tokens off;`, Save, and run `nginx -t && nginx -s reload`.',
      hint: 'Open Config tab → edit `server_tokens off;` → Save & Test',
      check: (s) => s.seen.hidTokens,
    },
  ];

  const DEBUG_SCENARIOS = [
    {
      id: 'dbg-semicolon',
      title: 'Debug A: Broken Reload (Missing `;`)',
      xp: 60,
      symptom: '`nginx -t` fails with `unexpected "location"` on line 9.',
      hint: 'Run `nginx -t`, spot the bug, then run `fix-semicolon && nginx -t && nginx -s reload`.',
      setup: (s) => {
        s.activeBug = 'semicolon';
        s.errorLog.push('[emerg] unexpected "location" in /etc/nginx/sites-available/default.conf:9');
      },
      check: (s) => s.activeBug === null && s.fixedBugs.includes('semicolon') && s.seen.reloaded,
    },
    {
      id: 'dbg-502',
      title: 'Debug B: `502 Bad Gateway` on `/api/`',
      xp: 70,
      symptom: '`curl -I http://localhost/api/` returns `502 Bad Gateway`.',
      hint: 'Check `tail -n 10 /var/log/nginx/error.log`, then run `fix-upstream && curl -I http://localhost/api/`.',
      setup: (s) => {
        s.activeBug = '502';
        s.upstreamUp = false;
        s.errorLog.push('[error] connect() failed (111: Connection refused) while connecting to upstream: "http://127.0.0.1:3000/api/"');
      },
      check: (s) => s.fixedBugs.includes('502') && s.upstreamUp && s.seen.curledApiOk,
    },
    {
      id: 'dbg-403',
      title: 'Debug C: `403 Forbidden` Permissions',
      xp: 70,
      symptom: '`curl -I http://localhost/portfolio` returns `403 Forbidden`.',
      hint: 'Inspect `tail -n 10 /var/log/nginx/error.log`, then run `fix-permissions && curl -I http://localhost/portfolio`.',
      setup: (s) => {
        s.activeBug = '403';
        s.webRootReadable = false;
        s.errorLog.push('[error] "/var/www/portfolio/index.html" is forbidden (13: Permission denied)');
      },
      check: (s) => s.fixedBugs.includes('403') && s.webRootReadable && s.seen.curledPortfolioOk,
    },
  ];

  const AUTOCOMPLETE_COMMANDS = [
    'help',
    'clear',
    'ls /etc/nginx/',
    'ls /etc/nginx/sites-available/',
    'ls /etc/nginx/sites-enabled/',
    'cat /etc/nginx/nginx.conf',
    'cat /etc/nginx/sites-available/default.conf',
    'cat /etc/nginx/sites-available/portfolio.conf',
    'nginx -v',
    'nginx -V',
    'nginx -t',
    'nginx -T',
    'nginx -s reload',
    'nginx -s quit',
    'nginx -s stop',
    'nginx -s reopen',
    'systemctl status nginx',
    'ss -tlnp',
    'curl -I http://localhost/',
    'curl -I http://localhost/api/',
    'curl -I http://localhost/cached/',
    'curl -I http://localhost/portfolio',
    'curl -X POST --data 5m http://localhost/upload',
    'curl -H "Accept-Encoding: gzip" -I http://localhost/',
    'tail -n 10 /var/log/nginx/error.log',
    'tail -n 10 /var/log/nginx/access.log',
    'ln -s /etc/nginx/sites-available/portfolio.conf /etc/nginx/sites-enabled/',
    'fix-semicolon',
    'fix-upstream',
    'fix-permissions',
    'fix-upload',
  ];

  function parseLiveConfig(confText) {
    const text = String(confText || '');
    const errors = [];
    const opens = (text.match(/\{/g) || []).length;
    const closes = (text.match(/\}/g) || []).length;
    if (opens !== closes) {
      errors.push(`[emerg] unbalanced curly braces (${opens} "{" vs ${closes} "}") in default.conf`);
    }
    const lines = text.split('\n');
    lines.forEach((raw, idx) => {
      const noComment = raw.replace(/#.*$/, '');
      const segments = noComment.split(/[{}]/).map((s) => s.trim()).filter(Boolean);
      for (const seg of segments) {
        if (seg.endsWith(';')) continue;
        if (/^(listen|server_name|root|index|proxy_pass|proxy_cache|gzip|server_tokens|client_max_body_size|try_files|return)\s+/.test(seg)) {
          errors.push(`[emerg] directive missing ";" in /etc/nginx/sites-available/default.conf:${idx + 1}`);
        }
      }
    });

    const gzipMatch = text.match(/gzip\s+(on|off)\s*;/i);
    const tokensMatch = text.match(/server_tokens\s+(on|off)\s*;/i);
    const bodyMatch = text.match(/client_max_body_size\s+(\d+)([mMkKgG]?)\s*;/i);
    let maxBodyMb = 1;
    if (bodyMatch) {
      const val = Number(bodyMatch[1]);
      const unit = (bodyMatch[2] || 'b').toLowerCase();
      maxBodyMb = unit === 'g' ? val * 1024 : unit === 'm' ? val : unit === 'k' ? val / 1024 : val / (1024 * 1024);
    }

    return {
      ok: errors.length === 0,
      errors,
      gzipOn: gzipMatch ? gzipMatch[1].toLowerCase() === 'on' : true,
      serverTokensOff: tokensMatch ? tokensMatch[1].toLowerCase() === 'off' : false,
      maxBodyMb,
      hasHealthz: /location\s*=\s*\/healthz/.test(text),
    };
  }

  function createInitialState() {
    return {
      running: true,
      reloads: 0,
      workerProcesses: 4,
      enabledSites: ['default.conf'],
      availableSites: ['default.conf', 'portfolio.conf'],
      upstreamUp: true,
      webRootReadable: true,
      gzipOn: true,
      serverTokensOff: false,
      maxBodyMb: 1,
      hasHealthz: false,
      cacheEntries: {},
      activeBug: null,
      fixedBugs: [],
      defaultConf: DEFAULT_CONF,
      errorLog: [
        '[notice] start worker processes (4)',
        '[notice] nginx/1.26.2 ready on :80 and :443',
      ],
      accessLog: [
        '127.0.0.1 - "GET / HTTP/1.1" 200 1842 "-" "curl/8.5.0"',
      ],
      history: [],
      transcript: [
        { type: 'muted', text: 'Welcome to the NGINX for All Interactive Playground!' },
        { type: 'muted', text: 'Type help for commands, edit live nginx.conf in the Config tab, use Tab autocomplete, or chain with &&.' },
      ],
      seen: {
        version: false,
        tested: false,
        reloaded: false,
        reloadedAfterEnable: false,
        curledHeaders: false,
        checkedPorts: false,
        checkedErrorLog: false,
        testedGzip: false,
        curledApiOk: false,
        curledPortfolioOk: false,
        cacheHit: false,
        uploadOk: false,
        hidTokens: false,
      },
    };
  }

  function loadSandboxState() {
    try {
      const raw = localStorage.getItem(SANDBOX_STORAGE);
      if (!raw) return createInitialState();
      const base = createInitialState();
      const parsed = JSON.parse(raw);
      return { ...base, ...parsed, seen: { ...base.seen, ...(parsed.seen || {}) } };
    } catch {
      return createInitialState();
    }
  }

  function saveSandboxState(state) {
    try {
      localStorage.setItem(SANDBOX_STORAGE, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  function applyConfigToRuntime(state) {
    const parsed = parseLiveConfig(state.defaultConf);
    if (!parsed.ok) return parsed;
    state.gzipOn = parsed.gzipOn;
    state.serverTokensOff = parsed.serverTokensOff;
    state.maxBodyMb = parsed.maxBodyMb;
    state.hasHealthz = parsed.hasHealthz;
    if (state.serverTokensOff) state.seen.hidTokens = true;
    return parsed;
  }

  function executeSingleCommand(state, rawCmd) {
    const cmd = rawCmd.trim().replace(/^sudo\s+/, '');
    if (!cmd) return { ok: true, lines: [] };

    const lines = [];
    let ok = true;

    if (cmd === 'help') {
      lines.push({
        type: 'ok',
        text: [
          'Available NGINX Playground commands:',
          '  nginx -v | -V | -t | -T | -s reload | -s quit | -s stop | -s reopen',
          '  systemctl status nginx   ·   ss -tlnp',
          '  ls /etc/nginx/[sites-available|sites-enabled]',
          '  cat /etc/nginx/nginx.conf | /etc/nginx/sites-available/default.conf | portfolio.conf',
          '  ln -s /etc/nginx/sites-available/portfolio.conf /etc/nginx/sites-enabled/',
          '  curl -I http://localhost/ | /api/ | /cached/ | /portfolio | /healthz',
          '  curl -X POST --data 5m http://localhost/upload',
          '  curl -H "Accept-Encoding: gzip" -I http://localhost/',
          '  tail -n 10 /var/log/nginx/error.log | access.log',
          '  Helpers: fix-semicolon · fix-upstream · fix-permissions · fix-upload · clear',
        ].join('\n'),
      });
    } else if (cmd === 'clear') {
      state.transcript = [];
      return { ok: true, lines: [], cleared: true };
    } else if (cmd === 'nginx -v') {
      state.seen.version = true;
      lines.push({ type: 'ok', text: 'nginx version: nginx/1.26.2' });
    } else if (cmd === 'nginx -V') {
      state.seen.version = true;
      lines.push({
        type: 'ok',
        text: 'nginx version: nginx/1.26.2\nbuilt with OpenSSL 3.0.13\nconfigure arguments: --with-http_ssl_module --with-http_v2_module --with-http_v3_module --with-http_stub_status_module',
      });
    } else if (cmd === 'nginx -t') {
      const parsed = parseLiveConfig(state.defaultConf);
      if (state.activeBug === 'semicolon') {
        ok = false;
        lines.push({
          type: 'err',
          text: 'nginx: [emerg] unexpected "location" in /etc/nginx/sites-available/default.conf:9\nnginx: configuration file /etc/nginx/nginx.conf test failed',
        });
      } else if (!parsed.ok) {
        ok = false;
        lines.push({
          type: 'err',
          text: `${parsed.errors.join('\n')}\nnginx: configuration file /etc/nginx/nginx.conf test failed`,
        });
      } else {
        state.seen.tested = true;
        lines.push({
          type: 'ok',
          text: 'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful',
        });
      }
    } else if (cmd === 'nginx -T') {
      lines.push({
        type: 'ok',
        text: `# configuration file /etc/nginx/sites-available/default.conf:\n${state.defaultConf}`,
      });
    } else if (cmd === 'nginx -s reload') {
      const parsed = applyConfigToRuntime(state);
      if (state.activeBug === 'semicolon') {
        ok = false;
        lines.push({
          type: 'err',
          text: 'nginx: [emerg] unexpected "location" in /etc/nginx/sites-available/default.conf:9 — reload aborted!',
        });
      } else if (!parsed.ok) {
        ok = false;
        lines.push({
          type: 'err',
          text: `${parsed.errors.join('\n')} — reload aborted!`,
        });
      } else {
        state.running = true;
        state.reloads += 1;
        state.seen.reloaded = true;
        if (state.enabledSites.includes('portfolio.conf')) {
          state.seen.reloadedAfterEnable = true;
        }
        state.errorLog.push(`[notice] signal process started (graceful reload #${state.reloads})`);
        lines.push({
          type: 'ok',
          text: `Signal sent to master process. Graceful reload #${state.reloads} complete (0 dropped connections).`,
        });
      }
    } else if (cmd === 'nginx -s quit' || cmd === 'nginx -s stop') {
      state.running = false;
      lines.push({
        type: 'warn',
        text: cmd.endsWith('quit')
          ? 'Graceful quit: workers finishing active requests before stopping.'
          : 'Immediate stop executed.',
      });
    } else if (cmd === 'nginx -s reopen') {
      state.errorLog.push('[notice] reopening logs');
      lines.push({ type: 'ok', text: 'Log files reopened for logrotate.' });
    } else if (cmd.startsWith('systemctl status nginx')) {
      lines.push({
        type: state.running ? 'ok' : 'warn',
        text: state.running
          ? `● nginx.service - A high performance web server and a reverse proxy server\n   Active: active (running) · workers: ${state.workerProcesses} · reloads: ${state.reloads}`
          : '○ nginx.service - inactive (dead)',
      });
    } else if (cmd.startsWith('ss -tlnp')) {
      state.seen.checkedPorts = true;
      lines.push({
        type: 'ok',
        text: state.running
          ? 'LISTEN 0 511 0.0.0.0:80   0.0.0.0:* users:(("nginx",pid=101,fd=6))\nLISTEN 0 511 0.0.0.0:443  0.0.0.0:* users:(("nginx",pid=101,fd=7))'
          : '(no nginx sockets listening)',
      });
    } else if (cmd.startsWith('ls ')) {
      const target = cmd.slice(3).trim().replace(/\/+$/, '');
      if (target === '/etc/nginx') {
        lines.push({ type: 'ok', text: 'nginx.conf  mime.types  conf.d/  sites-available/  sites-enabled/  snippets/' });
      } else if (target === '/etc/nginx/sites-available') {
        lines.push({ type: 'ok', text: state.availableSites.join('  ') });
      } else if (target === '/etc/nginx/sites-enabled') {
        lines.push({ type: 'ok', text: state.enabledSites.map((s) => `${s} -> ../sites-available/${s}`).join('\n') || '(empty)' });
      } else {
        ok = false;
        lines.push({ type: 'err', text: `ls: cannot access '${target}': No such file or directory in sandbox` });
      }
    } else if (cmd.startsWith('cat ')) {
      const file = cmd.slice(4).trim();
      if (file === '/etc/nginx/nginx.conf') {
        lines.push({
          type: 'ok',
          text: `user www-data;\nworker_processes auto;\nevents {\n  worker_connections 1024;\n}\nhttp {\n  include /etc/nginx/mime.types;\n  gzip ${state.gzipOn ? 'on' : 'off'};\n  include /etc/nginx/sites-enabled/*.conf;\n}`,
        });
      } else if (file.includes('portfolio.conf')) {
        lines.push({
          type: 'ok',
          text: 'server {\n  listen 80;\n  server_name portfolio.local;\n  root /var/www/portfolio;\n  location / {\n    try_files $uri $uri/ /index.html;\n  }\n}',
        });
      } else if (file.includes('default.conf')) {
        lines.push({
          type: state.activeBug === 'semicolon' ? 'warn' : 'ok',
          text: state.defaultConf,
        });
      } else {
        ok = false;
        lines.push({ type: 'err', text: `cat: ${file}: No such file in sandbox` });
      }
    } else if (cmd.startsWith('ln -s') && cmd.includes('portfolio.conf') && cmd.includes('sites-enabled')) {
      if (!state.enabledSites.includes('portfolio.conf')) {
        state.enabledSites.push('portfolio.conf');
      }
      lines.push({ type: 'ok', text: 'Created symlink /etc/nginx/sites-enabled/portfolio.conf -> /etc/nginx/sites-available/portfolio.conf' });
    } else if (cmd.startsWith('curl ')) {
      const wantsGzip = /accept-encoding:\s*.*gzip/i.test(cmd);
      if (wantsGzip) state.seen.testedGzip = true;
      const serverHeader = state.serverTokensOff ? 'Server: nginx' : 'Server: nginx/1.26.2';

      if (!state.running) {
        ok = false;
        lines.push({ type: 'err', text: 'curl: (7) Failed to connect to localhost port 80: Connection refused' });
      } else if (cmd.includes('/upload')) {
        const sizeMatch = cmd.match(/--data\s+(\d+)([mMkK]?)/);
        const sizeMb = sizeMatch
          ? Number(sizeMatch[1]) * ((sizeMatch[2] || 'm').toLowerCase() === 'k' ? 1 / 1024 : 1)
          : 5;
        if (sizeMb > state.maxBodyMb) {
          ok = false;
          state.accessLog.push(`127.0.0.1 - "POST /upload HTTP/1.1" 413 176`);
          state.errorLog.push(`[error] client intended to send too large body: ${Math.round(sizeMb * 1024 * 1024)} bytes (limit ${state.maxBodyMb}m)`);
          lines.push({ type: 'err', text: `HTTP/1.1 413 Request Entity Too Large\n${serverHeader}\nLimit: client_max_body_size ${state.maxBodyMb}m;` });
        } else {
          state.seen.uploadOk = true;
          state.accessLog.push(`127.0.0.1 - "POST /upload HTTP/1.1" 200 42`);
          lines.push({ type: 'ok', text: `HTTP/1.1 200 OK\n${serverHeader}\nContent-Type: application/json\n{"uploaded":"${sizeMb}m","limit":"${state.maxBodyMb}m"}` });
        }
      } else if (cmd.includes('/cached/')) {
        const isHit = Boolean(state.cacheEntries['/cached/']);
        state.cacheEntries['/cached/'] = true;
        if (isHit) state.seen.cacheHit = true;
        const statusLabel = isHit ? 'HIT' : 'MISS';
        state.accessLog.push(`127.0.0.1 - "HEAD /cached/ HTTP/1.1" 200 512 cache=${statusLabel}`);
        lines.push({
          type: 'ok',
          text: `HTTP/1.1 200 OK\n${serverHeader}\nContent-Type: application/json\nX-Cache-Status: ${statusLabel}\nCache-Control: public, max-age=300`,
        });
      } else if (cmd.includes('/healthz')) {
        if (state.hasHealthz) {
          lines.push({ type: 'ok', text: `HTTP/1.1 200 OK\n${serverHeader}\nContent-Type: text/plain\nok` });
        } else {
          ok = false;
          lines.push({ type: 'warn', text: `HTTP/1.1 404 Not Found\n${serverHeader}\n(Tip: add \`location = /healthz { return 200 "ok"; }\` in the Config tab and reload!)` });
        }
      } else if (cmd.includes('/api/')) {
        if (!state.upstreamUp) {
          ok = false;
          state.accessLog.push('127.0.0.1 - "HEAD /api/ HTTP/1.1" 502 150');
          lines.push({ type: 'err', text: `HTTP/1.1 502 Bad Gateway\n${serverHeader}\nContent-Type: text/html` });
        } else {
          state.seen.curledApiOk = true;
          state.accessLog.push('127.0.0.1 - "HEAD /api/ HTTP/1.1" 200 64');
          lines.push({ type: 'ok', text: `HTTP/1.1 200 OK\n${serverHeader}\nContent-Type: application/json\nX-Upstream: 127.0.0.1:3000` });
        }
      } else if (cmd.includes('/portfolio')) {
        if (!state.webRootReadable) {
          ok = false;
          state.accessLog.push('127.0.0.1 - "HEAD /portfolio HTTP/1.1" 403 146');
          lines.push({ type: 'err', text: `HTTP/1.1 403 Forbidden\n${serverHeader}` });
        } else {
          state.seen.curledPortfolioOk = true;
          state.accessLog.push('127.0.0.1 - "HEAD /portfolio HTTP/1.1" 200 2410');
          lines.push({ type: 'ok', text: `HTTP/1.1 200 OK\n${serverHeader}\nContent-Type: text/html; charset=utf-8\nCache-Control: no-cache` });
        }
      } else {
        state.seen.curledHeaders = true;
        state.accessLog.push('127.0.0.1 - "HEAD / HTTP/1.1" 200 1842');
        const enc = wantsGzip && state.gzipOn ? '\nContent-Encoding: gzip\nVary: Accept-Encoding' : '';
        lines.push({
          type: 'ok',
          text: `HTTP/1.1 200 OK\n${serverHeader}\nContent-Type: text/html; charset=utf-8${enc}\nX-Content-Type-Options: nosniff\nX-Frame-Options: SAMEORIGIN`,
        });
      }
    } else if (cmd.includes('error.log')) {
      state.seen.checkedErrorLog = true;
      lines.push({ type: 'warn', text: state.errorLog.slice(-10).join('\n') || '(empty)' });
    } else if (cmd.includes('access.log')) {
      lines.push({ type: 'ok', text: state.accessLog.slice(-10).join('\n') || '(empty)' });
    } else if (cmd === 'fix-semicolon') {
      state.activeBug = null;
      if (!state.fixedBugs.includes('semicolon')) state.fixedBugs.push('semicolon');
      state.errorLog.push('[notice] fixed missing semicolon in default.conf');
      lines.push({ type: 'ok', text: 'Added missing ";" to `root /var/www/html;` in default.conf. Now run `nginx -t && nginx -s reload`!' });
    } else if (cmd === 'fix-upstream') {
      state.upstreamUp = true;
      state.activeBug = null;
      if (!state.fixedBugs.includes('502')) state.fixedBugs.push('502');
      state.errorLog.push('[notice] backend upstream 127.0.0.1:3000 restarted and healthy');
      lines.push({ type: 'ok', text: 'Restarted upstream app on 127.0.0.1:3000. Verify with `curl -I http://localhost/api/`!' });
    } else if (cmd === 'fix-permissions') {
      state.webRootReadable = true;
      state.activeBug = null;
      if (!state.fixedBugs.includes('403')) state.fixedBugs.push('403');
      state.errorLog.push('[notice] applied chmod 755 dirs / 644 files on /var/www/portfolio');
      lines.push({ type: 'ok', text: 'Fixed permissions (755 dirs, 644 files) on /var/www/portfolio. Verify with `curl -I http://localhost/portfolio`!' });
    } else if (cmd === 'fix-upload') {
      state.defaultConf = state.defaultConf.replace(/client_max_body_size\s+[^;]+;/i, 'client_max_body_size 20m;');
      state.maxBodyMb = 20;
      state.errorLog.push('[notice] raised client_max_body_size to 20m');
      lines.push({ type: 'ok', text: 'Updated `client_max_body_size 20m;` in default.conf. Reload and retry your POST upload!' });
    } else {
      ok = false;
      lines.push({ type: 'err', text: `Command not found in playground: "${cmd}". Type \`help\` to list supported commands.` });
    }

    return { ok, lines };
  }

  function runCommandLine(state, input) {
    const raw = String(input || '').trim();
    if (!raw) return state;

    state.transcript.push({ type: 'cmd', text: `$ ${raw}` });
    if (state.history[state.history.length - 1] !== raw) {
      state.history.push(raw);
      if (state.history.length > 50) state.history = state.history.slice(-50);
    }

    const parts = raw.split('&&').map((p) => p.trim()).filter(Boolean);
    for (const part of parts) {
      const result = executeSingleCommand(state, part);
      if (result.cleared) break;
      state.transcript.push(...result.lines);
      if (!result.ok) {
        if (parts.length > 1) {
          state.transcript.push({ type: 'muted', text: '(chain stopped because previous command failed)' });
        }
        break;
      }
    }

    if (state.transcript.length > 120) {
      state.transcript = state.transcript.slice(-120);
    }

    saveSandboxState(state);
    return state;
  }

  function awardCompletedTasks(state) {
    const U = root.N4AUtils;
    const progress = U.loadState();
    let changed = false;

    for (const lab of LABS) {
      if (!progress.completedLabs.includes(lab.id) && lab.check(state)) {
        progress.completedLabs.push(lab.id);
        progress.xp += lab.xp;
        U.recordActivity(progress);
        U.showToast(`Lab Complete! +${lab.xp} XP · ${lab.title}`);
        changed = true;
      }
    }

    for (const dbg of DEBUG_SCENARIOS) {
      if (!progress.completedDebugs.includes(dbg.id) && dbg.check(state)) {
        progress.completedDebugs.push(dbg.id);
        progress.xp += dbg.xp;
        U.recordActivity(progress);
        U.showToast(`Bug Fixed! +${dbg.xp} XP · ${dbg.title}`);
        changed = true;
      }
    }

    if (changed) U.saveState(progress);
  }

  function render(container, initialCommand) {
    const U = root.N4AUtils;
    let state = loadSandboxState();
    let sideTab = 'labs';
    let historyCursor = state.history.length;

    if (initialCommand) {
      state = runCommandLine(state, initialCommand);
      awardCompletedTasks(state);
    }

    function paint() {
      const progress = U.loadState();
      const labsDone = LABS.filter((l) => progress.completedLabs.includes(l.id)).length;

      container.innerHTML = `
        <div class="page-hero">
          <span class="eyebrow">Safe In-Browser Simulator · Editable Config</span>
          <h1>Interactive NGINX Playground</h1>
          <p>Practice real CLI commands, edit live ${U.renderInlineMd('`default.conf`')}, observe proxy cache ${U.renderInlineMd('`MISS → HIT`')}, fix ${U.renderInlineMd('`413`')} uploads, and solve real debugging bugs.</p>
        </div>

        <div class="sandbox-layout">
          <section class="terminal-card" aria-label="NGINX terminal simulator">
            <div class="terminal-bar">
              <span class="dots"><span class="d-r"></span><span class="d-y"></span><span class="d-g"></span></span>
              <span>ubuntu@nginx-lab:~ (${state.running ? 'running' : 'stopped'})</span>
              <button type="button" class="copy-btn" id="sandboxResetBtn">Reset Lab</button>
            </div>
            <div class="terminal-output" id="terminalOutput" aria-live="polite">
              ${state.transcript
                .map((l) => `<div class="term-line term-${l.type}">${U.escapeHtml(l.text)}</div>`)
                .join('')}
            </div>
            <form class="terminal-input-row" id="terminalForm">
              <span class="term-prompt">$</span>
              <input type="text" class="terminal-input" id="terminalInput" placeholder="Try: nginx -t && nginx -s reload (Tab to complete)" autocomplete="off" spellcheck="false" aria-label="Terminal command input">
              <button type="submit" class="btn btn-primary btn-sm">Run</button>
            </form>
            <div class="quick-cmds">
              ${['help', 'nginx -t && nginx -s reload', 'curl -I http://localhost/cached/', 'curl -X POST --data 5m http://localhost/upload', 'ss -tlnp', 'tail -n 10 /var/log/nginx/error.log']
                .map((c) => `<button type="button" class="quick-cmd-chip" data-quick-cmd="${U.escapeHtml(c)}">${U.escapeHtml(c)}</button>`)
                .join('')}
            </div>
          </section>

          <aside class="card" aria-label="Guided labs, config editor, and live state">
            <div class="pill-tabs-wrap">
              <div class="pill-tabs" role="tablist">
                <button type="button" class="pill-tab ${sideTab === 'labs' ? 'active' : ''}" data-side-tab="labs">Labs (${labsDone}/${LABS.length})</button>
                <button type="button" class="pill-tab ${sideTab === 'config' ? 'active' : ''}" data-side-tab="config">Config</button>
                <button type="button" class="pill-tab ${sideTab === 'debug' ? 'active' : ''}" data-side-tab="debug">Debug (3)</button>
                <button type="button" class="pill-tab ${sideTab === 'inspector' ? 'active' : ''}" data-side-tab="inspector">State</button>
              </div>
            </div>

            ${sideTab === 'labs'
              ? `<div class="grid" style="display:grid;gap:10px;max-height:460px;overflow-y:auto;padding-right:2px;">
                  ${LABS.map((lab) => {
                    const done = progress.completedLabs.includes(lab.id);
                    return `
                      <div class="finding-item" style="${done ? 'border-color: var(--brand-bright); background: var(--brand-soft);' : ''}">
                        <div class="finding-head">
                          <strong>${U.escapeHtml(lab.title)}</strong>
                          <span class="badge ${done ? 'badge-green' : 'badge-info'}">${done ? 'Done' : `+${lab.xp} XP`}</span>
                        </div>
                        <p style="font-size:0.87rem;margin:4px 0 6px;">${U.renderInlineMd(lab.goal)}</p>
                        <div style="font-size:0.8rem;color:var(--text-subtle);">Hint: ${U.renderInlineMd('`' + lab.hint + '`')}</div>
                      </div>
                    `;
                  }).join('')}
                </div>`
              : sideTab === 'config'
                ? `<div>
                    <p style="font-size:0.86rem;margin:0 0 8px;">Edit <code>/etc/nginx/sites-available/default.conf</code> live. Try toggling <code>gzip</code>, changing <code>server_tokens off;</code>, raising <code>client_max_body_size</code>, or adding <code>location = /healthz</code>.</p>
                    <textarea class="code-input" id="sandboxConfEditor" style="min-height:280px;" spellcheck="false" aria-label="Live NGINX default.conf editor">${U.escapeHtml(state.defaultConf)}</textarea>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
                      <button type="button" class="btn btn-primary btn-sm" id="saveReloadConfBtn">Save, Test & Reload</button>
                      <button type="button" class="btn btn-sm" id="resetConfBtn">Restore Default</button>
                    </div>
                  </div>`
              : sideTab === 'debug'
                ? `<div class="grid" style="display:grid;gap:10px;">
                    ${DEBUG_SCENARIOS.map((dbg) => {
                      const done = progress.completedDebugs.includes(dbg.id);
                      return `
                        <div class="finding-item" style="${done ? 'border-color: var(--brand-bright); background: var(--brand-soft);' : ''}">
                          <div class="finding-head">
                            <strong>${U.renderInlineMd(dbg.title)}</strong>
                            <span class="badge ${done ? 'badge-green' : 'badge-amber'}">${done ? 'Fixed' : `+${dbg.xp} XP`}</span>
                          </div>
                          <p style="font-size:0.87rem;margin:4px 0 8px;">${U.renderInlineMd(dbg.symptom)}</p>
                          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                            <button type="button" class="btn btn-sm" data-launch-dbg="${dbg.id}">Load Bug Scenario</button>
                            <span style="font-size:0.78rem;color:var(--text-subtle);">${U.renderInlineMd(dbg.hint)}</span>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>`
                : `<div class="grid" style="display:grid;gap:10px;font-size:0.9rem;">
                    <div class="finding-item"><strong>Process Status:</strong> <span class="badge ${state.running ? 'badge-green' : 'badge-danger'}">${state.running ? 'RUNNING' : 'STOPPED'}</span></div>
                    <div class="finding-item"><strong>Graceful Reloads:</strong> ${state.reloads}</div>
                    <div class="finding-item"><strong>gzip / server_tokens:</strong> <code>${state.gzipOn ? 'on' : 'off'}</code> / <code>${state.serverTokensOff ? 'off' : 'on'}</code></div>
                    <div class="finding-item"><strong>client_max_body_size:</strong> <code>${state.maxBodyMb}m</code></div>
                    <div class="finding-item"><strong>Enabled Sites:</strong> ${state.enabledSites.map((s) => `<code>${U.escapeHtml(s)}</code>`).join(' ')}</div>
                    <div class="finding-item"><strong>Upstream (:3000):</strong> <span class="badge ${state.upstreamUp ? 'badge-green' : 'badge-danger'}">${state.upstreamUp ? 'HEALTHY' : 'DOWN (502)'}</span></div>
                    <div class="finding-item"><strong>Web Root Perms:</strong> <span class="badge ${state.webRootReadable ? 'badge-green' : 'badge-danger'}">${state.webRootReadable ? '755 / 644' : 'LOCKED (403)'}</span></div>
                    <div class="finding-item"><strong>Cache Warm:</strong> ${Object.keys(state.cacheEntries || {}).length ? `<code>${Object.keys(state.cacheEntries).join(', ')}</code>` : '<span class="badge">Empty (MISS)</span>'}</div>
                  </div>`
            }
          </aside>
        </div>
      `;

      const out = container.querySelector('#terminalOutput');
      if (out) out.scrollTop = out.scrollHeight;

      const input = container.querySelector('#terminalInput');
      const form = container.querySelector('#terminalForm');

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const val = input.value;
        state = runCommandLine(state, val);
        historyCursor = state.history.length;
        awardCompletedTasks(state);
        paint();
        const nextInput = container.querySelector('#terminalInput');
        if (nextInput) nextInput.focus();
      });

      input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (historyCursor > 0) {
            historyCursor -= 1;
            input.value = state.history[historyCursor] || '';
          }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (historyCursor < state.history.length - 1) {
            historyCursor += 1;
            input.value = state.history[historyCursor] || '';
          } else {
            historyCursor = state.history.length;
            input.value = '';
          }
        } else if (e.key === 'Tab') {
          e.preventDefault();
          const prefix = input.value.trim();
          const match = AUTOCOMPLETE_COMMANDS.find((c) => c.startsWith(prefix) && c !== prefix);
          if (match) input.value = match;
        }
      });

      container.querySelectorAll('[data-quick-cmd]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state = runCommandLine(state, btn.getAttribute('data-quick-cmd'));
          historyCursor = state.history.length;
          awardCompletedTasks(state);
          paint();
        });
      });

      container.querySelectorAll('[data-side-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          sideTab = btn.getAttribute('data-side-tab');
          paint();
        });
      });

      const saveBtn = container.querySelector('#saveReloadConfBtn');
      if (saveBtn) {
        saveBtn.addEventListener('click', () => {
          const ed = container.querySelector('#sandboxConfEditor');
          state.defaultConf = ed.value;
          saveSandboxState(state);
          state = runCommandLine(state, 'nginx -t && nginx -s reload');
          awardCompletedTasks(state);
          paint();
        });
      }

      const resetConfBtn = container.querySelector('#resetConfBtn');
      if (resetConfBtn) {
        resetConfBtn.addEventListener('click', () => {
          state.defaultConf = DEFAULT_CONF;
          applyConfigToRuntime(state);
          saveSandboxState(state);
          U.showToast('Restored default.conf');
          paint();
        });
      }

      container.querySelectorAll('[data-launch-dbg]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const dbg = DEBUG_SCENARIOS.find((d) => d.id === btn.getAttribute('data-launch-dbg'));
          if (!dbg) return;
          dbg.setup(state);
          state.transcript.push({ type: 'warn', text: `\n[SCENARIO LOADED] ${dbg.title}\nSymptom: ${dbg.symptom}` });
          saveSandboxState(state);
          paint();
        });
      });

      container.querySelector('#sandboxResetBtn').addEventListener('click', () => {
        state = createInitialState();
        saveSandboxState(state);
        historyCursor = 0;
        U.showToast('Sandbox reset to clean state.');
        paint();
      });

      U.attachPillTabFades(container);
    }

    paint();
  }

  root.N4ASandbox = {
    LABS,
    DEBUG_SCENARIOS,
    DEFAULT_CONF,
    parseLiveConfig,
    createInitialState,
    runCommandLine,
    render,
  };
})(typeof window !== 'undefined' ? window : globalThis);
