'use strict';

/**
 * Plain-English NGINX Glossary (46 entries)
 * Every entry includes: id, term, category, shortDef, definition, analogy, example
 */
const glossary = [
  {
    id: 'nginx',
    term: 'NGINX',
    category: 'Core Concepts',
    shortDef: 'A fast, lightweight web server, reverse proxy, and load balancer.',
    definition:
      'NGINX (pronounced "engine-x") is open-source software that sits at the front door of websites and APIs. It serves static files directly, forwards requests to backend apps, terminates HTTPS encryption, caches responses, and balances traffic across many servers using very little memory.',
    analogy:
      'Think of a sharp hotel concierge standing at the lobby entrance: guests with simple questions get an instant brochure right away, while complex requests are routed smoothly to the right department upstairs.',
    example: 'nginx -v',
  },
  {
    id: 'web-server',
    term: 'Web Server',
    category: 'Core Concepts',
    shortDef: 'Software that receives HTTP requests and sends back web files.',
    definition:
      'A web server listens on a network port (usually `80` or `443`), reads incoming HTTP requests from browsers or mobile apps, and replies with HTML, CSS, JavaScript, images, JSON, or an error status like `404`.',
    analogy:
      'Like a librarian behind a counter: you hand in a request slip (`GET /index.html`) and they fetch the matching book off the shelf.',
    example: 'root /var/www/html;',
  },
  {
    id: 'reverse-proxy',
    term: 'Reverse Proxy',
    category: 'Routing & Proxying',
    shortDef: 'A server that sits in front of backend apps and forwards traffic on their behalf.',
    definition:
      'A reverse proxy accepts requests from the public internet, passes them privately to one or more backend applications (Node.js, Python, Go, Java), and sends the backend’s reply back to the visitor. Clients only ever see the proxy’s IP and domain.',
    analogy:
      'Like a restaurant waiter: diners talk only to the waiter, never walking into the kitchen to shout orders at the chefs.',
    example: 'proxy_pass http://127.0.0.1:3000;',
  },
  {
    id: 'forward-proxy',
    term: 'Forward Proxy',
    category: 'Routing & Proxying',
    shortDef: 'A proxy that sits in front of users (clients) when they browse the internet.',
    definition:
      'Unlike a reverse proxy (which protects servers), a forward proxy stands in front of client machines to filter outbound traffic, cache external pages, or mask the user’s IP address when visiting outside websites.',
    analogy:
      'Like a personal assistant who mails letters on your behalf so the recipient sees the assistant’s return address instead of yours.',
    example: 'Common in corporate firewalls and VPN gateways.',
  },
  {
    id: 'load-balancer',
    term: 'Load Balancer',
    category: 'Routing & Proxying',
    shortDef: 'Distributes incoming requests across multiple backend servers.',
    definition:
      'A load balancer spreads traffic across a pool of healthy backend instances so no single server gets overwhelmed. If one backend crashes, traffic automatically flows to the remaining healthy servers.',
    analogy:
      'Like a store host assigning arriving shoppers to whichever checkout lane has the shortest line.',
    example: 'upstream api { server 10.0.0.1:8080; server 10.0.0.2:8080; }',
  },
  {
    id: 'event-driven',
    term: 'Event-Driven Architecture',
    category: 'Core Concepts',
    shortDef: 'Handles thousands of connections asynchronously without one thread per user.',
    definition:
      'Instead of spawning a heavy OS thread or process for every single visitor, NGINX uses a tiny number of worker processes with an asynchronous event loop (`epoll` on Linux, `kqueue` on BSD). It only works on connections that actually have data ready.',
    analogy:
      'Like one skilled bartender pouring drinks for ten tables at once—starting one order, serving another while the first settles—instead of hiring ten bartenders who each stand idle waiting on a single guest.',
    example: 'use epoll;',
  },
  {
    id: 'master-process',
    term: 'Master Process',
    category: 'Core Concepts',
    shortDef: 'The privileged coordinator process that reads config and manages workers.',
    definition:
      'NGINX starts one **master process** (usually briefly as `root` to bind ports `80` and `443`). It validates configuration, opens log files, spawns unprivileged worker processes, and performs zero-downtime reloads.',
    analogy:
      'Like a theater stage manager: they don’t act on stage, they make sure the script is valid, the lights work, and the actors (workers) step out cleanly.',
    example: 'ps aux | grep "nginx: master"',
  },
  {
    id: 'worker-process',
    term: 'Worker Process',
    category: 'Core Concepts',
    shortDef: 'Lightweight unprivileged process that handles actual client connections.',
    definition:
      'Worker processes run the actual event loop and serve traffic. Setting `worker_processes auto;` typically starts one worker per CPU core so NGINX scales cleanly without fighting over CPU locks.',
    analogy:
      'Like checkout cashiers at a supermarket—each handles a steady stream of customers independently and simultaneously.',
    example: 'worker_processes auto;',
  },
  {
    id: 'worker-connections',
    term: 'worker_connections',
    category: 'Performance & Caching',
    shortDef: 'Maximum simultaneous connections one worker process can keep open.',
    definition:
      'Set inside the `events {}` block, `worker_connections` limits open sockets per worker. Remember that reverse proxying opens two connections per client (one inbound, one to the upstream backend).',
    analogy:
      'Like the number of phone lines wired to each customer service desk.',
    example: 'worker_connections 1024;',
  },
  {
    id: 'directive',
    term: 'Directive',
    category: 'Configuration',
    shortDef: 'A single key-value instruction in an NGINX config file ending in a semicolon.',
    definition:
      'Every setting in NGINX is a directive—a name followed by one or more parameters and terminated by `;`. Forgetting the trailing semicolon is the single most common beginner syntax error.',
    analogy:
      'Like a single sentence on a checklist ending with a period so the reader knows where it stops.',
    example: 'listen 80;',
  },
  {
    id: 'context',
    term: 'Context (Block)',
    category: 'Configuration',
    shortDef: 'Curly-brace section (`http {}`, `server {}`, `location {}`) that groups directives.',
    definition:
      'Contexts define scope in NGINX configuration. Directives placed in `http {}` apply to all websites, `server {}` applies to one domain/port, and `location {}` applies only to matching URL paths. Inner contexts inherit outer settings.',
    analogy:
      'Like folders inside folders: house rules (`http`) apply everywhere, bedroom rules (`server`) apply to one room, and desk rules (`location`) apply to one corner.',
    example: 'server { listen 80; location / { ... } }',
  },
  {
    id: 'main-context',
    term: 'Main Context',
    category: 'Configuration',
    shortDef: 'The top-level area outside `events {}` and `http {}` in `nginx.conf`.',
    definition:
      'Directives placed directly at the root of `nginx.conf` control global process behavior such as `user`, `worker_processes`, `pid`, and global `error_log`.',
    analogy:
      'Like the power panel and building-wide thermostat before you walk into any specific office.',
    example: 'worker_processes auto;\npid /run/nginx.pid;',
  },
  {
    id: 'server-block',
    term: 'Server Block',
    category: 'Configuration',
    shortDef: 'NGINX’s equivalent of a virtual host defining one site or domain.',
    definition:
      'A `server {}` block tells NGINX which port to listen on and which domain names (`server_name`) to match. You can host dozens of completely separate websites on one IP address using multiple server blocks.',
    analogy:
      'Like separate mailboxes sharing one apartment building street address—each marked with the tenant’s name.',
    example: 'server { listen 80; server_name example.com; }',
  },
  {
    id: 'server-name',
    term: 'server_name',
    category: 'Configuration',
    shortDef: 'Matches the incoming HTTP `Host` header to pick the right `server {}` block.',
    definition:
      'When a request arrives, NGINX inspects the `Host` header and picks the `server_name` using exact match first, then leading wildcard (`*.example.com`), trailing wildcard (`example.*`), and finally regex (`~^...`).',
    analogy:
      'Like reading the "To:" line on an envelope to drop it in the exact right person’s inbox.',
    example: 'server_name example.com www.example.com;',
  },
  {
    id: 'default-server',
    term: 'default_server',
    category: 'Configuration',
    shortDef: 'Fallback `server {}` block used when no `server_name` matches the request.',
    definition:
      'Adding `default_server` to `listen 80 default_server;` tells NGINX what to do for raw IP scans or unknown domains. Best practice in production is returning `444` or `404` instead of leaking a real app.',
    analogy:
      'Like a "Return to Sender" slot for mail addressed to a name that doesn’t live in the building.',
    example: 'listen 80 default_server;',
  },
  {
    id: 'location-block',
    term: 'Location Block',
    category: 'Routing & Proxying',
    shortDef: 'Matches a specific URL path inside a `server {}` block.',
    definition:
      'A `location` block decides how NGINX handles a given URI path—for example serving `/images/` from disk, proxying `/api/` to Node.js, or denying `/admin/`. Match priority is `=` exact, `^~` longest prefix (skip regex), `~`/`~*` regex (top-to-bottom), then plain prefix.',
    analogy:
      'Like signs inside an airport terminal directing passengers to Baggage Claim, Gates, or Customs based on where they want to go.',
    example: 'location /api/ { proxy_pass http://127.0.0.1:3000; }',
  },
  {
    id: 'regex-modifier',
    term: 'Location Modifiers (`=`, `^~`, `~`, `~*`)',
    category: 'Routing & Proxying',
    shortDef: 'Symbols that change how strictly and in what order NGINX matches a URL path.',
    definition:
      '`=` requires an exact match and stops immediately. `^~` picks the longest prefix and skips regex checks. `~` runs a case-sensitive regex match. `~*` runs a case-insensitive regex match. No modifier does a normal prefix match.',
    analogy:
      'Like sorting mail: `=` is "Exact Apt 4B", `^~` is "Anything starting with Floor 4, stop checking", and `~*` is "Anything mentioning bills, regardless of capitalization".',
    example: 'location = /health { return 200 "ok"; }',
  },
  {
    id: 'root-vs-alias',
    term: 'root vs alias',
    category: 'Configuration',
    shortDef: '`root` appends the URL path; `alias` replaces the matched location prefix.',
    definition:
      'With `root /var/www;`, a request for `/images/logo.png` looks for `/var/www/images/logo.png`. With `location /images/ { alias /data/pics/; }`, NGINX strips `/images/` and reads `/data/pics/logo.png`.',
    analogy:
      '`root` is giving someone a base folder and saying "walk the rest of the path yourself." `alias` is a redirect sticker saying "swap this part of the label for a new folder."',
    example: 'location /static/ { alias /srv/assets/; }',
  },
  {
    id: 'try-files',
    term: 'try_files',
    category: 'Routing & Proxying',
    shortDef: 'Checks a list of files/folders in order and falls back to the last entry.',
    definition:
      'Essential for static sites and Single Page Apps (SPAs). `try_files $uri $uri/ /index.html;` checks if the exact file exists, then a directory, and finally serves `/index.html` instead of returning a `404` for client-side routes.',
    analogy:
      'Like checking your desk, then the filing cabinet, and if you still can’t find the form, handing the visitor the general welcome brochure.',
    example: 'try_files $uri $uri/ /index.html;',
  },
  {
    id: 'upstream',
    term: 'Upstream Block',
    category: 'Routing & Proxying',
    shortDef: 'A named group of backend servers that `proxy_pass` can route to.',
    definition:
      'Defined inside `http {}`, an `upstream` lists backend server addresses, weights, health flags (`max_fails`, `fail_timeout`), and load-balancing strategies (`least_conn`, `ip_hash`).',
    analogy:
      'Like a team roster posted on the wall: instead of calling Bob by extension every time, you call "Support Team" and the next free person picks up.',
    example: 'upstream app_pool { least_conn; server 127.0.0.1:3001; }',
  },
  {
    id: 'proxy-pass',
    term: 'proxy_pass',
    category: 'Routing & Proxying',
    shortDef: 'Forwards the current HTTP request to a backend server or upstream group.',
    definition:
      'The core directive of reverse proxying. Be careful with trailing slashes: `proxy_pass http://api;` forwards the full URI (`/api/users`), while `proxy_pass http://api/;` strips the matched prefix (`/users`).',
    analogy:
      'Like transferring a phone call to another department—with or without trimming the department code off the message.',
    example: 'proxy_pass http://127.0.0.1:8080;',
  },
  {
    id: 'proxy-headers',
    term: 'Forwarded Headers (`X-Real-IP`, `X-Forwarded-For`)',
    category: 'Routing & Proxying',
    shortDef: 'HTTP headers telling your backend who the real visitor originally was.',
    definition:
      'When NGINX forwards a request, your backend sees NGINX’s own IP (`127.0.0.1`). Passing `Host`, `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto` lets the app know the real domain, client IP, and whether HTTPS was used.',
    analogy:
      'Like a mail clerk stamping the original postmark and sender’s return address onto a forwarded envelope so the recipient knows who actually wrote it.',
    example: 'proxy_set_header X-Forwarded-Proto $scheme;',
  },
  {
    id: 'websocket',
    term: 'WebSocket Upgrade',
    category: 'Routing & Proxying',
    shortDef: 'Upgrades a normal HTTP connection into a live two-way communication pipe.',
    definition:
      'Apps using chat, live dashboards, or hot reload need `proxy_http_version 1.1;` plus `Upgrade` and `Connection` headers so NGINX keeps the socket open instead of closing it like a regular HTTP/1.0 proxy request.',
    analogy:
      'Like switching from mailing postcards back and forth to opening a live walkie-talkie channel.',
    example: 'proxy_set_header Upgrade $http_upgrade;',
  },
  {
    id: 'sites-available',
    term: 'sites-available & sites-enabled',
    category: 'Configuration',
    shortDef: 'Debian/Ubuntu convention separating stored configs from active configs.',
    definition:
      'You write site configs inside `/etc/nginx/sites-available/`, then create a symlink inside `/etc/nginx/sites-enabled/` to turn a site on. Deleting the symlink disables the site without losing your config file.',
    analogy:
      'Like keeping all your recipes in a binder (`sites-available`) and pinning only tonight’s dinner on the fridge (`sites-enabled`).',
    example: 'ln -s /etc/nginx/sites-available/app /etc/nginx/sites-enabled/',
  },
  {
    id: 'include',
    term: 'include Directive',
    category: 'Configuration',
    shortDef: 'Pulls another config file or wildcard folder into the current file.',
    definition:
      'Keeps configurations clean and reusable. Common snippets like TLS ciphers, security headers, or proxy headers live in `/etc/nginx/snippets/` and get included wherever needed.',
    analogy:
      'Like copying a shared header template into twenty documents by referencing one master page.',
    example: 'include /etc/nginx/conf.d/*.conf;',
  },
  {
    id: 'graceful-reload',
    term: 'Graceful Reload (`nginx -s reload`)',
    category: 'Operations',
    shortDef: 'Applies configuration changes with zero dropped connections.',
    definition:
      'The master process validates the new config, starts fresh worker processes with the updated rules, and politely tells old workers to finish their active requests before exiting. Always run `nginx -t` first!',
    analogy:
      'Like changing shift staff at a café: the new baristas start making fresh orders while the outgoing ones finish pouring the cups already in hand.',
    example: 'sudo nginx -t && sudo nginx -s reload',
  },
  {
    id: 'config-test',
    term: 'Config Test (`nginx -t`)',
    category: 'Operations',
    shortDef: 'Syntax-checks your NGINX files without reloading or affecting live users.',
    definition:
      'Parses `nginx.conf` and every included file, verifies syntax and file permissions, and reports the exact file and line number if anything is wrong. Adding `-T` dumps the entire merged configuration.',
    analogy:
      'Like running spell-check and a dry rehearsal before stepping out on stage in front of a crowd.',
    example: 'sudo nginx -t',
  },
  {
    id: 'tls-ssl',
    term: 'TLS / SSL',
    category: 'Security & TLS',
    shortDef: 'Encryption protocol that powers HTTPS (`https://`) and protects data in transit.',
    definition:
      'TLS (Transport Layer Security, successor to SSL) encrypts traffic between browsers and NGINX so passwords, cookies, and API tokens cannot be read or tampered with on public networks.',
    analogy:
      'Like putting every letter inside a locked transparent-proof briefcase that only the true recipient has the key to open.',
    example: 'ssl_protocols TLSv1.2 TLSv1.3;',
  },
  {
    id: 'hsts',
    term: 'HSTS',
    category: 'Security & TLS',
    shortDef: 'Header telling browsers to remember to always connect over HTTPS.',
    definition:
      '`Strict-Transport-Security` instructs browsers to automatically upgrade future `http://` visits to `https://` without even sending an insecure first request. Only enable it once HTTPS works reliably everywhere.',
    analogy:
      'Like giving your browser a sticky note that says "Never take the dark alley to this address again—always use the guarded highway."',
    example: 'add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;',
  },
  {
    id: 'http2',
    term: 'HTTP/2 & HTTP/3',
    category: 'Performance & Caching',
    shortDef: 'Modern HTTP versions that send many files simultaneously over one connection.',
    definition:
      'HTTP/2 multiplexes parallel streams over a single TCP connection with header compression (HPACK). HTTP/3 uses QUIC over UDP to eliminate TCP head-of-line blocking, especially helpful on mobile networks.',
    analogy:
      'HTTP/1.1 is one single-lane bridge where cars wait in line; HTTP/2 is a wide multi-lane highway where everyone cruises side by side.',
    example: 'listen 443 ssl;\nhttp2 on;',
  },
  {
    id: 'gzip',
    term: 'gzip & Brotli Compression',
    category: 'Performance & Caching',
    shortDef: 'Shrinks text files (HTML, CSS, JS, JSON) before sending them over the network.',
    definition:
      'Compressing text responses typically cuts transfer size by 60–80%, speeding up page loads drastically. Never re-compress already-compressed binaries like PNG, JPEG, MP4, or ZIP.',
    analogy:
      'Like vacuum-sealing winter coats before packing them into a suitcase so they travel faster and take far less room.',
    example: 'gzip on;\ngzip_comp_level 5;',
  },
  {
    id: 'keepalive',
    term: 'Keepalive Connections',
    category: 'Performance & Caching',
    shortDef: 'Reuses existing TCP/TLS connections for multiple requests instead of reconnecting.',
    definition:
      'Opening a fresh TCP + TLS handshake for every CSS or API call wastes latency. Both client-side (`keepalive_timeout`) and upstream-side (`keepalive 32;` with HTTP/1.1) dramatically cut latency and CPU usage.',
    analogy:
      'Like keeping a friend on the phone for three quick questions instead of hanging up and redialing between each sentence.',
    example: 'upstream api { server 127.0.0.1:3000; keepalive 32; }',
  },
  {
    id: 'proxy-cache',
    term: 'Proxy Caching',
    category: 'Performance & Caching',
    shortDef: 'Saves backend responses temporarily so NGINX serves repeat requests instantly.',
    definition:
      'Configured with `proxy_cache_path` in `http {}` and `proxy_cache` inside a `location {}`. Returning a cached response (`X-Cache-Status: HIT`) avoids hitting slow databases or APIs altogether.',
    analogy:
      'Like a barista pre-pouring popular iced coffees during the morning rush instead of brewing each cup from scratch.',
    example: 'proxy_cache_valid 200 10m;',
  },
  {
    id: 'cache-control',
    term: 'Cache-Control & Expires',
    category: 'Performance & Caching',
    shortDef: 'Headers telling browsers and CDNs how long they may reuse a downloaded file.',
    definition:
      'Versioned assets (`app.a1b2c3.js`) can be cached for a year with `immutable`. HTML entry files usually use `no-cache` so visitors always grab the latest app version immediately.',
    analogy:
      'Like a "Best Before" date printed on groceries so your fridge (browser) knows when it’s safe to reuse vs. buy fresh.',
    example: 'add_header Cache-Control "public, max-age=31536000, immutable";',
  },
  {
    id: 'rate-limiting',
    term: 'Rate Limiting (`limit_req`)',
    category: 'Security & TLS',
    shortDef: 'Caps how many requests per second one IP address can make.',
    definition:
      'Uses the leaky-bucket algorithm to smooth spikes and stop brute-force login attempts or abusive scrapers. Combine `limit_req_zone` (in `http {}`) with `limit_req` (`burst`, `nodelay`) in `location {}`.',
    analogy:
      'Like a turnstile at a subway station that lets people through at a steady pace so the platform stays safe.',
    example: 'limit_req zone=api burst=20 nodelay;',
  },
  {
    id: 'leaky-bucket',
    term: 'Leaky Bucket Algorithm',
    category: 'Security & TLS',
    shortDef: 'Queues bursts briefly and drips requests out at a steady configured rate.',
    definition:
      'Imagine a bucket with a small hole at the bottom. Water (requests) pours in at unpredictable speeds, leaks out at a steady rate (`rate=10r/s`), and overflows (HTTP `429` or `503`) only when the bucket (`burst`) is full.',
    analogy:
      'Like a coffee funnel: even if you pour water fast, it drains smoothly at a fixed pace—only overflowing if you overfill it.',
    example: 'limit_req_zone $binary_remote_addr zone=login:10m rate=5r/m;',
  },
  {
    id: 'csp',
    term: 'Content-Security-Policy (CSP)',
    category: 'Security & TLS',
    shortDef: 'HTTP header restricting which scripts, styles, images, and frames a page may load.',
    definition:
      'CSP is a major defense against Cross-Site Scripting (XSS) attacks. By allowlisting trusted origins (`default-src \'self\'`), browsers refuse to execute injected scripts from unknown attackers.',
    analogy:
      'Like a VIP guest list at a nightclub—even if someone sneaks a flyer inside, the bouncer refuses to let unlisted guests walk in.',
    example: "add_header Content-Security-Policy \"default-src 'self'\" always;",
  },
  {
    id: 'return-vs-rewrite',
    term: 'return vs rewrite',
    category: 'Routing & Proxying',
    shortDef: '`return` stops immediately for simple redirects; `rewrite` transforms URLs via regex.',
    definition:
      'Prefer `return 301 https://$host$request_uri;` over regex `rewrite` whenever possible because `return` is faster, easier to read, and avoids subtle infinite redirect loops.',
    analogy:
      '`return` is a clear road sign ("Turn left here"). `rewrite` is an editor rewriting the address label with find-and-replace.',
    example: 'return 301 https://$host$request_uri;',
  },
  {
    id: 'status-502',
    term: '502 Bad Gateway',
    category: 'Operations',
    shortDef: 'NGINX is healthy, but it could not reach or understand your backend app.',
    definition:
      'Almost always means the upstream app is crashed, listening on the wrong port, bound to the wrong interface, or blocked by SELinux/firewall rules. Check `error.log` first—it tells you the exact reason.',
    analogy:
      'The restaurant waiter is ready and smiling, but the kitchen door is locked or the chef walked out.',
    example: 'connect() failed (111: Connection refused) while connecting to upstream',
  },
  {
    id: 'status-504',
    term: '504 Gateway Timeout',
    category: 'Operations',
    shortDef: 'The backend accepted the request but took too long to reply.',
    definition:
      'Triggered when your backend exceeds `proxy_read_timeout` (default `60s`). Common causes include slow SQL queries, deadlocks, or calling a hung external API.',
    analogy:
      'The waiter dropped your order into the kitchen, waited a full minute, and had to return empty-handed because dinner never came out.',
    example: 'proxy_read_timeout 60s;',
  },
  {
    id: 'access-log',
    term: 'access_log & error_log',
    category: 'Operations',
    shortDef: 'Text logs recording every visitor request and every server warning or error.',
    definition:
      '`access_log` tracks who requested what, status code, response size, and timing. `error_log` records config problems, crashes, upstream refusals, and permission issues—your #1 debugging tool.',
    analogy:
      '`access_log` is the front-door visitor sign-in sheet; `error_log` is the maintenance notebook where every squeaky door and tripped breaker gets written down.',
    example: 'error_log /var/log/nginx/error.log warn;',
  },
  {
    id: 'log-format',
    term: 'log_format (JSON Logging)',
    category: 'Operations',
    shortDef: 'Customizes the fields written to `access_log`, including JSON for observability tools.',
    definition:
      'Using `log_format json_logs escape=json` lets you emit structured fields like `$request_time`, `$upstream_response_time`, `$status`, and `$request_id` for effortless parsing in Loki, ELK, or `jq`.',
    analogy:
      'Switching from messy handwritten sticky notes to a neat spreadsheet where every column is searchable.',
    example: "log_format main '$remote_addr \"$request\" $status $request_time';",
  },
  {
    id: 'zero-downtime',
    term: 'Graceful Shutdown & 444 Status',
    category: 'Operations',
    shortDef: 'NGINX-specific non-standard status `444` closes abusive connections silently.',
    definition:
      'Returning `444` tells NGINX to drop the TCP connection immediately without sending headers or a body—great for saving bandwidth against bot scanners probing random `.php` or `.env` paths on unknown domains.',
    analogy:
      'Hanging up immediately on a spam robocall without even saying "goodbye."',
    example: 'return 444;',
  },
  {
    id: 'sendfile',
    term: 'sendfile & tcp_nopush',
    category: 'Performance & Caching',
    shortDef: 'Copies static files directly inside the OS kernel without bouncing through user space.',
    definition:
      '`sendfile on;` avoids extra memory copies when serving images, videos, CSS, and JS. Paired with `tcp_nopush on;`, NGINX fills network packets efficiently for maximum throughput.',
    analogy:
      'Using a direct chute from the warehouse straight onto the delivery truck instead of carrying every box through the front office first.',
    example: 'sendfile on;\ntcp_nopush on;',
  },
  {
    id: 'map-directive',
    term: 'map Directive',
    category: 'Configuration',
    shortDef: 'Creates a dynamic lookup variable inside `http {}` without slow `if` blocks.',
    definition:
      '`map` is lazily evaluated only when referenced and lets you cleanly set WebSocket `Connection` headers, CORS allowlists, redirect tables, or A/B routing rules without NGINX’s infamous "if is evil" pitfalls.',
    analogy:
      'Like a clean Excel `VLOOKUP` table instead of a messy pile of nested sticky-note rules.',
    example: 'map $http_upgrade $connection_upgrade { default upgrade; "" close; }',
  },
  {
    id: 'client-max-body-size',
    term: 'client_max_body_size',
    category: 'Configuration',
    shortDef: 'Limits the largest request/file upload body NGINX will accept (default `1m`).',
    definition:
      'If users get `413 Request Entity Too Large` when uploading images or PDFs, this directive is why. Raise it only on the specific upload `location {}` so other endpoints stay protected from giant payloads.',
    analogy:
      'Like the size slot on a drop box—set large enough for real packages, small enough to stop someone shoving a couch inside.',
    example: 'client_max_body_size 20m;',
  },
];

module.exports = glossary;
