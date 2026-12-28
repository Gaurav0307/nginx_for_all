'use strict';

module.exports = {
  id: 'intermediate',
  title: 'Intermediate Track',
  subtitle: 'Routing, Proxying & HTTPS',
  description:
    'Put NGINX in front of real backend apps. Master location-block match precedence, reverse proxying, WebSockets, load balancing, modern TLS/HTTPS, HTTP/2, security headers, and browser caching.',
  badge: 'Builder',
  color: '#0d9488',
  icon: 'layers',
  lessons: [
    {
      slug: 'location-matching-priority',
      id: 'i-01',
      track: 'intermediate',
      order: 1,
      title: 'Location Block Matching Priority (`=`, `^~`, `~`, `~*`)',
      summary: 'Stop guessing which `location` block runs—learn NGINX’s exact 4-step matching algorithm once and for all.',
      duration: '8 min',
      xp: 80,
      icon: 'git-branch',
      objectives: [
        'Predict accurately which `location` block wins for any incoming URL.',
        'Use `=` for ultra-fast exact routes and `^~` to skip expensive regex checks.',
        'Avoid regex ordering bugs inside `server {}`.',
      ],
      plainEnglish:
        'Imagine sorting envelopes into mail slots. First you check **"Exact Special Delivery"** (`= /health`). If no exact slot matches, you find the **most specific street prefix** (`/api/v2/` beats `/api/`). If that winning street says **"Don’t check regex stickers"** (`^~`), you stop immediately! Otherwise you scan the **pattern stickers** (`~` / `~*`) from top to bottom. If none match, you fall back to the winning street prefix.',
      keyTerms: ['location-block', 'regex-modifier'],
      sections: [
        {
          type: 'table',
          heading: 'NGINX’s Exact Location Precedence',
          headers: ['Rank', 'Modifier', 'Behavior', 'Stops Searching?'],
          rows: [
            ['1st', '`=`', 'Exact character-for-character match', 'Yes — immediately'],
            ['2nd', '`^~`', 'Longest prefix match wins, **skips regex**', 'Yes — skips `~` / `~*`'],
            ['3rd', '`~` / `~*`', 'Regex match (`~*` = case-insensitive), **file order**', 'Yes — first match wins'],
            ['4th', '*(none)*', 'Longest prefix match (if no regex matched)', 'Default fallback'],
          ],
        },
        {
          type: 'code',
          heading: 'Four Modifiers Working in Harmony',
          language: 'nginx',
          caption: 'A real production pattern mixing exact, `^~`, regex, and fallback locations.',
          code: 'location = /healthz {\n  return 200 "ok";\n}\n\nlocation ^~ /uploads/ {\n  root /srv/media;\n}\n\nlocation ~* \\.(?:css|js|png|svg)$ {\n  expires 1y;\n}\n\nlocation / {\n  try_files $uri $uri/ /index.html;\n}',
          breakdown: [
            { token: 'location = /healthz', desc: 'Exact match: ultra-fast, checked before every other rule.' },
            { token: 'location ^~ /uploads/', desc: 'Prevents regex blocks from running on `/uploads/avatar.png` (handy to stop scripts or enforce custom headers).' },
            { token: 'location ~* \\.(?:css|js|png|svg)$', desc: 'Case-insensitive regex matching `.PNG` or `.png` anywhere not blocked by `=` or `^~`.' },
            { token: 'location /', desc: 'Catch-all prefix match handling every remaining URL.' },
          ],
        },
      ],
      proTip:
        'Use the interactive **Location Matcher Visualizer** in `/builder?tab=visualizer` right after this lesson to test tricky URLs live and watch which rule wins!',
      dosAndDonts: {
        dos: [
          'Use `location = /` or `location = /healthz` for frequently hit exact paths.',
          'Use `^~` on `/admin/` or `/uploads/` when you want regex blocks to stay out of the way.',
          'Anchor regexes carefully with `$` for extensions (`\\.js$`) so `/js.html` doesn’t accidentally match.',
        ],
        donts: [
          'Don’t assume file order matters for plain prefix locations—**longest** prefix wins.',
          'Don’t forget that file order **does** matter for `~` and `~*` regex blocks.',
          'Don’t write overly broad regexes that accidentally intercept API routes.',
        ],
      },
      miniQuiz: {
        question: 'If you have both `location ^~ /static/` and `location ~* \\.css$`, which block handles `/static/app.css`?',
        options: [
          '`location ~* \\.css$` because regex always wins',
          '`location ^~ /static/` because `^~` skips regex evaluation',
          'Both blocks run and merge',
        ],
        answer: 1,
        explanation: 'The `^~` modifier explicitly tells NGINX: "If this is the longest prefix match, stop and do not check regex locations."',
      },
    },
    {
      slug: 'reverse-proxy-fundamentals',
      id: 'i-02',
      track: 'intermediate',
      order: 2,
      title: 'Reverse Proxying Backend Apps',
      summary: 'Connect NGINX cleanly to Node.js, Python, Go, or Docker services with `proxy_pass` and proper forwarded headers.',
      duration: '8 min',
      xp: 80,
      icon: 'arrow-right-left',
      objectives: [
        'Forward `/api/` traffic to a private backend app on `127.0.0.1:3000`.',
        'Pass `Host`, `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto` accurately.',
        'Avoid the infamous trailing-slash bug in `proxy_pass`.',
      ],
      plainEnglish:
        'A reverse proxy is like a **restaurant waiter**. Guests sit comfortably at the front table (HTTPS port `443`) and give their order to the waiter (NGINX). The waiter walks back to the kitchen (your Node/Python app on private port `3000`), fetches the dish, and brings it back. Guests never walk into the kitchen, and the waiter sticks the **table number** (`X-Real-IP`) on the ticket so the chef knows who actually ordered!',
      keyTerms: ['reverse-proxy', 'proxy-pass', 'proxy-headers'],
      sections: [
        {
          type: 'code',
          heading: 'Standard Production Reverse Proxy Block',
          language: 'nginx',
          caption: 'The clean, reusable template for proxying APIs.',
          code: 'location /api/ {\n  proxy_pass http://127.0.0.1:3000;\n  proxy_http_version 1.1;\n\n  proxy_set_header Host $host;\n  proxy_set_header X-Real-IP $remote_addr;\n  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n  proxy_set_header X-Forwarded-Proto $scheme;\n\n  proxy_connect_timeout 5s;\n  proxy_read_timeout 30s;\n}',
          breakdown: [
            { token: 'proxy_pass http://127.0.0.1:3000;', desc: 'Forwards `/api/users` untouched to your local backend on port `3000`.' },
            { token: 'proxy_http_version 1.1;', desc: 'Upgrades backend communication from legacy HTTP/1.0 to modern HTTP/1.1.' },
            { token: 'Host $host', desc: 'Preserves the domain name the visitor originally typed.' },
            { token: 'X-Real-IP $remote_addr', desc: 'Sends the visitor’s IP address instead of `127.0.0.1`.' },
            { token: 'X-Forwarded-For $proxy_add_x_forwarded_for', desc: 'Appends the client IP to any existing proxy chain header.' },
            { token: 'X-Forwarded-Proto $scheme', desc: 'Tells your backend whether the visitor used `https` or `http`.' },
            { token: 'proxy_connect_timeout 5s;', desc: 'Fails quickly if the backend is unreachable rather than hanging workers.' },
          ],
        },
        {
          type: 'table',
          heading: 'The Trailing-Slash Rule in `proxy_pass`',
          headers: ['Incoming URL', '`location` + `proxy_pass`', 'Path Sent to Backend'],
          rows: [
            ['`/api/users`', '`location /api/` → `proxy_pass http://app:3000;`', '`/api/users` (**kept**)'],
            ['`/api/users`', '`location /api/` → `proxy_pass http://app:3000/;`', '`/users` (**stripped!**)'],
            ['`/api/users`', '`location /api/` → `proxy_pass http://app:3000/v2/;`', '`/v2/users` (**replaced!**)'],
          ],
        },
      ],
      proTip:
        'Bind your backend app to `127.0.0.1:3000` (not `0.0.0.0:3000`) whenever NGINX sits on the same host so nobody can bypass NGINX’s HTTPS, auth, or rate limits directly!',
      dosAndDonts: {
        dos: [
          'Always forward `Host`, `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto`.',
          'Keep proxy headers inside a snippet (`/etc/nginx/snippets/proxy.conf`) for reuse.',
          'Set explicit `proxy_connect_timeout` and `proxy_read_timeout` values.',
        ],
        donts: [
          'Don’t miss or accidentally add a trailing slash on `proxy_pass` without testing the backend route.',
          'Don’t trust `X-Forwarded-For` blindly in your app unless you know it came from your trusted proxy.',
          'Don’t leave your backend port open to the public internet in your firewall.',
        ],
      },
      miniQuiz: {
        question: 'With `location /api/`, which `proxy_pass` line sends `/api/orders` to `/orders` on port `3000`?',
        options: [
          '`proxy_pass http://127.0.0.1:3000;`',
          '`proxy_pass http://127.0.0.1:3000/;`',
          '`proxy_pass http://127.0.0.1:3000/api;`',
        ],
        answer: 1,
        explanation: 'Adding a trailing slash `/` after the port replaces the matched `/api/` prefix with `/`, leaving `/orders`.',
      },
    },
    {
      slug: 'websockets-and-streaming',
      id: 'i-03',
      track: 'intermediate',
      order: 3,
      title: 'WebSockets & Server-Sent Events (SSE)',
      summary: 'Proxy real-time chat apps, live dashboards, and AI streaming responses cleanly without broken disconnects.',
      duration: '7 min',
      xp: 80,
      icon: 'radio',
      objectives: [
        'Use `map` in `http {}` to set `Connection` cleanly for WebSocket upgrades.',
        'Tune `proxy_read_timeout` so idle WebSocket chats don’t drop every 60 seconds.',
        'Disable `proxy_buffering` for Server-Sent Events (SSE) and token-by-token streaming.',
      ],
      plainEnglish:
        'Normal HTTP is like **mailing postcards**: ask a question, get one reply, hang up. **WebSockets** are like **picking up a phone call**—both sides keep talking in real time over the same open line. If you forget to tell NGINX about that upgrade (and raise the timeout), NGINX politely hangs up the phone after 60 seconds of quiet!',
      keyTerms: ['websocket', 'map-directive'],
      sections: [
        {
          type: 'code',
          heading: 'WebSocket Upgrade Using `map`',
          language: 'nginx',
          caption: 'The official NGINX-recommended pattern that handles both WebSockets and regular HTTP.',
          code: 'map $http_upgrade $connection_upgrade {\n  default upgrade;\n  "" close;\n}\n\nserver {\n  location /ws/ {\n    proxy_pass http://127.0.0.1:3001;\n    proxy_http_version 1.1;\n    proxy_set_header Upgrade $http_upgrade;\n    proxy_set_header Connection $connection_upgrade;\n    proxy_set_header Host $host;\n    proxy_read_timeout 3600s;\n  }\n}',
          breakdown: [
            { token: 'map $http_upgrade $connection_upgrade', desc: 'Evaluates once inside `http {}`: sets `upgrade` if the client sent an `Upgrade` header, otherwise `close`.' },
            { token: 'proxy_http_version 1.1;', desc: 'Required because WebSocket upgrades do not exist in HTTP/1.0.' },
            { token: 'Upgrade $http_upgrade;', desc: 'Passes the client’s request to switch protocol to `websocket`.' },
            { token: 'Connection $connection_upgrade;', desc: 'Tells the backend to keep the upgraded tunnel open.' },
            { token: 'proxy_read_timeout 3600s;', desc: 'Keeps quiet connections alive for 1 hour instead of cutting off after the `60s` default.' },
          ],
        },
        {
          type: 'code',
          heading: 'SSE & Streaming Responses (e.g., Live Logs / LLM Streams)',
          language: 'nginx',
          caption: 'Disables buffering so every chunk reaches the browser immediately.',
          code: 'location /stream/ {\n  proxy_pass http://127.0.0.1:3000;\n  proxy_http_version 1.1;\n  proxy_set_header Connection "";\n  proxy_buffering off;\n  proxy_cache off;\n  proxy_read_timeout 300s;\n}',
          breakdown: [
            { token: 'proxy_buffering off;', desc: 'Stops NGINX from waiting to fill a buffer—each streamed line flushes straight to the user.' },
            { token: 'proxy_cache off;', desc: 'Ensures live streaming endpoints are never accidentally cached.' },
            { token: 'Connection "";', desc: 'Clears the close header cleanly for long-lived HTTP/1.1 streaming.' },
          ],
        },
      ],
      proTip:
        'For production chat apps, still send a lightweight ping/pong heartbeat every 25–30 seconds from your app—cloud firewalls and NAT routers love dropping completely silent TCP connections.',
      dosAndDonts: {
        dos: [
          'Define `$connection_upgrade` with `map` inside `http {}`.',
          'Set `proxy_buffering off;` on SSE / real-time event streams.',
          'Raise `proxy_read_timeout` to match your expected idle session length.',
        ],
        donts: [
          'Don’t hardcode `Connection "upgrade";` on a shared location serving regular API calls too.',
          'Don’t forget `proxy_http_version 1.1;`—it is the #1 reason WebSockets fail with `400` or `502`.',
          'Don’t leave `proxy_buffering on;` on streaming endpoints if users complain responses arrive all at once.',
        ],
      },
      miniQuiz: {
        question: 'Your AI streaming endpoint delivers all text in one big chunk after 10 seconds instead of word-by-word. Which directive fixes it?',
        options: [
          '`proxy_buffering off;`',
          '`gzip on;`',
          '`sendfile off;`',
        ],
        answer: 0,
        explanation: 'By default NGINX buffers backend output before sending it. Turning `proxy_buffering off;` streams chunks instantly.',
      },
    },
    {
      slug: 'load-balancing-and-upstreams',
      id: 'i-04',
      track: 'intermediate',
      order: 4,
      title: 'Load Balancing with `upstream` Blocks',
      summary: 'Scale across multiple app servers with round-robin, `least_conn`, weights, passive health checks, and backup nodes.',
      duration: '8 min',
      xp: 80,
      icon: 'server',
      objectives: [
        'Group multiple backend instances into a named `upstream {}` block.',
        'Choose between round-robin, `least_conn`, and `ip_hash` intelligently.',
        'Configure passive failover with `max_fails`, `fail_timeout`, and `backup`.',
      ],
      plainEnglish:
        'Imagine a supermarket with **four checkout lanes**. A single cashier gets slammed during rush hour. An **`upstream`** block lets NGINX act like the store host: sending each new shopper to an open lane (`round-robin` or `least_conn`), temporarily closing a broken register (`max_fails`), and opening the emergency express lane (`backup`) only when everyone else is down.',
      keyTerms: ['load-balancer', 'upstream', 'keepalive'],
      sections: [
        {
          type: 'code',
          heading: 'Production Upstream Pool',
          language: 'nginx',
          caption: 'Defined inside `http {}`, referenced by `proxy_pass` inside `location {}`.',
          code: 'upstream api_pool {\n  least_conn;\n  server 10.0.1.10:8080 weight=2 max_fails=3 fail_timeout=15s;\n  server 10.0.1.11:8080 weight=1 max_fails=3 fail_timeout=15s;\n  server 10.0.1.12:8080 backup;\n  keepalive 32;\n}\n\nserver {\n  location /api/ {\n    proxy_pass http://api_pool;\n    proxy_http_version 1.1;\n    proxy_set_header Connection "";\n  }\n}',
          breakdown: [
            { token: 'least_conn;', desc: 'Routes each new request to the healthy server with the fewest active connections.' },
            { token: 'weight=2', desc: 'Sends twice as much traffic to a larger/faster machine compared to `weight=1`.' },
            { token: 'max_fails=3 fail_timeout=15s', desc: 'After 3 failed attempts within 15s, marks that server temporarily unhealthy for 15s.' },
            { token: 'backup;', desc: 'Stands idle until all primary servers are unavailable.' },
            { token: 'keepalive 32;', desc: 'Keeps up to 32 reusable idle TCP sockets open to the backend pool.' },
          ],
        },
        {
          type: 'table',
          heading: 'Choosing a Load-Balancing Method',
          headers: ['Strategy', 'Best For', 'Watch Out For'],
          rows: [
            ['Round-Robin (default)', 'Identical stateless APIs with uniform response times', 'Slow requests can pile up on one busy node'],
            ['`least_conn`', 'Mixed fast + slow requests (uploads, reports, DB queries)', 'Usually the best general default'],
            ['`ip_hash`', 'Legacy apps storing sessions in local server memory', 'Uneven load behind corporate NATs; prefer Redis sessions'],
          ],
        },
      ],
      proTip:
        'Remember: `keepalive 32;` inside `upstream {}` **does nothing** unless you also set `proxy_http_version 1.1;` and `proxy_set_header Connection "";` inside `location {}`!',
      dosAndDonts: {
        dos: [
          'Use `least_conn;` for APIs with varying request durations.',
          'Set `max_fails` and `fail_timeout` so dead nodes get sidelined quickly.',
          'Store user sessions in Redis/JWT instead of relying on `ip_hash`.',
        ],
        donts: [
          'Don’t name an upstream with underscores if Java/some HTTP clients echo the `Host` header—use hyphens or plain words.',
          'Don’t put `upstream {}` inside `server {}`—it belongs inside `http {}`.',
          'Don’t forget `proxy_set_header Connection "";` when enabling upstream keepalive.',
        ],
      },
      miniQuiz: {
        question: 'Which upstream parameter keeps a spare server completely idle until all primary servers go down?',
        options: ['`standby`', '`backup`', '`fallback`'],
        answer: 1,
        explanation: 'Adding `backup` excludes a node from normal rotation and activates it only when primary servers fail.',
      },
    },
    {
      slug: 'https-tls-and-http2',
      id: 'i-05',
      track: 'intermediate',
      order: 5,
      title: 'HTTPS, Modern TLS & HTTP/2',
      summary: 'Enable free Let’s Encrypt TLS, enforce HTTP→HTTPS redirects, disable legacy protocols, and turn on fast HTTP/2.',
      duration: '8 min',
      xp: 90,
      icon: 'lock',
      objectives: [
        'Configure modern `TLSv1.2` + `TLSv1.3` with safe session caching.',
        'Enable `http2 on;` cleanly without deprecated syntax warnings.',
        'Redirect every `http://` request permanently to `https://`.',
      ],
      plainEnglish:
        'Without HTTPS, every password, cookie, and message travels across public Wi-Fi like a **postcard** anyone at the coffee shop can read. **TLS** locks your traffic inside a **tamper-proof briefcase** only your server can open. And **HTTP/2** turns a single-lane dirt road into a **multi-lane highway** so CSS, JS, and images arrive all at once.',
      keyTerms: ['tls-ssl', 'http2', 'hsts', 'return-vs-rewrite'],
      sections: [
        {
          type: 'code',
          heading: 'Modern HTTPS + HTTP/2 Server Block',
          language: 'nginx',
          caption: 'Clean NGINX 1.25.1+ syntax using `http2 on;` (no deprecation warnings).',
          code: 'server {\n  listen 80;\n  listen [::]:80;\n  server_name example.com www.example.com;\n  return 301 https://$host$request_uri;\n}\n\nserver {\n  listen 443 ssl;\n  listen [::]:443 ssl;\n  http2 on;\n  server_name example.com;\n\n  ssl_certificate /etc/letsencrypt/live/example.com/fullchain.pem;\n  ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;\n  ssl_protocols TLSv1.2 TLSv1.3;\n  ssl_prefer_server_ciphers off;\n  ssl_session_cache shared:SSL:10m;\n  ssl_session_timeout 1d;\n  ssl_session_tickets off;\n}',
          breakdown: [
            { token: 'listen [::]:443 ssl;', desc: 'Enables HTTPS over IPv6 as well as IPv4.' },
            { token: 'http2 on;', desc: 'Activates HTTP/2 multiplexing (replaces the older `listen 443 ssl http2;` flag).' },
            { token: 'fullchain.pem', desc: 'Your certificate **plus** intermediate CA certificates so mobile browsers trust it.' },
            { token: 'ssl_protocols TLSv1.2 TLSv1.3;', desc: 'Disables broken legacy TLS 1.0, TLS 1.1, and SSLv3.' },
            { token: 'ssl_session_cache shared:SSL:10m;', desc: 'Reuses TLS session state across workers to speed up repeat visits.' },
            { token: 'ssl_session_tickets off;', desc: 'Improves forward secrecy when rotating keys.' },
          ],
        },
        {
          type: 'callout',
          variant: 'tip',
          title: 'Free Auto-Renewing Certificates with Certbot',
          body: 'Run `sudo certbot --nginx -d example.com -d www.example.com`. Certbot creates a systemd timer that automatically renews certificates before their 90-day expiry.',
        },
      ],
      proTip:
        'Test your renewal pipeline right after setup with `sudo certbot renew --dry-run`. Catching a broken renewal on day 1 beats discovering an expired cert at 2 AM on day 91!',
      dosAndDonts: {
        dos: [
          'Always serve `fullchain.pem` (not just `cert.pem`).',
          'Restrict protocols to `TLSv1.2 TLSv1.3` only.',
          'Always redirect port `80` to `https://$host$request_uri` with `return 301`.',
        ],
        donts: [
          'Don’t ever commit `privkey.pem` to Git or bake private keys into Docker images.',
          'Don’t enable `TLSv1` or `TLSv1.1`—modern browsers and audits reject them.',
          'Don’t turn on `HSTS` with `includeSubDomains` until you are sure every subdomain uses HTTPS.',
        ],
      },
      miniQuiz: {
        question: 'Why should `ssl_certificate` point to `fullchain.pem` instead of `cert.pem`?',
        options: [
          'It includes intermediate CA certificates required for full trust across browsers and curl',
          'It compresses HTML twice as fast',
          'It automatically creates a DNS record',
        ],
        answer: 0,
        explanation: 'Without the intermediate chain, desktop Chrome may sometimes guess it while mobile browsers, Android apps, and `curl` fail TLS verification.',
      },
    },
    {
      slug: 'security-headers-and-hardening',
      id: 'i-06',
      track: 'intermediate',
      order: 6,
      title: 'Security Headers & Hardening Basics',
      summary: 'Block clickjacking, MIME sniffing, dotfile leaks, and version disclosure with a clean snippet you can drop everywhere.',
      duration: '7 min',
      xp: 80,
      icon: 'shield',
      objectives: [
        'Add essential browser security headers (`HSTS`, `CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).',
        'Understand the famous `add_header` inheritance trap and fix it with `include`.',
        'Block hidden dotfiles like `.env` and `.git` while keeping `.well-known` open.',
      ],
      plainEnglish:
        'Security headers are like **house safety instructions** you hand to every visitor’s browser: "Don’t guess file types," "Don’t embed me inside a fake scam frame," "Don’t leak secret URL paths," and "Only load scripts from trusted shelves." They take 6 lines of config and block entire classes of real attacks.',
      keyTerms: ['csp', 'hsts', 'include'],
      sections: [
        {
          type: 'code',
          heading: 'Reusable Security Headers Snippet',
          language: 'nginx',
          caption: 'Save as `/etc/nginx/snippets/security-headers.conf` and include where needed.',
          code: 'server_tokens off;\n\nadd_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;\nadd_header X-Content-Type-Options "nosniff" always;\nadd_header X-Frame-Options "SAMEORIGIN" always;\nadd_header Referrer-Policy "strict-origin-when-cross-origin" always;\nadd_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;\nadd_header Content-Security-Policy "default-src \'self\'; frame-ancestors \'self\';" always;\n\nlocation ~ /\\.(?!well-known) {\n  deny all;\n  access_log off;\n  log_not_found off;\n}',
          breakdown: [
            { token: 'server_tokens off;', desc: 'Hides your exact NGINX version number from the `Server` header and error pages.' },
            { token: 'X-Content-Type-Options "nosniff"', desc: 'Stops browsers from executing a sneaky `.txt` or uploaded file as JavaScript.' },
            { token: 'X-Frame-Options "SAMEORIGIN"', desc: 'Prevents attacker websites from embedding your site inside an invisible clickjacking `<iframe>`.' },
            { token: 'always', desc: 'Ensures headers are also attached on `4xx` and `5xx` error responses.' },
            { token: 'location ~ /\\.(?!well-known)', desc: 'Blocks `.env`, `.git`, `.htaccess` while still letting Certbot validate `.well-known/acme-challenge/`.' },
          ],
        },
        {
          type: 'callout',
          variant: 'warning',
          title: 'The #1 `add_header` Gotcha in NGINX',
          body: 'If your `server {}` block defines 5 security headers, and one `location {}` adds **just a single** `add_header Cache-Control ...;`, NGINX **drops all 5 inherited headers** in that location! Fix: re-`include /etc/nginx/snippets/security-headers.conf;` inside that location.',
        },
      ],
      proTip:
        'Test your CSP gently with `Content-Security-Policy-Report-Only` first when rolling it out to an existing app so you see violations in DevTools without breaking live users.',
      dosAndDonts: {
        dos: [
          'Always add `always` to security `add_header` directives.',
          'Block hidden dotfiles while allowing `.well-known`.',
          'Put shared headers in a snippet so locations that add `Cache-Control` can re-include them.',
        ],
        donts: [
          'Don’t assume `server {}` `add_header` rules merge with `location {}` `add_header` rules—they replace!',
          'Don’t forget `server_tokens off;` in production.',
          'Don’t leave `.git` or `.env` accessible anywhere inside your web root.',
        ],
      },
      miniQuiz: {
        question: 'Why does adding `add_header Cache-Control "max-age=3600";` inside `location /assets/` remove your HSTS header defined in `server {}`?',
        options: [
          '`HSTS` is forbidden on static files',
          'Defining **any** `add_header` in a child block overrides all inherited `add_header` directives from the parent block',
          'NGINX only allows one header per request',
        ],
        answer: 1,
        explanation: 'Re-include your security headers snippet inside any `location {}` that defines its own `add_header`.',
      },
    },
    {
      slug: 'redirects-rewrites-and-clean-urls',
      id: 'i-07',
      track: 'intermediate',
      order: 7,
      title: 'Clean Redirects: `return` vs `rewrite`',
      summary: 'Handle domain moves, trailing slashes, and legacy URLs cleanly without infinite redirect loops.',
      duration: '6 min',
      xp: 70,
      icon: 'corner-up-right',
      objectives: [
        'Know when to choose simple `return 301` over regex `rewrite`.',
        'Spot the difference between `301`/`308` permanent and `302`/`307` temporary redirects.',
        'Use `last` vs `break` properly if you ever need `rewrite`.',
      ],
      plainEnglish:
        '`return` is a **clear highway sign** saying "Exit here → New Road". `rewrite` is an **editor** erasing and retyping parts of the street address with a marker. Use the clear sign whenever you can—it is faster, simpler, and almost impossible to break!',
      keyTerms: ['return-vs-rewrite'],
      sections: [
        {
          type: 'code',
          heading: 'Prefer `return` First, `rewrite` Only When Needed',
          language: 'nginx',
          caption: 'Examples of clean permanent and temporary redirects.',
          code: '# Fast exact redirect (no regex)\nlocation = /old-pricing {\n  return 301 /pricing;\n}\n\n# Move entire legacy path while keeping the subpath\nlocation /blog/ {\n  rewrite ^/blog/(.*)$ /articles/$1 permanent;\n}\n\n# Redirect POST requests safely while preserving HTTP method\nlocation = /legacy-submit {\n  return 308 /api/v2/submit;\n}',
          breakdown: [
            { token: 'return 301 /pricing;', desc: 'Permanent redirect for one exact page—browsers and search engines update bookmarks.' },
            { token: 'rewrite ^/blog/(.*)$ /articles/$1 permanent;', desc: 'Captures everything after `/blog/` into `$1` and redirects (`301`) to `/articles/...`.' },
            { token: 'return 308', desc: 'Permanent redirect that **preserves the HTTP method and request body** (vital for `POST` APIs).' },
          ],
        },
      ],
      proTip:
        'Test new redirects with `302` (temporary) first! Browsers aggressively cache `301` redirects on disk, so a typo in a `301` will stick in your own browser until you clear cache.',
      dosAndDonts: {
        dos: [
          'Use `return 301` instead of `rewrite` for simple HTTP→HTTPS and `www` redirects.',
          'Use `307` (temp) or `308` (perm) when redirecting `POST`/`PUT` API endpoints.',
          'Test redirects with `curl -I` before opening them in a browser.',
        ],
        donts: [
          'Don’t write nested regex `if` blocks just to strip `www.`—give `www.` its own `server {}` block.',
          'Don’t roll out a brand-new `301` straight to production without testing as `302` first.',
          'Don’t forget `curl -L` only hides redirect chains—inspect each hop with `curl -I` to catch loops.',
        ],
      },
      miniQuiz: {
        question: 'Why should you test a new redirect rule as `302` before switching it to `301`?',
        options: [
          '`302` is encrypted with HTTPS automatically',
          'Browsers permanently cache `301` redirects, making mistakes annoying to debug',
          '`301` does not work with `curl`',
        ],
        answer: 1,
        explanation: 'A mistaken `301` gets stuck in browser cache, whereas `302` can be changed instantly while you verify.',
      },
    },
    {
      slug: 'browser-caching-and-static-assets',
      id: 'i-08',
      track: 'intermediate',
      order: 8,
      title: 'Browser Caching & Immutable Assets',
      summary: 'Make repeat page loads feel instant with smart `Cache-Control` rules for HTML, versioned bundles, and images.',
      duration: '7 min',
      xp: 80,
      icon: 'hard-drive',
      objectives: [
        'Explain why HTML should use `no-cache` while hashed CSS/JS uses `immutable`.',
        'Set `expires` and `Cache-Control` properly across asset types.',
        'Avoid stale deployments where users stay stuck on old JavaScript.',
      ],
      plainEnglish:
        'Imagine a newspaper stand. **Yesterday’s printed newspaper** (`index.html`) changes every morning, so you want readers to quickly ask "Is there a new edition?" (`no-cache` — fast `304` check!). Meanwhile, a **numbered book edition** (`app.8f29a.js`) never changes after printing, so readers can keep it on their bookshelf for a whole year (`immutable`) without ever asking again!',
      keyTerms: ['cache-control'],
      sections: [
        {
          type: 'code',
          heading: 'Modern Caching Split: HTML vs Fingerprinted Assets',
          language: 'nginx',
          caption: 'Instant repeat loads AND zero stale releases after deploys.',
          code: 'location = /index.html {\n  add_header Cache-Control "no-cache";\n  include /etc/nginx/snippets/security-headers.conf;\n}\n\nlocation ~* \\.(?:css|js|woff2|svg|png|jpg|webp)$ {\n  expires 1y;\n  add_header Cache-Control "public, max-age=31536000, immutable";\n  include /etc/nginx/snippets/security-headers.conf;\n  access_log off;\n}',
          breakdown: [
            { token: 'no-cache', desc: 'Means "revalidate with the server before reusing" (NOT "don’t store"). If unchanged, NGINX replies tiny `304 Not Modified`.' },
            { token: 'expires 1y;', desc: 'Sets the `Expires` header one year into the future.' },
            { token: 'max-age=31536000, immutable', desc: 'Tells browsers not to even send a revalidation request for a full year.' },
            { token: 'access_log off;', desc: 'Cuts noise and disk I/O from dozens of icon/image hits per page load.' },
          ],
        },
      ],
      proTip:
        'Only add `immutable` to files whose URLs change when content changes (like `app.a1b2c3.js` or `styles.css?v=1.2.0`). Never put `max-age=31536000, immutable` on unversioned `app.js`!',
      dosAndDonts: {
        dos: [
          'Use `no-cache` on `index.html` and `sw.js` (service workers!).',
          'Version your CSS/JS filenames or add `?v=...` query strings before setting long `max-age`.',
          'Re-include your security headers snippet whenever adding `Cache-Control`.',
        ],
        donts: [
          'Don’t cache `index.html` for a year—users won’t see new deploys.',
          'Don’t mark unversioned assets `immutable` or updates will be invisible until cache expires.',
          'Don’t cache personalized API responses containing private user data as `public`.',
        ],
      },
      miniQuiz: {
        question: 'What does `Cache-Control: no-cache` actually tell a browser?',
        options: [
          'Never write the file to disk under any circumstance',
          'Store it, but check with the server (via ETag/`304`) before reusing it',
          'Delete the user’s cookies',
        ],
        answer: 1,
        explanation: '`no-cache` allows caching with mandatory revalidation (`no-store` is what forbids storing completely).',
      },
    },
    {
      slug: 'cors-and-preflight-requests',
      id: 'i-09',
      track: 'intermediate',
      order: 9,
      title: 'CORS & Preflight (`OPTIONS`) Requests Made Simple',
      summary: 'Fix frustrating browser CORS errors safely using an allowlist `map` and clean `204` preflight replies.',
      duration: '7 min',
      xp: 80,
      icon: 'globe',
      objectives: [
        'Explain in plain English why browsers block cross-origin API calls.',
        'Handle preflight `OPTIONS` requests cleanly with `204 No Content`.',
        'Avoid the insecure `Access-Control-Allow-Origin "*"` trap on authenticated APIs.',
      ],
      plainEnglish:
        'Suppose your frontend lives at `app.example.com` and calls an API at `api.example.com`. Before letting JavaScript send a `POST` or `Authorization` token across domains, the browser acts like a **cautious receptionist**: it sends a quick test knock (**`OPTIONS` preflight**) asking *"Do you actually trust `app.example.com`?"* Only if NGINX nods back with the matching `Access-Control-Allow-Origin` header does the real request go through!',
      keyTerms: ['map-directive', 'csp', 'proxy-headers'],
      sections: [
        {
          type: 'code',
          heading: 'Safe Allowlist CORS Configuration',
          language: 'nginx',
          caption: 'Echoes back only trusted origins and answers `OPTIONS` preflights instantaneously.',
          code: 'map $http_origin $cors_origin {\n  default "";\n  "https://app.example.com" $http_origin;\n  "https://docs.example.com" $http_origin;\n}\n\nserver {\n  location /api/ {\n    if ($request_method = OPTIONS) {\n      add_header Access-Control-Allow-Origin $cors_origin always;\n      add_header Access-Control-Allow-Methods "GET, POST, PUT, DELETE, OPTIONS" always;\n      add_header Access-Control-Allow-Headers "Authorization, Content-Type" always;\n      add_header Access-Control-Max-Age 86400 always;\n      return 204;\n    }\n\n    add_header Access-Control-Allow-Origin $cors_origin always;\n    add_header Vary "Origin" always;\n    proxy_pass http://127.0.0.1:3000;\n  }\n}',
          breakdown: [
            { token: 'map $http_origin $cors_origin', desc: 'Restricts CORS strictly to listed domains—unknown websites receive `""` (header omitted).' },
            { token: 'if ($request_method = OPTIONS)', desc: 'Safe `if` returning `204` immediately without waking up your backend app.' },
            { token: 'Access-Control-Max-Age 86400', desc: 'Caches the preflight approval in browsers for 24 hours, cutting extra round trips.' },
            { token: 'Vary "Origin" always;', desc: 'Tells caches not to serve one domain’s CORS permission to another domain.' },
          ],
        },
      ],
      proTip:
        'Handle CORS in **one place only**—either NGINX *or* your backend app. If both add `Access-Control-Allow-Origin`, browsers see duplicate comma-separated headers and block the request!',
      dosAndDonts: {
        dos: [
          'Allowlist specific trusted origins with `map` instead of `*`.',
          'Return `204 No Content` for `OPTIONS` preflight checks with `Access-Control-Max-Age`.',
          'Always include `Vary: Origin` whenever echoing dynamic origins.',
        ],
        donts: [
          'Don’t combine `Access-Control-Allow-Origin: *` with `Allow-Credentials: true`—browsers forbid it.',
          'Don’t emit CORS headers in **both** NGINX and Express/FastAPI at the same time.',
          'Don’t forget `Authorization` inside `Access-Control-Allow-Headers` for bearer-token APIs.',
        ],
      },
      miniQuiz: {
        question: 'What happens if **both** NGINX and your Node.js backend add `Access-Control-Allow-Origin` on the same response?',
        options: [
          'It works twice as fast',
          'Browsers reject the response because duplicate `Access-Control-Allow-Origin` values are invalid',
          'NGINX automatically deletes Node’s header',
        ],
        answer: 1,
        explanation: 'Multiple `Access-Control-Allow-Origin` values cause CORS errors in browsers—pick one layer to own CORS.',
      },
    },
    {
      slug: 'file-uploads-and-proxy-buffering',
      id: 'i-10',
      track: 'intermediate',
      order: 10,
      title: 'Large File Uploads & Proxy Buffering',
      summary: 'Stop `413` upload errors cleanly, stream giant uploads straight to your backend, and protect disk/memory.',
      duration: '7 min',
      xp: 80,
      icon: 'upload',
      objectives: [
        'Scope higher `client_max_body_size` strictly to upload routes.',
        'Decide when to turn `proxy_request_buffering off;` for large files.',
        'Tune `client_body_timeout` and `proxy_send_timeout` for slow mobile uplinks.',
      ],
      plainEnglish:
        'Imagine a mailroom clerk accepting packages for your office. By default, NGINX refuses boxes bigger than **1 MB** (`413 Payload Too Large`) and saves the entire box on its own desk (`proxy_request_buffering on;`) before handing it to your app. Raising the limit *only* on `/upload/` keeps attackers from filling your desk elsewhere!',
      keyTerms: ['client-max-body-size', 'reverse-proxy', 'status-504'],
      sections: [
        {
          type: 'code',
          heading: 'Scoped Large-Upload Route',
          language: 'nginx',
          caption: 'Keeps the rest of the API locked down at `2m` while allowing 100 MB media uploads.',
          code: 'client_max_body_size 2m;\n\nlocation = /api/upload {\n  client_max_body_size 100m;\n  client_body_timeout 120s;\n\n  proxy_request_buffering off;\n  proxy_pass http://127.0.0.1:3000;\n  proxy_http_version 1.1;\n  proxy_send_timeout 120s;\n  proxy_read_timeout 120s;\n}',
          breakdown: [
            { token: 'client_max_body_size 2m;', desc: 'Global protective cap for normal JSON API requests.' },
            { token: 'client_max_body_size 100m;', desc: 'Overrides the cap solely on `/api/upload`.' },
            { token: 'proxy_request_buffering off;', desc: 'Streams upload bytes directly to the backend instead of writing a huge temp file to NGINX’s disk first.' },
            { token: 'client_body_timeout 120s;', desc: 'Gives slower mobile connections enough time between upload chunks.' },
          ],
        },
      ],
      proTip:
        'For multi-gigabyte video uploads in production, generate **presigned S3/R2 upload URLs** from your API so browsers upload straight to object storage instead of tying up your NGINX server.',
      dosAndDonts: {
        dos: [
          'Keep global `client_max_body_size` tight (`1m`–`5m`) and raise it per route.',
          'Disable `proxy_request_buffering` for very large streams if your backend handles chunking well.',
          'Monitor `/tmp` or `client_body_temp_path` disk usage when buffering uploads.',
        ],
        donts: [
          'Don’t set `client_max_body_size 0;` (unlimited) on a public API—one bad upload can exhaust disk.',
          'Don’t leave `proxy_read_timeout` at `60s` on heavy video transcoding endpoints.',
          'Don’t forget that your backend (Express, Multer, Flask, Go) also has its own body-size limit!',
        ],
      },
      miniQuiz: {
        question: 'What does `proxy_request_buffering off;` do during a 200 MB file upload?',
        options: [
          'Compresses the video with gzip first',
          'Forwards upload bytes straight to the backend as they arrive without buffering the entire file in NGINX first',
          'Rejects files larger than 1 MB',
        ],
        answer: 1,
        explanation: 'Streaming straight to upstream avoids filling NGINX’s temporary disk space and starts backend processing immediately.',
      },
    },
    {
      slug: 'subdomains-vs-subpaths',
      id: 'i-11',
      track: 'intermediate',
      order: 11,
      title: 'Subdomains vs Subpaths for Frontend + API',
      summary: 'Design cleaner architectures by choosing thoughtfully between `api.example.com` and `example.com/api/`.',
      duration: '6 min',
      xp: 70,
      icon: 'layers',
      objectives: [
        'Compare subdomains (`api.example.com`) and subpaths (`example.com/api/`) across CORS, cookies, and scaling.',
        'Configure both patterns cleanly inside NGINX.',
        'Avoid broken frontend links when serving apps under a subpath.',
      ],
      plainEnglish:
        'Hosting your frontend and API together is like organizing a shop. **Subpaths** (`shop.com/` and `shop.com/api/`) put both counters under **one roof**—so cookies work seamlessly with zero CORS prompts! **Subdomains** (`shop.com` and `api.shop.com`) give each team its **own separate building**—super easy to scale independently, just needing a quick CORS pass.',
      keyTerms: ['server-block', 'reverse-proxy', 'proxy-pass'],
      sections: [
        {
          type: 'table',
          heading: 'Tradeoffs at a Glance',
          headers: ['Factor', 'Subpath (`example.com/api/`)', 'Subdomain (`api.example.com`)'],
          rows: [
            ['CORS Setup', 'None needed (same origin!)', 'Required (`map` allowlist)'],
            ['Cookies / Auth', 'Works automatically with `SameSite=Lax`', 'Needs `Domain=.example.com` or bearer tokens'],
            ['Independent Scaling / DNS', 'Shares same IP/edge entry', 'Easy to point to separate servers or CDNs'],
            ['TLS Certificate', 'One cert covers everything', 'Needs SAN cert or wildcard `*.example.com`'],
          ],
        },
        {
          type: 'code',
          heading: 'Same-Origin SPA + API (Zero CORS Needed!)',
          language: 'nginx',
          caption: 'The simplest setup for most solo builders and full-stack apps.',
          code: 'server {\n  listen 443 ssl;\n  http2 on;\n  server_name example.com;\n\n  root /var/www/app;\n\n  location /api/ {\n    proxy_pass http://127.0.0.1:3000;\n    proxy_http_version 1.1;\n    proxy_set_header Host $host;\n    proxy_set_header X-Forwarded-Proto $scheme;\n  }\n\n  location / {\n    try_files $uri $uri/ /index.html;\n  }\n}',
          breakdown: [
            { token: 'location /api/', desc: 'Takes priority over `location /` because `/api/` is a longer prefix match.' },
            { token: 'location /', desc: 'Serves your built frontend SPA for every non-API route.' },
          ],
        },
      ],
      proTip:
        'Start small teams with same-origin **`/api/`** — zero CORS headaches, simpler cookies, and one single certificate. Move to `api.example.com` only when separate teams or CDNs actually benefit.',
      dosAndDonts: {
        dos: [
          'Use same-origin `/api/` when your frontend and backend ship together.',
          'Configure `base` URL properly in Vite/React if serving a frontend under a subpath like `/admin/`.',
          'Document which layer handles cookies and CORS.',
        ],
        donts: [
          'Don’t assume a SPA built for `/` works cleanly under `/dashboard/` without updating asset paths.',
          'Don’t mix `http://` cookies with `https://` subdomains.',
          'Don’t forget wildcard or SAN entries when issuing TLS certs for subdomains.',
        ],
      },
      miniQuiz: {
        question: 'Which architecture avoids browser CORS preflight checks completely for a frontend + API?',
        options: [
          'Same-origin subpath (`example.com/` and `example.com/api/`)',
          'Two completely separate domains (`app.net` and `api.org`)',
          'Different ports (`example.com:80` and `example.com:8080`)',
        ],
        answer: 0,
        explanation: 'Same scheme, host, and port means same origin—zero CORS preflight requests required.',
      },
    },
    {
      slug: 'basic-auth-and-ip-allowlisting',
      id: 'i-12',
      track: 'intermediate',
      order: 12,
      title: 'Staging Protection: Basic Auth & IP Allowlists',
      summary: 'Lock down staging environments, dashboards, and `/admin/` routes quickly with `htpasswd` and `allow`/`deny`.',
      duration: '6 min',
      xp: 70,
      icon: 'key',
      objectives: [
        'Generate hashed password files with `htpasswd` stored safely outside the web root.',
        'Order `allow` and `deny` rules correctly so you never lock yourself out.',
        'Combine IP + password checks cleanly with `satisfy all;` vs `satisfy any;`.',
      ],
      plainEnglish:
        'Before a new website goes public, you want a **velvet rope** at the door so Google doesn’t index your staging site and strangers can’t poke around. NGINX gives you two dead-simple locks: a **guest list of IP addresses** (`allow`/`deny`) and a **door password** (`auth_basic`). Combine them with `satisfy all;` for double security!',
      keyTerms: ['location-block', 'tls-ssl'],
      sections: [
        {
          type: 'code',
          heading: 'Generate `.htpasswd` & Protect Staging',
          language: 'bash',
          caption: 'Never use Basic Auth without HTTPS—passwords are only base64-encoded in headers!',
          code: 'sudo htpasswd -c /etc/nginx/.htpasswd staging-user\nsudo chmod 640 /etc/nginx/.htpasswd\nsudo chown root:www-data /etc/nginx/.htpasswd',
          breakdown: [
            { token: 'htpasswd -c', desc: 'Creates a new password file (`-c` overwrites existing! Drop `-c` when adding a second user).' },
            { token: 'chmod 640', desc: 'Lets only `root` edit the file and NGINX’s `www-data` group read it.' },
          ],
        },
        {
          type: 'code',
          heading: 'Combining IP Allowlist + Password',
          language: 'nginx',
          caption: 'Evaluated top-to-bottom: first matching `allow` or `deny` rule wins.',
          code: 'location /admin/ {\n  satisfy all;\n  allow 10.0.0.0/8;\n  allow 203.0.113.5;\n  deny all;\n\n  auth_basic "Private Admin Area";\n  auth_basic_user_file /etc/nginx/.htpasswd;\n\n  proxy_pass http://127.0.0.1:4000;\n}',
          breakdown: [
            { token: 'satisfy all;', desc: 'Requires **both** an allowed IP **and** a valid password (switch to `satisfy any;` for *either/or*).' },
            { token: 'allow ...; deny all;', desc: 'Always put `allow` rules **above** `deny all;` because NGINX stops at the first match.' },
            { token: 'auth_basic_user_file', desc: 'Points to the hashed file stored outside `/var/www/`.' },
          ],
        },
      ],
      proTip:
        'Add `add_header X-Robots-Tag "noindex, nofollow" always;` on staging environments too, just in case Basic Auth is ever temporarily lifted during webhook testing.',
      dosAndDonts: {
        dos: [
          'Always enforce HTTPS on any endpoint protected by Basic Auth.',
          'Keep `.htpasswd` outside `/var/www/` with `chmod 640`.',
          'Put `allow` rules above `deny all;`.',
        ],
        donts: [
          'Don’t pass `-c` to `htpasswd` when adding a second user—it wipes the existing users!',
          'Don’t use Basic Auth over plain HTTP where anyone on Wi-Fi can decode the header.',
          'Don’t leave staging unauthenticated on the public internet.',
        ],
      },
      miniQuiz: {
        question: 'In `allow 10.0.0.0/8; deny all;`, what happens if you accidentally put `deny all;` on the **first** line?',
        options: [
          'It still allows `10.0.0.0/8`',
          'NGINX stops at the first match (`deny all;`) and blocks everyone, including `10.0.0.0/8`',
          '`nginx -t` refuses to start',
        ],
        answer: 1,
        explanation: 'NGINX evaluates `allow`/`deny` strictly in order until the first match wins.',
      },
    },
  ],
  commonMistakes: [
    {
      title: 'Trailing-slash mismatch on `proxy_pass`',
      cause: '`proxy_pass http://app:3000/;` strips the matched location prefix, turning `/api/users` into `/users`.',
      fix: 'Omit the trailing slash if your backend expects `/api/users`; add it only when you want `/api/` stripped.',
    },
    {
      title: '`add_header` disappearing inside `location {}`',
      cause: 'Child blocks only inherit `add_header` when they declare **zero** `add_header` directives themselves.',
      fix: 'Store shared headers in a snippet and `include` it inside every `location {}` that adds its own header.',
    },
    {
      title: 'WebSockets disconnecting or failing with `400`',
      cause: 'Forgetting `proxy_http_version 1.1;`, `Upgrade`/`Connection` headers, or leaving `proxy_read_timeout` at `60s`.',
      fix: 'Use the `map $http_upgrade $connection_upgrade` pattern and increase `proxy_read_timeout`.',
    },
    {
      title: 'Using deprecated `listen 443 ssl http2;`',
      cause: 'NGINX 1.25.1+ warns that the `http2` parameter on `listen` is deprecated.',
      fix: 'Use `listen 443 ssl;` with a separate `http2 on;` directive.',
    },
  ],
  interviewQA: [
    {
      q: 'In what exact order does NGINX evaluate `location` blocks?',
      a: '1) Exact match `=` (stops immediately). 2) Longest prefix match; if it has `^~`, stop and skip regex. 3) Regex matches (`~` case-sensitive, `~*` case-insensitive) in **file order** (first match wins). 4) Fall back to the longest plain prefix match.',
    },
    {
      q: 'Why do we pass `X-Forwarded-For` and `X-Forwarded-Proto` when reverse proxying?',
      a: 'Because the backend only sees NGINX’s local socket (`127.0.0.1` over HTTP). Those headers tell the app the real visitor IP and original `https` scheme for accurate logs, rate limits, secure cookies, and redirect URLs.',
    },
    {
      q: 'Explain the `add_header` inheritance rule in NGINX.',
      a: 'If a child block (`server {}` or `location {}`) defines **even one** `add_header`, it inherits **none** from its parent block. Putting headers in a snippet and re-including it prevents silent header drops.',
    },
    {
      q: 'When should you pick `least_conn` over default round-robin in an `upstream`?',
      a: 'When requests have uneven latency (e.g., slow exports mixed with fast health reads). `least_conn` naturally steers new work away from busy nodes.',
    },
  ],
};
