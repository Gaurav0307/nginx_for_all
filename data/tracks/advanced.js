'use strict';

module.exports = {
  id: 'advanced',
  title: 'Advanced Track',
  subtitle: 'Caching, Security & Scale',
  description:
    'Operate NGINX like a senior SRE. Master proxy micro-caching, stale-on-error resilience, leaky-bucket rate limiting, kernel tuning, `map`-driven routing, structured JSON logs, and containerized deployments.',
  badge: 'Architect',
  color: '#7c3aed',
  icon: 'cpu',
  lessons: [
    {
      slug: 'proxy-caching-and-stale-fallback',
      id: 'a-01',
      track: 'advanced',
      order: 1,
      title: 'Proxy Caching & Stale-While-Error Resilience',
      summary: 'Offload 90% of repetitive API reads directly inside NGINX and keep serving content even when a backend blips.',
      duration: '8 min',
      xp: 100,
      icon: 'database',
      objectives: [
        'Configure `proxy_cache_path` in `http {}` with keys zone and max disk size.',
        'Expose `X-Cache-Status` (`MISS`, `HIT`, `STALE`, `BYPASS`) to verify caching live.',
        'Protect backends from traffic stampedes with `proxy_cache_lock` and `proxy_cache_use_stale`.',
      ],
      plainEnglish:
        'Imagine a busy coffee shop during the morning rush. If 500 people order the exact same iced latte, brewing each one from scratch causes a huge line. **Proxy caching** keeps a small insulated carafe ready (`HIT`) right at the counter! And **`proxy_cache_use_stale`** means if the espresso machine briefly resets, you still serve a fresh-enough cup instead of slamming the door (`502`).',
      keyTerms: ['proxy-cache'],
      sections: [
        {
          type: 'code',
          heading: 'Production Micro-Caching Setup',
          language: 'nginx',
          caption: 'Declare storage in `http {}`, apply per-route inside `location {}`.',
          code: 'proxy_cache_path /var/cache/nginx/api levels=1:2 keys_zone=api_cache:20m\n                 max_size=1g inactive=60m use_temp_path=off;\n\nserver {\n  location /api/public/ {\n    proxy_pass http://api_pool;\n    proxy_cache api_cache;\n    proxy_cache_valid 200 5m;\n    proxy_cache_valid 404 30s;\n    proxy_cache_lock on;\n    proxy_cache_use_stale error timeout updating http_500 http_502 http_503;\n    add_header X-Cache-Status $upstream_cache_status always;\n  }\n}',
          breakdown: [
            { token: 'levels=1:2', desc: 'Splits cache files into nested subfolders so no single folder holds millions of files.' },
            { token: 'keys_zone=api_cache:20m', desc: '20 MB in RAM storing cache keys (~160,000 keys) for instant lookups.' },
            { token: 'max_size=1g inactive=60m', desc: 'Caps disk usage at 1 GB and evicts unrequested entries after 60 minutes.' },
            { token: 'use_temp_path=off', desc: 'Writes temp files straight to the cache filesystem (avoids extra cross-disk copies).' },
            { token: 'proxy_cache_lock on;', desc: 'Stops a "thundering herd": if 100 users hit an expired key together, only 1 fetches from backend.' },
            { token: 'proxy_cache_use_stale ...', desc: 'Serves the last good cached copy if the backend times out, restarts, or throws `5xx`.' },
            { token: '$upstream_cache_status', desc: 'Outputs `MISS` (first call), `HIT` (served from cache), `EXPIRED`, `STALE`, or `BYPASS`.' },
          ],
        },
      ],
      proTip:
        'Even a tiny **1-second micro-cache** (`proxy_cache_valid 200 1s;`) can turn a viral traffic spike of 5,000 requests/second into just **1 request/second** hitting your database!',
      dosAndDonts: {
        dos: [
          'Enable `proxy_cache_lock on;` on high-traffic public endpoints.',
          'Always verify with `X-Cache-Status` using two consecutive `curl -I` calls.',
          'Bypass cache (`proxy_cache_bypass`) whenever `Authorization` or session cookies exist on personalized routes.',
        ],
        donts: [
          'Don’t cache authenticated `/api/me` or private checkout responses in a shared proxy cache!',
          'Don’t forget `use_temp_path=off` when cache lives on its own SSD or tmpfs.',
          'Don’t leave cache size uncapped on a small VPS disk.',
        ],
      },
      miniQuiz: {
        question: 'Which directive prevents 200 simultaneous requests from hammering your backend when a popular cache entry expires?',
        options: [
          '`proxy_cache_lock on;`',
          '`gzip_proxied any;`',
          '`sendfile off;`',
        ],
        answer: 0,
        explanation: '`proxy_cache_lock on;` lets only one request refresh the expired key while the other 199 wait briefly for the fresh copy.',
      },
    },
    {
      slug: 'rate-limiting-and-ddos-protection',
      id: 'a-02',
      track: 'advanced',
      order: 2,
      title: 'Rate Limiting & Connection Controls',
      summary: 'Stop brute-force logins, noisy scrapers, and traffic spikes using the leaky-bucket algorithm with `limit_req` and `limit_conn`.',
      duration: '8 min',
      xp: 100,
      icon: 'shield-alert',
      objectives: [
        'Explain the **leaky bucket** model (`rate`, `burst`, `nodelay`) visually and clearly.',
        'Size `limit_req_zone` smartly using `$binary_remote_addr`.',
        'Return proper HTTP `429 Too Many Requests` instead of NGINX’s default `503`.',
      ],
      plainEnglish:
        'Picture a **funnel with a narrow spout**. Water (requests) can splash in fast from a pitcher (`burst`), drips out the bottom at a steady safe pace (`rate=10r/s`), and only overflows (`429 Too Many Requests`) if someone tries to dump a whole bucket at once. Normal users loading 8 assets at once cruise right through, while brute-force bots hit the wall.',
      keyTerms: ['rate-limiting', 'leaky-bucket'],
      sections: [
        {
          type: 'code',
          heading: 'API + Login Rate Limiting',
          language: 'nginx',
          caption: 'Separate strict limits for login forms and gentler limits for general API traffic.',
          code: 'limit_req_zone $binary_remote_addr zone=api_rl:10m rate=10r/s;\nlimit_req_zone $binary_remote_addr zone=login_rl:10m rate=5r/m;\nlimit_conn_zone $binary_remote_addr zone=conn_rl:10m;\nlimit_req_status 429;\n\nserver {\n  limit_conn conn_rl 25;\n\n  location = /api/login {\n    limit_req zone=login_rl burst=5 nodelay;\n    proxy_pass http://api_pool;\n  }\n\n  location /api/ {\n    limit_req zone=api_rl burst=20 nodelay;\n    proxy_pass http://api_pool;\n  }\n}',
          breakdown: [
            { token: '$binary_remote_addr', desc: 'Stores IPv4 in 4 bytes (vs up to 15 bytes as text) so 10 MB tracks ~160,000 IPs.' },
            { token: 'rate=5r/m', desc: 'Sustained allowance of 5 login attempts per minute (one every 12 seconds).' },
            { token: 'limit_req_status 429;', desc: 'Sends standard `429 Too Many Requests` instead of confusing `503 Service Unavailable`.' },
            { token: 'burst=20 nodelay;', desc: 'Permits a sudden burst of 20 requests instantly without artificial lag, then throttles excess.' },
            { token: 'limit_conn conn_rl 25;', desc: 'Caps simultaneous open connections per client IP at 25.' },
          ],
        },
        {
          type: 'callout',
          variant: 'info',
          title: 'Behind Cloudflare or Another Load Balancer?',
          body: 'Use `set_real_ip_from` + `real_ip_header CF-Connecting-IP;` (or `X-Forwarded-For`)—otherwise `$binary_remote_addr` sees Cloudflare’s IP and accidentally rate-limits **all** your users together!',
        },
      ],
      proTip:
        'Use `limit_req_dry_run on;` first in production! NGINX logs every request that *would* have been blocked without actually rejecting real users while you tune your numbers.',
      dosAndDonts: {
        dos: [
          'Always use `$binary_remote_addr` and `limit_req_status 429;`.',
          'Apply stricter limits on auth routes (`/login`, `/signup`, `/reset-password`).',
          'Test thresholds safely with `limit_req_dry_run on;` first.',
        ],
        donts: [
          'Don’t rate-limit without `burst` on browser-facing apps (one page load fires 10+ requests at once!).',
          'Don’t forget `real_ip` config when sitting behind a CDN or cloud load balancer.',
          'Don’t rely on `limit_req` alone against giant volumetric L3/L4 DDoS—pair with a CDN/firewall.',
        ],
      },
      miniQuiz: {
        question: 'Why should you set `limit_req_status 429;` when protecting REST APIs?',
        options: [
          'NGINX defaults to `503 Service Unavailable`, which looks like a server outage instead of throttling',
          '`429` disables rate limiting for admins',
          'HTTP/2 requires `429` for TLS',
        ],
        answer: 0,
        explanation: 'Returning `429 Too Many Requests` signals clients and monitoring tools cleanly that the client was rate-limited, not that your backend died.',
      },
    },
    {
      slug: 'worker-and-kernel-performance-tuning',
      id: 'a-03',
      track: 'advanced',
      order: 3,
      title: 'Worker, Keepalive & Kernel Tuning',
      summary: 'Tune `worker_rlimit_nofile`, `worker_connections`, upstream keepalives, and `open_file_cache` using real math.',
      duration: '8 min',
      xp: 100,
      icon: 'gauge',
      objectives: [
        'Calculate real max concurrent clients (`worker_processes × worker_connections ÷ 2` for proxies).',
        'Avoid `"too many open files"` crashes under load with `worker_rlimit_nofile`.',
        'Keep upstream TCP pools warm and reduce syscalls with `open_file_cache`.',
      ],
      plainEnglish:
        'Each open socket—both the **front door** (visitor ↔ NGINX) and the **kitchen door** (NGINX ↔ backend)—consumes one file descriptor ticket inside Linux. If you tell NGINX it can seat 4,096 guests (`worker_connections`) while Linux only gave it 1,024 tickets (`ulimit`), the restaurant hits a hard ceiling long before the CPU breaks a sweat!',
      keyTerms: ['worker-process', 'worker-connections', 'keepalive', 'sendfile'],
      sections: [
        {
          type: 'code',
          heading: 'High-Concurrency Core Tuning',
          language: 'nginx',
          caption: 'Clean baseline settings for high-traffic production nodes.',
          code: 'worker_processes auto;\nworker_rlimit_nofile 65535;\n\nevents {\n  worker_connections 4096;\n  multi_accept on;\n  use epoll;\n}\n\nhttp {\n  sendfile on;\n  tcp_nopush on;\n  tcp_nodelay on;\n  keepalive_timeout 65;\n  keepalive_requests 1000;\n\n  open_file_cache max=10000 inactive=30s;\n  open_file_cache_valid 60s;\n  open_file_cache_min_uses 2;\n}',
          breakdown: [
            { token: 'worker_rlimit_nofile 65535;', desc: 'Raises the OS open-file limit for workers so sockets never hit the default `1024` wall.' },
            { token: 'worker_connections 4096;', desc: 'Max simultaneous connections per worker (always keep well below `worker_rlimit_nofile`).' },
            { token: 'tcp_nopush on; tcp_nodelay on;', desc: 'Packs large static chunks cleanly while still flushing tiny interactive packets immediately.' },
            { token: 'keepalive_requests 1000;', desc: 'Allows up to 1,000 requests on one warm browser connection before recycling.' },
            { token: 'open_file_cache ...', desc: 'Caches file descriptors and `stat()` metadata in RAM for hot static assets.' },
          ],
        },
        {
          type: 'callout',
          variant: 'tip',
          title: 'The Reverse-Proxy Math',
          body: '4 workers × 4,096 `worker_connections` = 16,384 total sockets. For a reverse proxy, each visitor uses **2 sockets** (inbound + backend), giving ~8,192 simultaneous active proxied users.',
        },
      ],
      proTip:
        'Benchmark **before and after** every single tuning change with `wrk` or `k6`. Changing ten kernel parameters blindly makes it impossible to tell what actually helped.',
      dosAndDonts: {
        dos: [
          'Keep `worker_rlimit_nofile` comfortably higher than `worker_connections`.',
          'Measure latency p95/p99 before and after tuning.',
          'Enable upstream `keepalive` pools together with HTTP/1.1 and cleared `Connection` header.',
        ],
        donts: [
          'Don’t set `worker_processes` higher than your CPU cores unless doing heavy blocking disk I/O.',
          'Don’t copy random giant `sysctl` snippets off forums without understanding each line.',
          'Don’t forget that reverse proxies consume two sockets per client request.',
        ],
      },
      miniQuiz: {
        question: 'If a reverse proxy has 2 workers and `worker_connections 2048;`, roughly how many simultaneous proxied clients can it handle?',
        options: ['~2,048 (each client uses 2 sockets: inbound + upstream)', '4,096', '16,384'],
        answer: 0,
        explanation: 'Total sockets = `2 × 2048 = 4096`. Because proxying uses one client socket plus one backend socket per user, max concurrent clients is ~2,048.',
      },
    },
    {
      slug: 'map-and-if-is-evil',
      id: 'a-04',
      track: 'advanced',
      order: 4,
      title: 'Clean Logic with `map` (Avoiding "If Is Evil")',
      summary: 'Replace brittle `if` blocks with fast, declarative `map` lookup tables for CORS, redirects, A/B routing, and headers.',
      duration: '7 min',
      xp: 90,
      icon: 'table-2',
      objectives: [
        'Explain why `if` inside `location {}` causes subtle directive bugs in NGINX.',
        'Build dynamic CORS allowlists and redirect tables cleanly using `map`.',
        'Know the two safe uses of `if` (`return` and `rewrite ... last`).',
      ],
      plainEnglish:
        'NGINX is a **declarative routing table**, not a general-purpose programming language like Python. Using `if` inside `location {}` forces a weird rewrite detour that can accidentally skip headers or proxy rules. **`map`** works like a clean **spreadsheet lookup (`VLOOKUP`)** at the top level—evaluated only when needed, blazing fast, and completely bug-free!',
      keyTerms: ['map-directive'],
      sections: [
        {
          type: 'code',
          heading: 'Safe Dynamic CORS Allowlist with `map`',
          language: 'nginx',
          caption: 'Allow only trusted origins without using a single `if` inside `location`.',
          code: 'map $http_origin $cors_origin {\n  default "";\n  "https://app.example.com" $http_origin;\n  "https://admin.example.com" $http_origin;\n  "~^https://preview-[a-z0-9-]+\\.example\\.com$" $http_origin;\n}\n\nserver {\n  location /api/ {\n    add_header Access-Control-Allow-Origin $cors_origin always;\n    add_header Vary "Origin" always;\n    proxy_pass http://api_pool;\n  }\n}',
          breakdown: [
            { token: 'default "";', desc: 'Unknown origins get an empty string—and NGINX **omits** `add_header` automatically when its value is empty!' },
            { token: '"https://app.example.com" $http_origin;', desc: 'Exact string match echoes back only the trusted origin.' },
            { token: '"~^https://preview-..."', desc: 'Regex match prefixed with `~` handles dynamic staging preview subdomains cleanly.' },
            { token: 'add_header Vary "Origin" always;', desc: 'Prevents caches/CDNs from serving one origin’s CORS header to another origin.' },
          ],
        },
        {
          type: 'callout',
          variant: 'warning',
          title: 'The Classic Rule: "If Is Evil"',
          body: 'Inside `location {}`, the only 100% safe things to put inside an `if (...)` block are `return ...;` and `rewrite ... last;`. Everything else belongs in `map`, `try_files`, or a separate `location`.',
        },
      ],
      proTip:
        'You can store huge redirect lists (`old-url new-url;`) in a separate file `/etc/nginx/redirects.map` and pull it right inside `map $uri $redirect_target { include /etc/nginx/redirects.map; }`—NGINX looks up 10,000 rows in microseconds!',
      dosAndDonts: {
        dos: [
          'Use `map` in `http {}` for CORS allowlists, WebSocket headers, redirects, and custom log filtering.',
          'Always send `Vary: Origin` when echoing dynamic CORS origins.',
          'Use `default "";` so unmatched origins emit no header at all.',
        ],
        donts: [
          'Don’t stack multiple `if` conditions inside `location {}` like procedural code.',
          'Don’t set `Access-Control-Allow-Origin "*"` on authenticated APIs sending cookies/credentials.',
          'Don’t forget the `~` prefix when writing regex keys inside `map`.',
        ],
      },
      miniQuiz: {
        question: 'What does NGINX do when `add_header Access-Control-Allow-Origin $cors_origin always;` runs and `$cors_origin` is an empty string `""`?',
        options: [
          'It sends an empty header that breaks browsers',
          'It omits the header completely',
          'It returns a `500` error',
        ],
        answer: 1,
        explanation: 'NGINX conveniently skips emitting `add_header` whenever the evaluated value is empty—making `map` + `default "";` super clean.',
      },
    },
    {
      slug: 'structured-json-logging-and-observability',
      id: 'a-05',
      track: 'advanced',
      order: 5,
      title: 'Structured JSON Logs & Latency Debugging',
      summary: 'Emit machine-readable JSON logs containing `$request_id`, `$request_time`, and `$upstream_response_time`.',
      duration: '7 min',
      xp: 90,
      icon: 'activity',
      objectives: [
        'Define a custom `log_format` with `escape=json` safe for automated log pipelines.',
        'Tell the difference between slow clients (`$request_time`) and slow backends (`$upstream_response_time`).',
        'Trace requests end-to-end by forwarding `$request_id`.',
      ],
      plainEnglish:
        'Plain text logs are like **messy handwritten sticky notes**. JSON logs are like a **neat spreadsheet**: every field (`status`, `uri`, `rt`, `urt`) sits in its own labeled column so you can instantly ask "Show me every `502` where my backend took longer than 2 seconds" in a single `jq` command!',
      keyTerms: ['log-format', 'access-log'],
      sections: [
        {
          type: 'code',
          heading: 'JSON Access Log + Request Tracing',
          language: 'nginx',
          caption: 'Correlates edge latency with backend logs via `$request_id`.',
          code: 'log_format json_logs escape=json\n  \'{"ts":"$time_iso8601","\'\n  \'"req_id":"$request_id","\'\n  \'"ip":"$remote_addr","\'\n  \'"method":"$request_method","\'\n  \'"uri":"$request_uri","\'\n  \'"status":$status,\'\n  \'"bytes":$body_bytes_sent,\'\n  \'"rt":$request_time,\'\n  \'"urt":"$upstream_response_time","\'\n  \'"cache":"$upstream_cache_status"}\';\n\naccess_log /var/log/nginx/access.json.log json_logs buffer=32k flush=5s;\n\n# Pass trace ID to backend:\nproxy_set_header X-Request-ID $request_id;',
          breakdown: [
            { token: 'escape=json', desc: 'Safely escapes quotes and special characters so weird URLs never corrupt your JSON.' },
            { token: '$request_id', desc: 'Unique 32-hex-char trace ID generated per request—forward it to your backend!' },
            { token: '$request_time', desc: 'Total time from first byte received from client to last byte sent.' },
            { token: '$upstream_response_time', desc: 'Time spent waiting specifically on your backend server.' },
            { token: 'buffer=32k flush=5s', desc: 'Batches disk writes every 32 KB or 5 seconds to reduce I/O overhead.' },
          ],
        },
        {
          type: 'code',
          heading: 'Instant Latency Queries with `jq`',
          language: 'bash',
          caption: 'Find slow backend responses in one second.',
          code: "jq -c 'select(.status >= 500)' /var/log/nginx/access.json.log | tail -n 10\njq -r '[.rt, .urt, .status, .uri] | @tsv' /var/log/nginx/access.json.log | sort -rn | head -n 10",
          breakdown: [
            { token: "select(.status >= 500)", desc: 'Filters exclusively to server/upstream errors.' },
            { token: 'sort -rn | head -n 10', desc: 'Lists the 10 slowest requests in descending order.' },
          ],
        },
      ],
      proTip:
        'When `$request_time` is `8.500` and `$upstream_response_time` is `0.020`, stop blaming your database! Your app finished in 20 ms—the user simply had a slow mobile connection.',
      dosAndDonts: {
        dos: [
          'Always use `escape=json` when building JSON log formats.',
          'Forward `$request_id` to backends and include it in app logs for effortless tracing.',
          'Use `buffer=32k flush=5s` on busy servers.',
        ],
        donts: [
          'Don’t log sensitive query tokens, passwords, or `Authorization` headers.',
          'Don’t forget to quote `$upstream_response_time`—it can be `"-"` for static files!',
          'Don’t forget log rotation (`logrotate` + `nginx -s reopen`).',
        ],
      },
      miniQuiz: {
        question: 'A request logs `rt: 5.200` and `urt: "0.015"`. Where was the time spent?',
        options: [
          'The backend app spent 5.2 seconds running SQL',
          'The backend answered in 15 ms; the rest was slow network transfer with the client',
          'NGINX ran out of RAM',
        ],
        answer: 1,
        explanation: '`$upstream_response_time` (`0.015s`) measures backend speed; `$request_time` (`5.2s`) covers the entire client transfer.',
      },
    },
    {
      slug: 'security-hardening-zero-trust',
      id: 'a-06',
      track: 'advanced',
      order: 6,
      title: 'Zero-Trust Edge Hardening & Access Control',
      summary: 'Lock down admin paths with IP allowlists, HTTP method filtering, Basic Auth, scanner drops, and body limits.',
      duration: '7 min',
      xp: 90,
      icon: 'shield-check',
      objectives: [
        'Restrict sensitive endpoints using ordered `allow`/`deny` rules.',
        'Limit allowed HTTP verbs with `limit_except`.',
        'Reject unknown TLS SNI hostnames cleanly with `ssl_reject_handshake on;`.',
      ],
      plainEnglish:
        'A public server gets scanned by automated bots within **minutes** of coming online. Zero-trust edge hardening works like a **multi-layered bank lobby**: reject wrong names at the front door (`ssl_reject_handshake` / `444`), lock the vault door to office badge holders only (`allow`/`deny`), and only accept approved forms (`limit_except`).',
      keyTerms: ['default-server', 'zero-downtime', 'client-max-body-size'],
      sections: [
        {
          type: 'code',
          heading: 'Hardened Edge Patterns',
          language: 'nginx',
          caption: 'Combine SNI rejection, method allowlisting, and admin IP protection.',
          code: 'server {\n  listen 80 default_server;\n  listen 443 ssl default_server;\n  ssl_reject_handshake on;\n  server_name _;\n  return 444;\n}\n\nserver {\n  location /admin/ {\n    allow 10.0.0.0/8;\n    allow 192.168.10.0/24;\n    deny all;\n    auth_basic "Restricted Admin";\n    auth_basic_user_file /etc/nginx/.htpasswd;\n    proxy_pass http://admin_pool;\n  }\n\n  location /api/public/ {\n    limit_except GET HEAD {\n      deny all;\n    }\n    client_max_body_size 1m;\n    proxy_pass http://api_pool;\n  }\n}',
          breakdown: [
            { token: 'ssl_reject_handshake on;', desc: 'Drops unknown HTTPS domains during the TLS handshake—never leaks your real cert!' },
            { token: 'allow ...; deny all;', desc: 'Evaluated top-to-bottom: permits private VPN ranges and blocks everyone else.' },
            { token: 'auth_basic_user_file', desc: 'Adds a second layer of password auth stored outside the web root as hashed passwords.' },
            { token: 'limit_except GET HEAD', desc: 'Denies `POST`, `PUT`, `DELETE`, `TRACE` on read-only public endpoints.' },
          ],
        },
      ],
      proTip:
        'Use `satisfy any;` only if you want **either** VPN IP **or** Basic Auth to pass. The default (`satisfy all;`) requires **both**, giving true defense in depth!',
      dosAndDonts: {
        dos: [
          'Enable `ssl_reject_handshake on;` on your `443 default_server` block.',
          'Keep `.htpasswd` outside `/var/www/` with tight permissions (`chmod 640`).',
          'Restrict `client_max_body_size` globally (`1m`–`5m`) and raise it only on upload routes.',
        ],
        donts: [
          'Don’t place `deny all;` above `allow` lines—first match wins so nobody gets in.',
          'Don’t expose `/metrics`, `/admin`, or Swagger debug panels publicly without auth or IP filtering.',
          'Don’t rely on hiding URLs ("security through obscurity")—scanners guess common paths automatically.',
        ],
      },
      miniQuiz: {
        question: 'What is the big privacy benefit of `ssl_reject_handshake on;` on the `443 default_server` block?',
        options: [
          'It speeds up gzip compression',
          'It prevents random IP scanners from seeing your real domain name on your TLS certificate',
          'It disables TLS 1.3',
        ],
        answer: 1,
        explanation: 'Rejecting the handshake stops NGINX from presenting your production site’s certificate to bots connecting by raw IP.',
      },
    },
    {
      slug: 'nginx-in-docker-and-containers',
      id: 'a-07',
      track: 'advanced',
      order: 7,
      title: 'Running NGINX in Docker & Read-Only Containers',
      summary: 'Ship tiny, non-root, read-only NGINX containers with clean signal handling, stdout/stderr logs, and dynamic DNS.',
      duration: '8 min',
      xp: 100,
      icon: 'box',
      objectives: [
        'Run NGINX in the foreground (`daemon off;`) so Docker tracks the process properly.',
        'Fix the classic Docker DNS caching pitfall when backend containers restart.',
        'Keep container filesystems `read_only: true` using `tmpfs` for writable runtime paths.',
      ],
      plainEnglish:
        'Containers expect one main app running in the **foreground**, printing logs to the screen (`stdout`/`stderr`), and writing zero permanent junk to the container disk. When NGINX sits inside Docker, a few tiny tweaks (`daemon off;`, `/dev/stdout`, `resolver 127.0.0.11`) turn it into a rock-solid cloud citizen.',
      keyTerms: ['worker-process', 'graceful-reload'],
      sections: [
        {
          type: 'code',
          heading: 'Container-Friendly NGINX Patterns',
          language: 'nginx',
          caption: 'Key tweaks for Docker, Compose, and Kubernetes deployments.',
          code: 'daemon off;\npid /tmp/nginx.pid;\n\nhttp {\n  access_log /dev/stdout;\n  error_log /dev/stderr warn;\n\n  # Re-resolve Docker service IPs every 10s!\n  resolver 127.0.0.11 valid=10s ipv6=off;\n\n  server {\n    listen 8080;\n    location /api/ {\n      set $backend "http://api:3000";\n      proxy_pass $backend;\n    }\n  }\n}',
          breakdown: [
            { token: 'daemon off;', desc: 'Keeps NGINX in the foreground so Docker doesn’t think it exited immediately.' },
            { token: 'pid /tmp/nginx.pid;', desc: 'Writes PID file inside writable `/tmp` (essential for non-root & `read_only: true` containers).' },
            { token: '/dev/stdout & /dev/stderr', desc: 'Streams logs straight to `docker logs` without filling container disk.' },
            { token: 'resolver 127.0.0.11 valid=10s;', desc: 'Uses Docker’s embedded DNS and refreshes backend IPs every 10s.' },
            { token: 'set $backend ...; proxy_pass $backend;', desc: 'Using a variable forces NGINX to re-resolve DNS instead of caching a dead container IP forever!' },
          ],
        },
      ],
      proTip:
        'Listen on an unprivileged port like `8080` inside containers so NGINX runs happily as a **non-root** user from start to finish with `cap_drop: [ALL]`.',
      dosAndDonts: {
        dos: [
          'Log to `/dev/stdout` and `/dev/stderr` inside containers.',
          'Listen on unprivileged ports (`8080`+) and run as non-root.',
          'Use `resolver` + a variable in `proxy_pass` when upstreams restart with changing container IPs.',
        ],
        donts: [
          'Don’t run `nginx` backgrounded inside a container entrypoint—PID 1 exits immediately.',
          'Don’t write logs to `/var/log/nginx/access.log` inside ephemeral containers unless mounted.',
          'Don’t skip `HEALTHCHECK` in production Dockerfiles.',
        ],
      },
      miniQuiz: {
        question: 'Why does using `set $api "http://api:3000"; proxy_pass $api;` with `resolver 127.0.0.11;` prevent stale `502` errors in Docker?',
        options: [
          'It disables TLS checks',
          'It forces NGINX to re-resolve the backend container’s IP when Docker restarts it',
          'It doubles `worker_connections`',
        ],
        answer: 1,
        explanation: 'Plain static hostnames in `proxy_pass` are resolved only once at startup; variables + `resolver` refresh DNS dynamically.',
      },
    },
    {
      slug: 'production-debugging-and-checklists',
      id: 'a-08',
      track: 'advanced',
      order: 8,
      title: 'Senior Debugging & Zero-Downtime Operations',
      summary: 'Handle live incidents calmly: isolate `502`/`504`, spot file-descriptor exhaustion, inspect merged configs, and ship safely.',
      duration: '7 min',
      xp: 120,
      icon: 'check-circle',
      objectives: [
        'Trace complex `502`/`504`/routing bugs in minutes using `nginx -T`, `curl`, and JSON logs.',
        'Verify your production edge configuration against a concrete launch checklist.',
        'Practice safe canary and rollback workflows.',
      ],
      plainEnglish:
        'When a production site breaks during peak traffic, senior engineers don’t panic—they **narrow the crime scene**. Did the request even reach NGINX? Which `server` block caught it? Did NGINX connect to the backend? Did the backend hang? Four quick commands answer all four questions in under 30 seconds.',
      keyTerms: ['status-502', 'status-504', 'graceful-reload', 'config-test'],
      sections: [
        {
          type: 'code',
          heading: 'Live Incident Triage Kit',
          language: 'bash',
          caption: 'Pinpoint whether the fault is DNS, TLS, NGINX, network, or backend.',
          code: 'sudo nginx -T > /tmp/full-nginx.conf\ncurl -svo /dev/null --resolve app.example.com:443:127.0.0.1 https://app.example.com/healthz\ncurl -sI http://127.0.0.1:3000/healthz\nsudo grep -E "upstream|refused|timed out" /var/log/nginx/error.log | tail -n 15',
          breakdown: [
            { token: 'nginx -T > /tmp/full-nginx.conf', desc: 'Dumps the exact merged configuration across every included file for quick searching.' },
            { token: '--resolve app.example.com:443:127.0.0.1', desc: 'Tests TLS, SNI, and routing directly against localhost without touching public DNS.' },
            { token: 'curl -sI http://127.0.0.1:3000/healthz', desc: 'Bypasses NGINX completely to confirm if the backend itself is healthy.' },
            { token: 'grep -E "upstream|refused|timed out"', desc: 'Jumps straight to the exact backend connection failure in `error.log`.' },
          ],
        },
        {
          type: 'table',
          heading: 'Production Go-Live Checklist',
          headers: ['Area', 'Check', 'Verified Command / Directive'],
          rows: [
            ['Safety', 'Syntax + warnings clean', '`sudo nginx -t`'],
            ['Security', 'Version hidden & dotfiles blocked', '`server_tokens off;` + `location ~ /\\.(?!well-known)`'],
            ['TLS', 'Modern TLS 1.2/1.3 + HTTP/2 + HSTS', '`ssl_protocols TLSv1.2 TLSv1.3; http2 on;`'],
            ['Resilience', 'Rate limits + `429` + stale cache', '`limit_req_status 429;` + `proxy_cache_use_stale`'],
            ['Observability', 'JSON logs + `$request_id` + logrotate', '`log_format json_logs escape=json`'],
            ['Fallback', 'Unknown hosts dropped cleanly', '`default_server` + `ssl_reject_handshake on;`'],
          ],
        },
      ],
      proTip:
        'Version-control your entire `/etc/nginx/` folder in Git. When a change misbehaves at 11 PM, `git diff` + `git checkout` + `nginx -t && nginx -s reload` gives you a 5-second rollback!',
      dosAndDonts: {
        dos: [
          'Isolate backend vs NGINX immediately by curling the backend port directly.',
          'Keep NGINX configs under Git with automated CI `nginx -t` validation.',
          'Rehearse rollbacks and certificate renewals before an incident happens.',
        ],
        donts: [
          'Don’t make unversioned hot edits directly on production servers without committing back.',
          'Don’t bump `proxy_read_timeout` to `600s` to hide a slow SQL query—fix the query!',
          'Don’t skip testing with `--resolve` after TLS or SNI changes.',
        ],
      },
      miniQuiz: {
        question: 'Users see `502 Bad Gateway` on `/api/orders`. Which test immediately tells you whether the bug is in NGINX or in the backend app?',
        options: [
          'Directly run `curl -sI http://127.0.0.1:3000/api/orders` on the server to bypass NGINX',
          'Clear browser history',
          'Enable `gzip_comp_level 9`',
        ],
        answer: 0,
        explanation: 'Bypassing NGINX isolates the backend immediately: if localhost:3000 fails too, fix the app; if it works, check NGINX’s `proxy_pass`, port, or firewall.',
      },
    },
    {
      slug: 'grpc-and-http3-quic-edge',
      id: 'a-09',
      track: 'advanced',
      order: 9,
      title: 'gRPC Proxying & HTTP/3 (QUIC) at the Edge',
      summary: 'Terminate modern UDP-based HTTP/3 traffic for mobile users and proxy high-speed internal gRPC microservices.',
      duration: '8 min',
      xp: 100,
      icon: 'zap',
      objectives: [
        'Explain why HTTP/3 (QUIC over UDP) outperforms HTTP/2 on flaky mobile networks.',
        'Advertise HTTP/3 safely with `Alt-Svc` while keeping HTTP/2 fallback active.',
        'Route binary gRPC services cleanly with `grpc_pass`.',
      ],
      plainEnglish:
        'HTTP/2 runs many cars side-by-side over one **TCP train track**—if a single packet drops on weak 4G, *every* car pauses briefly until that packet arrives. **HTTP/3 (QUIC)** switches to **independent lanes over UDP** so one lost packet never stalls the others! And **`grpc_pass`** lets NGINX speak typed, ultra-compact HTTP/2 binary calls directly to microservices.',
      keyTerms: ['http2', 'tls-ssl', 'reverse-proxy'],
      sections: [
        {
          type: 'code',
          heading: 'HTTP/3 (QUIC) + gRPC Proxy Block',
          language: 'nginx',
          caption: 'Requires NGINX 1.25+ compiled with `--with-http_v3_module` and UDP port `443` open.',
          code: 'server {\n  listen 443 ssl;\n  listen 443 quic reuseport;\n  http2 on;\n  server_name edge.example.com;\n\n  ssl_certificate /etc/letsencrypt/live/edge.example.com/fullchain.pem;\n  ssl_certificate_key /etc/letsencrypt/live/edge.example.com/privkey.pem;\n  ssl_protocols TLSv1.2 TLSv1.3;\n\n  # Advertise HTTP/3 support to browsers\n  add_header Alt-Svc \'h3=":443"; ma=86400\' always;\n\n  location /payments.PaymentService/ {\n    grpc_pass grpc://127.0.0.1:50051;\n  }\n}',
          breakdown: [
            { token: 'listen 443 quic reuseport;', desc: 'Listens on **UDP** port `443` for HTTP/3 alongside TCP `443` for HTTP/1.1 and HTTP/2.' },
            { token: 'Alt-Svc \'h3=":443"; ma=86400\'', desc: 'Tells browsers "Next time, try upgrading to HTTP/3 on UDP 443!" (cached 24h).' },
            { token: 'grpc_pass grpc://127.0.0.1:50051;', desc: 'Proxies binary HTTP/2 gRPC frames directly (use `grpcs://` if backend uses TLS).' },
          ],
        },
        {
          type: 'callout',
          variant: 'info',
          title: 'Open UDP 443 in Your Firewall!',
          body: 'Many cloud firewalls open **TCP 443** by default and forget **UDP 443**. Without UDP 443 allowed, browsers silently stay on HTTP/2 instead of upgrading to HTTP/3.',
        },
      ],
      proTip:
        'Check `nginx -V 2>&1 | grep http_v3_module` before adding `listen 443 quic;`. Only use `reuseport` on **one** `server {}` block per IP:port pair!',
      dosAndDonts: {
        dos: [
          'Keep TCP `443` + `http2 on;` running alongside `quic` for seamless fallback.',
          'Allow both TCP and UDP port `443` in cloud security groups and `ufw`.',
          'Use `grpc_pass` (not `proxy_pass`) for gRPC services.',
        ],
        donts: [
          'Don’t add `reuseport` to multiple `server {}` blocks listening on the exact same port.',
          'Don’t forget `TLSv1.3`—HTTP/3 strictly requires TLS 1.3.',
          'Don’t remove `Alt-Svc` without clearing it (`Alt-Svc: clear`) if disabling HTTP/3 later.',
        ],
      },
      miniQuiz: {
        question: 'Which transport protocol and port must be open in your firewall for HTTP/3 (`quic`)?',
        options: ['TCP port `80`', 'UDP port `443`', 'TCP port `8080`'],
        answer: 1,
        explanation: 'HTTP/3 runs on QUIC over **UDP port `443`**, while HTTP/1.1 and HTTP/2 remain on TCP `443`.',
      },
    },
    {
      slug: 'blue-green-and-canary-deployments',
      id: 'a-10',
      track: 'advanced',
      order: 10,
      title: 'Blue-Green & Canary Deployments',
      summary: 'Roll out risky releases safely to 5% of visitors first using `split_clients`, with instant zero-downtime rollback.',
      duration: '7 min',
      xp: 100,
      icon: 'git-branch',
      objectives: [
        'Use `split_clients` to send a controlled percentage of users to a canary backend.',
        'Switch 100% of traffic cleanly between Blue and Green upstreams.',
        'Roll back broken releases in seconds via `nginx -t && nginx -s reload`.',
      ],
      plainEnglish:
        'Deploying a brand-new version straight to 100% of users is like opening a new bridge during rush hour with **no detour**. A **canary rollout** sends just **5% of cars** across the new lane first while 95% stay on the trusted road (`blue`). If metrics look spotless, bump it to 25% → 100%—and if anything squeaks, flip back to `blue` in **one second**!',
      keyTerms: ['upstream', 'graceful-reload', 'load-balancer'],
      sections: [
        {
          type: 'code',
          heading: '5% Canary Split with `split_clients`',
          language: 'nginx',
          caption: 'Sticky per client IP so one user doesn’t bounce randomly between v1 and v2.',
          code: 'upstream app_blue {\n  server 10.0.1.10:8080;\n}\n\nupstream app_green {\n  server 10.0.1.20:8080;\n}\n\nsplit_clients "${remote_addr}${http_user_agent}" $active_pool {\n  5%    app_green;\n  *     app_blue;\n}\n\nserver {\n  location / {\n    proxy_pass http://$active_pool;\n    add_header X-Release $active_pool always;\n  }\n}',
          breakdown: [
            { token: 'split_clients ... $active_pool', desc: 'Hashes the key deterministically so the same visitor consistently sees either v1 (`blue`) or v2 (`green`).' },
            { token: '5% app_green;', desc: 'Sends roughly 5% of visitors to the new canary deployment.' },
            { token: '* app_blue;', desc: 'Keeps the remaining 95% on the battle-tested stable version.' },
            { token: 'add_header X-Release $active_pool', desc: 'Makes debugging effortless so you can tell which version served any response.' },
          ],
        },
      ],
      proTip:
        'Remember: when `proxy_pass` uses a variable (`http://$active_pool`), upstream keepalive pooling isn’t reused the same way unless both names resolve to defined `upstream` blocks—verify latency and error rate via JSON logs during the rollout!',
      dosAndDonts: {
        dos: [
          'Keep database migrations backward-compatible while both Blue and Green run side-by-side.',
          'Expose a release header or log `$upstream_addr` so errors pinpoint v1 vs v2 instantly.',
          'Validate every config flip with `nginx -t && nginx -s reload`.',
        ],
        donts: [
          'Don’t shut down the old `blue` container immediately after switching to `green`—keep it warm for instant rollback.',
          'Don’t send random 50/50 reloads without sticky keys if the UI changed drastically.',
          'Don’t test canary traffic without watching `5xx` rate and p95 latency.',
        ],
      },
      miniQuiz: {
        question: 'Why does `split_clients "${remote_addr}${http_user_agent}"` feel better for users than random coin-flipping per request?',
        options: [
          'It hashes consistently so the same user stays on one version instead of bouncing between v1 and v2 on every click',
          'It compresses HTML automatically',
          'It skips TLS verification for canary users',
        ],
        answer: 0,
        explanation: 'Deterministic hashing keeps each visitor pinned cleanly to either Blue or Green during the rollout.',
      },
    },
    {
      slug: 'mutual-tls-mtls-basics',
      id: 'a-11',
      track: 'advanced',
      order: 11,
      title: 'Mutual TLS (mTLS) for Internal APIs',
      summary: 'Verify **both** server and client identity using cryptographic certificates for zero-trust service-to-service APIs.',
      duration: '8 min',
      xp: 110,
      icon: 'lock',
      objectives: [
        'Explain standard TLS vs **mutual TLS (mTLS)** in plain English.',
        'Configure `ssl_client_certificate` and `ssl_verify_client on;` safely.',
        'Forward the verified client identity (`$ssl_client_s_dn`) to your backend.',
      ],
      plainEnglish:
        'Normal HTTPS is **one-way ID checking**: you check the *bank’s* passport (TLS cert), and the bank trusts anyone who knows a password. **Mutual TLS (mTLS)** is **two-way ID checking** at a secure research lab: you verify the lab’s badge, *and* the lab refuses to open the door unless your computer presents a valid cryptographic badge signed by the lab’s own security desk!',
      keyTerms: ['tls-ssl', 'proxy-headers'],
      sections: [
        {
          type: 'code',
          heading: 'Enforcing mTLS on a Private Partner Endpoint',
          language: 'nginx',
          caption: 'Rejects every client that lacks a valid certificate signed by your private CA.',
          code: 'server {\n  listen 443 ssl;\n  http2 on;\n  server_name internal-api.example.com;\n\n  ssl_certificate /etc/nginx/tls/server.crt;\n  ssl_certificate_key /etc/nginx/tls/server.key;\n\n  ssl_client_certificate /etc/nginx/tls/internal-ca.crt;\n  ssl_verify_client on;\n  ssl_verify_depth 2;\n\n  location / {\n    proxy_pass http://127.0.0.1:8080;\n    proxy_set_header X-Client-DN $ssl_client_s_dn;\n    proxy_set_header X-Client-Verify $ssl_client_verify;\n  }\n}',
          breakdown: [
            { token: 'ssl_client_certificate', desc: 'Your private Certificate Authority (CA) cert used to validate incoming client badges.' },
            { token: 'ssl_verify_client on;', desc: 'Drops any request without a valid client certificate (`400 No required SSL certificate`).' },
            { token: 'ssl_verify_depth 2;', desc: 'Allows intermediate CA signing chains up to depth 2.' },
            { token: '$ssl_client_s_dn', desc: 'Passes the verified certificate subject name (e.g. `CN=billing-worker`) to the backend.' },
          ],
        },
      ],
      proTip:
        'For browser apps where only `/partner/` needs mTLS, use `ssl_verify_client optional;` on `server {}` and reject `if ($ssl_client_verify != SUCCESS) { return 403; }` **only** inside `location /partner/` so normal visitors aren’t prompted for a certificate!',
      dosAndDonts: {
        dos: [
          'Store private CA keys offline—only the public `internal-ca.crt` goes on NGINX.',
          'Monitor client certificate expiry dates and automate rotation.',
          'Use `ssl_verify_client optional;` when mixing public and mTLS routes on one hostname.',
        ],
        donts: [
          'Don’t trust a client-supplied `X-Client-DN` header—always overwrite it in NGINX.',
          'Don’t reuse your public Let’s Encrypt cert chain as `ssl_client_certificate` (every website in the world has one!).',
          'Don’t skip revocation planning (`ssl_crl`) for compromised partner keys.',
        ],
      },
      miniQuiz: {
        question: 'What happens if you accidentally put public Let’s Encrypt CAs in `ssl_client_certificate`?',
        options: [
          'Only your team can connect',
          'Anyone on earth who owns a valid public TLS cert could pass verification',
          'NGINX switches to HTTP/1.0',
        ],
        answer: 1,
        explanation: 'Always point `ssl_client_certificate` to a **private CA** you exclusively control.',
      },
    },
    {
      slug: 'monitoring-stub-status-and-metrics',
      id: 'a-12',
      track: 'advanced',
      order: 12,
      title: 'Monitoring NGINX with `stub_status` & Key Metrics',
      summary: 'Expose live connection counts safely on localhost, decode Reading/Writing/Waiting, and spot saturation before outages.',
      duration: '6 min',
      xp: 100,
      icon: 'activity',
      objectives: [
        'Enable `stub_status` restricted strictly to `127.0.0.1` or internal monitoring.',
        'Decode `Active`, `Reading`, `Writing`, and `Waiting` counters accurately.',
        'Choose the 4 golden alerts that actually matter for NGINX.',
      ],
      plainEnglish:
        'Driving a server without metrics is like driving at night with **no dashboard**. NGINX ships a tiny built-in gauge called **`stub_status`** that answers in plain text with live active visitors, idle keepalive connections, and total requests handled—ready for Prometheus `nginx-exporter` or a quick `curl` check!',
      keyTerms: ['worker-connections', 'keepalive', 'access-log'],
      sections: [
        {
          type: 'code',
          heading: 'Safe Localhost-Only `stub_status` Endpoint',
          language: 'nginx',
          caption: 'Exposes live metrics strictly to local collectors, never the public internet.',
          code: 'location = /nginx_status {\n  stub_status;\n  access_log off;\n  allow 127.0.0.1;\n  allow 10.0.0.0/8;\n  deny all;\n}',
          breakdown: [
            { token: 'stub_status;', desc: 'Outputs live connection and request counters right from NGINX shared memory.' },
            { token: 'access_log off;', desc: 'Prevents Prometheus scraping every 15s from polluting your access logs.' },
            { token: 'allow 127.0.0.1; deny all;', desc: 'Locks metrics strictly to localhost or your private monitoring subnet.' },
          ],
        },
        {
          type: 'table',
          heading: 'Reading `stub_status` Output',
          headers: ['Metric', 'Plain-English Meaning', 'When to Investigate'],
          rows: [
            ['`Active connections`', 'Total open client sockets (includes idle keepalive)', 'Approaching `worker_processes × worker_connections`'],
            ['`Reading`', 'Currently reading request headers from clients', 'Sudden spike can hint at slowloris attack or slow uploads'],
            ['`Writing`', 'Actively writing replies or waiting on backends', 'Sustained high count usually points to slow upstreams'],
            ['`Waiting`', 'Healthy idle keepalive sockets waiting for reuse', 'Normal! Means keepalive is working properly'],
          ],
        },
      ],
      proTip:
        'Watch the **gap** between `accepts` and `handled` in `stub_status`. If `accepts > handled`, NGINX is actively dropping connections due to hitting `worker_connections` or OS file-descriptor limits!',
      dosAndDonts: {
        dos: [
          'Always restrict `/nginx_status` with `allow`/`deny` so traffic volumes stay private.',
          'Alert on `5xx` error rate, TLS cert expiry (< 14 days), and `accepts != handled`.',
          'Pair `stub_status` with structured JSON access logs for route-level p95/p99 latency.',
        ],
        donts: [
          'Don’t expose `/nginx_status` openly on the public internet.',
          'Don’t panic over high `Waiting` numbers—idle keepalive connections are cheap and healthy.',
          'Don’t log scraper polls every 10 seconds to disk.',
        ],
      },
      miniQuiz: {
        question: 'In `stub_status`, what does a growing gap where `accepts` is much larger than `handled` warn you about?',
        options: [
          'Gzip compression is working well',
          'NGINX is hitting `worker_connections` or OS resource limits and dropping connections',
          'HTTP/3 is active',
        ],
        answer: 1,
        explanation: 'Every connection accepted should be handled; any gap indicates resource exhaustion.',
      },
    },
  ],
  commonMistakes: [
    {
      title: 'Caching private user responses in `proxy_cache`',
      cause: 'Forgetting to bypass cache on authenticated endpoints leaks one user’s JSON to another user!',
      fix: 'Only cache strictly public routes, or set `proxy_cache_bypass $http_authorization $cookie_session;`.',
    },
    {
      title: 'Enabling `keepalive 32;` without HTTP/1.1',
      cause: 'NGINX defaults `proxy_pass` to HTTP/1.0 + `Connection: close`, which silently disables upstream keepalive pooling.',
      fix: 'Add `proxy_http_version 1.1;` and `proxy_set_header Connection "";` in the `location {}`.',
    },
    {
      title: 'Rate-limiting behind a CDN without `real_ip`',
      cause: '`$binary_remote_addr` sees the CDN’s proxy IP, so one abusive bot triggers `429` for every single visitor.',
      fix: 'Configure `set_real_ip_from` with trusted CDN CIDRs and `real_ip_header`.',
    },
    {
      title: 'Static container DNS inside Docker',
      cause: '`proxy_pass http://api:3000;` caches the container IP once at startup and throws `502` after the API restarts.',
      fix: 'Add `resolver 127.0.0.11 valid=10s;` and store the URL in a variable (`set $api ...;`).',
    },
  ],
  interviewQA: [
    {
      q: 'What is a "thundering herd" on a proxy cache and how does NGINX prevent it?',
      a: 'When a hot cached page expires, hundreds of simultaneous requests miss cache and slam the backend at once. Enabling `proxy_cache_lock on;` allows only the first request upstream while the rest wait briefly for the freshly cached copy.',
    },
    {
      q: 'Explain `rate`, `burst`, and `nodelay` in NGINX `limit_req`.',
      a: '`rate` sets the steady drain rate of the leaky bucket (e.g. `10r/s`). `burst` sets how many extra requests can queue above that rate before returning `429`. `nodelay` forwards allowed burst requests immediately rather than pacing them artificially.',
    },
    {
      q: 'How do you tell apart a slow backend from a slow client in NGINX logs?',
      a: 'Compare `$upstream_response_time` (time spent waiting on the backend) against `$request_time` (total client-to-NGINX-to-client duration). Low `urt` + high `rt` points to a slow client network.',
    },
    {
      q: 'Why is `if` discouraged inside `location {}` and what should you use instead?',
      a: '`if` runs in the rewrite phase and can unexpectedly override headers or proxy directives inside `location`. Use declarative `map` blocks in `http {}`, `try_files`, or dedicated `location` blocks instead.',
    },
  ],
};
