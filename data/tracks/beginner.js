'use strict';

module.exports = {
  id: 'beginner',
  title: 'Beginner Track',
  subtitle: 'Foundations from Zero',
  description:
    'Start with zero prior server knowledge. Understand how the web works, how NGINX handles thousands of users on tiny hardware, read `nginx.conf` effortlessly, and serve fast static websites.',
  badge: 'Foundation',
  color: '#009639',
  icon: 'seed',
  lessons: [
    {
      slug: 'what-is-nginx-and-why',
      id: 'b-01',
      track: 'beginner',
      order: 1,
      title: 'What Is NGINX & How It Works',
      summary: 'Learn what a web server actually does and why NGINX handles massive traffic with tiny memory.',
      duration: '6 min',
      xp: 60,
      icon: 'compass',
      objectives: [
        'Explain in plain English what happens between typing a URL and seeing a webpage.',
        'Describe the difference between **one thread per user** and NGINX’s **event-driven** workers.',
        'Recognize the three main roles NGINX plays: web server, reverse proxy, and load balancer.',
      ],
      plainEnglish:
        'Imagine a busy coffee shop. A traditional server hires **one full barista per customer**—so if 500 people stand waiting for coffee to brew, 500 baristas stand around eating up rent (RAM). NGINX works like **one super-fast barista** taking orders, starting the espresso machine, pouring milk for customer B while customer A’s cup fills, and handing drinks out the moment they are ready. That is why NGINX handles tens of thousands of simultaneous visitors while sipping just a few megabytes of memory.',
      keyTerms: ['nginx', 'web-server', 'event-driven', 'master-process', 'worker-process'],
      sections: [
        {
          type: 'prose',
          heading: 'Three Jobs, One Lightweight Tool',
          paragraphs: [
            'When you open `https://example.com`, your browser sends a plain text request called **HTTP** asking for a page. Something on a remote computer has to listen for that request and send back HTML, CSS, images, or JSON. **NGINX** is the software sitting right at that front door.',
            'Developers love NGINX because it handles three critical roles cleanly from a single config file:',
          ],
        },
        {
          type: 'table',
          heading: 'NGINX Roles at a Glance',
          headers: ['Role', 'Plain-English Job', 'Everyday Example'],
          rows: [
            ['**Web Server**', 'Serves HTML, CSS, JS, images, and fonts directly from disk', 'Hosting a portfolio, blog, or built React/Vue SPA'],
            ['**Reverse Proxy**', 'Forwards requests privately to backend apps like Node.js, Python, or Go', 'Accepting HTTPS on port `443` and talking to `localhost:3000`'],
            ['**Load Balancer**', 'Splits incoming traffic across multiple healthy backend copies', 'Keeping an API fast and online if one server restarts'],
          ],
        },
        {
          type: 'code',
          heading: 'Checking NGINX & Watching Master + Workers',
          language: 'bash',
          caption: 'Quick check to see your installed version and running processes.',
          code: 'nginx -v\nps aux | grep nginx',
          breakdown: [
            { token: 'nginx -v', desc: 'Prints the installed NGINX version (use capital `-V` to also inspect compiled modules).' },
            { token: 'ps aux', desc: 'Lists all running processes on Linux along with user, CPU, and memory usage.' },
            { token: '| grep nginx', desc: 'Filters the long process list down to lines mentioning `nginx` so you see the **master** and **worker** rows.' },
          ],
        },
        {
          type: 'callout',
          variant: 'info',
          title: 'Why You See Both a Master and Workers',
          body: 'The single **master process** reads your config, binds privileged ports (`80`/`443`), and manages workers. The **worker processes** run as an unprivileged user (like `www-data` or `nginx`) and actually serve visitor traffic.',
        },
      ],
      proTip:
        'A single `worker_processes auto;` setting on a cheap 2-CPU cloud server can comfortably serve tens of thousands of static requests per second—usually your database or backend app becomes the bottleneck long before NGINX does.',
      dosAndDonts: {
        dos: [
          'Use NGINX at the edge in front of Node.js, Python, or Go apps in production.',
          'Remember that workers are unprivileged—keep file permissions minimal.',
          'Check `nginx -V` when you need to confirm a module like HTTP/2 or SSL is compiled in.',
        ],
        donts: [
          'Don’t assume NGINX runs your JavaScript/Python app code—it serves files or proxies to your app.',
          'Don’t expose raw development servers (`node server.js` on port `3000`) straight to the public internet.',
          'Don’t kill worker processes blindly when debugging—talk to the master with `nginx -s` signals.',
        ],
      },
      miniQuiz: {
        question: 'Why does NGINX use much less RAM under heavy traffic than a one-thread-per-request server?',
        options: [
          'It rejects every second visitor automatically',
          'It uses an event-driven loop inside a few worker processes',
          'It compresses the operating system kernel',
        ],
        answer: 1,
        explanation: 'A few lightweight worker processes handle thousands of sockets asynchronously, only spending CPU on connections that have data ready.',
      },
    },
    {
      slug: 'installing-and-cli-lifecycle',
      id: 'b-02',
      track: 'beginner',
      order: 2,
      title: 'Installing NGINX & Essential CLI Commands',
      summary: 'Install NGINX, start it cleanly, understand its key folders, and master `nginx -t` and graceful reloads.',
      duration: '7 min',
      xp: 60,
      icon: 'terminal',
      objectives: [
        'Locate NGINX’s main config file, site folders, web root, and log files on Linux.',
        'Safely validate edits using `nginx -t` before touching live users.',
        'Reload configuration with zero downtime using `nginx -s reload`.',
      ],
      plainEnglish:
        'Think of changing a live NGINX config like editing a recipe book in the middle of dinner service. You never rip out a page and shout new instructions blindly—you **proofread the draft first** (`nginx -t`), and if there are zero typos, you hand the fresh card to the next shift (`nginx -s reload`) so no customer’s meal gets dropped.',
      keyTerms: ['config-test', 'graceful-reload', 'sites-available', 'access-log'],
      sections: [
        {
          type: 'code',
          heading: 'Install, Enable & Verify on Ubuntu/Debian',
          language: 'bash',
          caption: 'The standard four-command setup on a fresh Linux server.',
          code: 'sudo apt update && sudo apt install -y nginx\nsudo systemctl enable --now nginx\nsudo systemctl status nginx\ncurl -I http://127.0.0.1',
          breakdown: [
            { token: 'apt update && apt install -y nginx', desc: 'Refreshes package lists and installs NGINX without pausing for a `[Y/n]` prompt.' },
            { token: 'systemctl enable --now nginx', desc: 'Turns on automatic startup on reboot (`enable`) and starts it immediately (`--now`).' },
            { token: 'systemctl status nginx', desc: 'Shows whether NGINX is `active (running)`, its PID, and recent startup messages.' },
            { token: 'curl -I http://127.0.0.1', desc: 'Fetches only HTTP response headers from localhost to verify NGINX answers with `200 OK`.' },
          ],
        },
        {
          type: 'table',
          heading: 'Where Everything Lives on Linux',
          headers: ['Path', 'What Lives Here'],
          rows: [
            ['`/etc/nginx/nginx.conf`', 'Main entry configuration file (global settings, `events {}`, `http {}`)'],
            ['`/etc/nginx/sites-available/`', 'All website config drafts (Debian/Ubuntu convention)'],
            ['`/etc/nginx/sites-enabled/`', 'Symlinks pointing to active sites that NGINX actually loads'],
            ['`/etc/nginx/conf.d/*.conf`', 'Drop-in active config files (standard on Alpine, Docker, RHEL)'],
            ['`/var/www/html/`', 'Default folder for public static files'],
            ['`/var/log/nginx/error.log`', 'Your #1 debugging log for failures, permissions, and upstream issues'],
          ],
        },
        {
          type: 'code',
          heading: 'The Golden Reload Habit',
          language: 'bash',
          caption: 'Chain test and reload with `&&` so a typo never disrupts live traffic.',
          code: 'sudo nginx -t && sudo nginx -s reload\nsudo nginx -T | head -n 40',
          breakdown: [
            { token: 'sudo nginx -t', desc: 'Parses every config file and checks syntax plus file permissions. Returns non-zero if anything fails.' },
            { token: '&&', desc: 'Runs the reload command **only if** `nginx -t` succeeded with zero errors.' },
            { token: 'sudo nginx -s reload', desc: 'Sends a graceful reload signal to the master process—zero dropped connections.' },
            { token: 'sudo nginx -T', desc: 'Tests **and** prints the complete merged configuration across all `include`d files.' },
          ],
        },
        {
          type: 'callout',
          variant: 'tip',
          title: 'Use `nginx -s quit` vs `nginx -s stop`',
          body: '`quit` waits politely for active requests to finish before shutting down. `stop` shuts down immediately and cuts off active downloads.',
        },
      ],
      proTip:
        'Alias `nt="sudo nginx -t && sudo nginx -s reload"` in your shell muscle memory. Running reload without `-t` first is a classic way to break production on a missing semicolon.',
      dosAndDonts: {
        dos: [
          'Always run `sudo nginx -t` before every reload.',
          'Prefer `nginx -s reload` over `systemctl restart nginx` for routine config edits.',
          'Inspect `nginx -T` when unsure which file or snippet is overriding a directive.',
        ],
        donts: [
          'Don’t edit files directly inside `sites-enabled/` as real copies—keep originals in `sites-available/`.',
          'Don’t run `nginx -s stop` on a live site when you only meant to refresh configuration.',
          'Don’t ignore warnings printed by `nginx -t` (like duplicate `server_name` or deprecated directives).',
        ],
      },
      miniQuiz: {
        question: 'What happens if you run `sudo nginx -t && sudo nginx -s reload` when there is a missing semicolon?',
        options: [
          'NGINX crashes immediately and takes down the live site',
          '`nginx -t` fails, prints the file/line error, and `reload` never runs',
          'NGINX silently ignores the broken line',
        ],
        answer: 1,
        explanation: 'Because of `&&`, the reload is skipped completely when `nginx -t` fails—your live site keeps running safely.',
      },
    },
    {
      slug: 'anatomy-of-nginx-conf',
      id: 'b-03',
      track: 'beginner',
      order: 3,
      title: 'Reading `nginx.conf` Without Confusion',
      summary: 'Master directives, semicolons, nested contexts (`main`, `events`, `http`, `server`, `location`), and inheritance.',
      duration: '8 min',
      xp: 70,
      icon: 'file-code',
      objectives: [
        'Distinguish between a **directive** (ends with `;`) and a **context** (wrapped in `{ ... }`).',
        'Trace how `main` → `events` → `http` → `server` → `location` nest inside each other.',
        'Understand how outer settings inherit into inner blocks cleanly.',
      ],
      plainEnglish:
        'An `nginx.conf` file works just like **nested Russian dolls**—or office rules. Rules pinned on the front lobby wall (`http`) apply to the whole building. Rules taped to Suite 204’s door (`server`) apply only to that company. Rules written on the kitchen fridge (`location /kitchen/`) apply only in that corner. And every single rule ends with a semicolon `;` like a full stop.',
      keyTerms: ['directive', 'context', 'main-context', 'include', 'worker-connections'],
      sections: [
        {
          type: 'code',
          heading: 'A Minimal, Clean `nginx.conf`',
          language: 'nginx',
          caption: 'Every single line you need for a real production-ready skeleton.',
          code: 'user www-data;\nworker_processes auto;\npid /run/nginx.pid;\n\nevents {\n  worker_connections 1024;\n}\n\nhttp {\n  include /etc/nginx/mime.types;\n  default_type application/octet-stream;\n\n  access_log /var/log/nginx/access.log;\n  error_log /var/log/nginx/error.log warn;\n\n  include /etc/nginx/conf.d/*.conf;\n}',
          breakdown: [
            { token: 'user www-data;', desc: 'Drops worker privileges to the low-permission `www-data` account after startup.' },
            { token: 'worker_processes auto;', desc: 'Launches one worker process per CPU core automatically.' },
            { token: 'pid /run/nginx.pid;', desc: 'Records the master process ID so `nginx -s reload` knows who to signal.' },
            { token: 'events { worker_connections 1024; }', desc: 'Limits each worker to 1,024 concurrent open sockets.' },
            { token: 'http { ... }', desc: 'Wraps all HTTP/HTTPS web server, proxy, and caching settings.' },
            { token: 'include /etc/nginx/mime.types;', desc: 'Maps extensions like `.css` and `.svg` to proper `Content-Type` headers.' },
            { token: 'default_type application/octet-stream;', desc: 'Fallback content type for unknown file extensions (browser downloads it).' },
            { token: 'include /etc/nginx/conf.d/*.conf;', desc: 'Automatically pulls in every `.conf` file from `conf.d/` so configs stay modular.' },
          ],
        },
        {
          type: 'callout',
          variant: 'warning',
          title: 'Two Rules Every Beginner Hits Once',
          body: '1. Every directive ends with `;` (blocks end with `}`, no semicolon).\n2. Comments start with `#` and run to the end of the line. If you forget a `;`, NGINX often blames the **next** line in `nginx -t`!',
        },
      ],
      proTip:
        'Keep `nginx.conf` short and boring. Put each app or domain in its own file under `sites-available/` or `conf.d/` so reviewing changes in Git stays crystal clear.',
      dosAndDonts: {
        dos: [
          'Indent every nested `{ ... }` context consistently (2 or 4 spaces).',
          'Include `mime.types` inside `http {}` so browsers execute CSS/JS properly.',
          'Split reusable snippets (TLS, proxy headers) into `/etc/nginx/snippets/` with `include`.',
        ],
        donts: [
          'Don’t put `server {}` directly at the top level—it belongs inside `http {}`.',
          'Don’t forget the semicolon after a directive parameter, even on the line before `}`.',
          'Don’t cram 15 different websites into one giant 1,000-line `nginx.conf` file.',
        ],
      },
      miniQuiz: {
        question: 'If `nginx -t` reports `unexpected "location"` on line 14, where is the bug most likely hiding?',
        options: [
          'Line 14 is definitely broken beyond repair',
          'Line 13 (or the previous directive) is probably missing a semicolon `;`',
          'You need to reinstall NGINX',
        ],
        answer: 1,
        explanation: 'Without `;`, NGINX keeps reading into the next line and only gets confused when it hits the next directive name.',
      },
    },
    {
      slug: 'serving-your-first-static-site',
      id: 'b-04',
      track: 'beginner',
      order: 4,
      title: 'Serving Your First Static Website',
      summary: 'Publish HTML, CSS, JavaScript, and images using `root`, `index`, `try_files`, and clean `404` pages.',
      duration: '7 min',
      xp: 70,
      icon: 'globe',
      objectives: [
        'Write a working `server {}` block serving files from `/var/www/mysite`.',
        'Explain the difference between `root` and `alias` with zero guesswork.',
        'Configure `try_files` so Single Page Apps never hit `404` on browser refresh.',
      ],
      plainEnglish:
        'When someone visits `mysite.com/about.html`, NGINX stitches together two pieces of text: your **`root`** folder (`/var/www/mysite`) plus the URL path (`/about.html`) to read `/var/www/mysite/about.html` straight off disk. If the file isn’t there, **`try_files`** gives you a neat backup plan—like serving `/index.html` for modern React or Vue apps.',
      keyTerms: ['server-block', 'root-vs-alias', 'try-files', 'sendfile'],
      sections: [
        {
          type: 'code',
          heading: 'Complete Static & SPA Server Block',
          language: 'nginx',
          caption: 'Works for plain HTML sites and React/Vue/vanilla SPAs.',
          code: 'server {\n  listen 80;\n  server_name mysite.local;\n\n  root /var/www/mysite;\n  index index.html;\n\n  sendfile on;\n  tcp_nopush on;\n\n  location / {\n    try_files $uri $uri/ /index.html;\n  }\n\n  error_page 404 /404.html;\n  location = /404.html {\n    internal;\n  }\n}',
          breakdown: [
            { token: 'listen 80;', desc: 'Listens for plain HTTP requests on standard port `80`.' },
            { token: 'server_name mysite.local;', desc: 'Activates this block when the request’s `Host` header is `mysite.local`.' },
            { token: 'root /var/www/mysite;', desc: 'Sets the base folder; NGINX appends the URL path to find each file.' },
            { token: 'index index.html;', desc: 'Default filename returned when someone visits a directory like `/`.' },
            { token: 'sendfile on;', desc: 'Streams static files straight inside the OS kernel for lower CPU usage.' },
            { token: 'try_files $uri $uri/ /index.html;', desc: 'Checks exact file → folder → falls back to `/index.html` (ideal for SPAs).' },
            { token: 'internal;', desc: 'Marks `/404.html` so NGINX can show it on errors, but users can’t visit `/404.html` directly.' },
          ],
        },
        {
          type: 'table',
          heading: '`root` vs `alias` Side-by-Side',
          headers: ['Directive inside `location /docs/`', 'Request URL', 'Disk Path NGINX Opens'],
          rows: [
            ['`root /srv/site;`', '`/docs/guide.html`', '`/srv/site/docs/guide.html` (appends `/docs/`)'],
            ['`alias /srv/manuals/;`', '`/docs/guide.html`', '`/srv/manuals/guide.html` (replaces `/docs/`)'],
          ],
        },
      ],
      proTip:
        'For plain multi-page static sites (not SPAs), use `try_files $uri $uri/ =404;` so broken links honestly return HTTP `404` instead of silently returning your homepage with `200 OK`.',
      dosAndDonts: {
        dos: [
          'Always match trailing slashes carefully when using `alias`.',
          'Put `root` at the `server {}` level instead of repeating it inside every `location {}`.',
          'Verify folder permissions (`755` on dirs, `644` on files) if you see `403 Forbidden`.',
        ],
        donts: [
          'Don’t serve files out of `/root/` or your personal home directory with tight permissions.',
          'Don’t forget `=404` on non-SPA static sites—returning `200` for missing pages hurts SEO.',
          'Don’t turn on `autoindex on;` unless you intentionally want visitors browsing your raw folder listing.',
        ],
      },
      miniQuiz: {
        question: 'With `location /assets/ { alias /data/static/; }`, which file does NGINX read for `/assets/logo.svg`?',
        options: [
          '`/data/static/assets/logo.svg`',
          '`/data/static/logo.svg`',
          '`/assets/data/static/logo.svg`',
        ],
        answer: 1,
        explanation: '`alias` replaces the matched `/assets/` prefix with `/data/static/`, reading `/data/static/logo.svg`.',
      },
    },
    {
      slug: 'server-blocks-multiple-domains',
      id: 'b-05',
      track: 'beginner',
      order: 5,
      title: 'Server Blocks: Hosting Multiple Websites',
      summary: 'Run 10 completely separate domains on a single server using `server_name`, `default_server`, and clean redirects.',
      duration: '7 min',
      xp: 70,
      icon: 'layers',
      objectives: [
        'Explain how NGINX chooses the right `server {}` block using the HTTP `Host` header.',
        'Configure a safe `default_server` block that drops unknown domains.',
        'Redirect `www.example.com` permanently to `example.com` with `return 301`.',
      ],
      plainEnglish:
        'A single apartment building shares **one street address** (your server’s IP address), yet delivers letters accurately to 20 different tenants because every envelope has a **name on it** (the HTTP `Host` header). NGINX’s `server {}` blocks are those labeled mailboxes—and `default_server` is the slot for junk mail addressed to nobody.',
      keyTerms: ['server-block', 'server-name', 'default-server', 'zero-downtime'],
      sections: [
        {
          type: 'code',
          heading: 'Catch-All Drop + Canonical Domain Redirect + Main Site',
          language: 'nginx',
          caption: 'A clean three-block pattern used across real production servers.',
          code: 'server {\n  listen 80 default_server;\n  server_name _;\n  return 444;\n}\n\nserver {\n  listen 80;\n  server_name www.example.com;\n  return 301 http://example.com$request_uri;\n}\n\nserver {\n  listen 80;\n  server_name example.com;\n  root /var/www/example;\n}',
          breakdown: [
            { token: 'default_server', desc: 'Handles requests whose `Host` header matches no other block (like raw IP scans).' },
            { token: 'server_name _;', desc: 'A harmless placeholder name that never matches a real domain name.' },
            { token: 'return 444;', desc: 'NGINX-only status that closes the TCP connection silently with zero bytes sent.' },
            { token: 'return 301 http://example.com$request_uri;', desc: 'Permanently redirects `www` to apex while keeping the exact path and query string.' },
          ],
        },
        {
          type: 'table',
          heading: '`server_name` Matching Priority',
          headers: ['Priority', 'Pattern Example', 'Matches'],
          rows: [
            ['1st', '`app.example.com`', 'Exact domain match (always wins)'],
            ['2nd', '`*.example.com`', 'Leading wildcard (longest match wins)'],
            ['3rd', '`example.*`', 'Trailing wildcard'],
            ['4th', '`~^(?<user>.+)\\.example\\.com$`', 'Regex match (top-to-bottom order)'],
            ['Fallback', '`default_server`', 'Anything unmatched'],
          ],
        },
      ],
      proTip:
        'Test a brand-new `server_name` before changing DNS by running `curl -sI -H "Host: example.com" http://127.0.0.1/`. You can verify every rule safely in seconds.',
      dosAndDonts: {
        dos: [
          'Always define one explicit `default_server` returning `444` or `404`.',
          'Pick one canonical domain (apex or `www`) and `301`-redirect the other.',
          'Preserve `$request_uri` on redirects so deep links and query strings stay intact.',
        ],
        donts: [
          'Don’t mark two `server {}` blocks on the same port as `default_server`—`nginx -t` will fail.',
          'Don’t duplicate identical config files for `www` and non-`www`—redirect one to the other.',
          'Don’t rely on server block order in files; NGINX matches `server_name` priority rules.',
        ],
      },
      miniQuiz: {
        question: 'If a visitor requests `http://203.0.113.10/` by raw IP and no `server_name` matches, which block handles it?',
        options: [
          'The alphabetically last `.conf` file',
          'The block marked `default_server` (or the first loaded block if none is marked)',
          'NGINX crashes with a fatal error',
        ],
        answer: 1,
        explanation: 'Without an explicit `default_server`, NGINX silently sends unknown requests to whichever `server {}` happened to load first!',
      },
    },
    {
      slug: 'understanding-logs-and-status-codes',
      id: 'b-06',
      track: 'beginner',
      order: 6,
      title: 'Reading Access Logs, Error Logs & Status Codes',
      summary: 'Turn confusing log lines and scary HTTP numbers (`403`, `404`, `502`, `504`) into instant answers.',
      duration: '6 min',
      xp: 60,
      icon: 'activity',
      objectives: [
        'Explain the difference between `access_log` and `error_log`.',
        'Decode every field in a standard NGINX access log line.',
        'Map common HTTP status codes (`200`, `301`, `403`, `404`, `413`, `429`, `502`, `504`) straight to root causes.',
      ],
      plainEnglish:
        '`access_log` is a **guestbook at the front desk** showing everyone who walked in, what they asked for, and whether they left happy. `error_log` is the **maintenance notebook** where the staff writes down every jammed door, missing key, or broken kitchen appliance. Whenever something goes wrong, open the maintenance notebook first!',
      keyTerms: ['access-log', 'status-502', 'status-504', 'client-max-body-size'],
      sections: [
        {
          type: 'code',
          heading: 'Inspecting Logs Live in the Terminal',
          language: 'bash',
          caption: 'The two fastest log commands for day-to-day debugging.',
          code: 'sudo tail -f /var/log/nginx/error.log\nsudo tail -n 30 /var/log/nginx/access.log',
          breakdown: [
            { token: 'tail -f', desc: 'Follows the file in real time so new error lines appear the instant you refresh your browser.' },
            { token: 'tail -n 30', desc: 'Prints only the last 30 lines so huge multi-gigabyte logs don’t flood your screen.' },
          ],
        },
        {
          type: 'table',
          heading: 'Quick HTTP Status Decoder',
          headers: ['Status', 'Plain Meaning', 'First Thing to Check'],
          rows: [
            ['`200`', 'OK — everything worked', 'Normal response'],
            ['`301` / `302`', 'Permanent / temporary redirect', 'Check `Location` header for redirect loops'],
            ['`403`', 'Forbidden — found, but denied', 'File permissions, `deny all`, or missing `index.html`'],
            ['`404`', 'Not Found — path doesn’t exist', '`root` vs `alias` path and `try_files`'],
            ['`413`', 'Payload Too Large', 'Raise `client_max_body_size` on upload route'],
            ['`429`', 'Too Many Requests', 'Client hit `limit_req` rate limit'],
            ['`502`', 'Bad Gateway', 'Backend app stopped, wrong port, or crashed (`error.log`!)'],
            ['`504`', 'Gateway Timeout', 'Backend took longer than `proxy_read_timeout`'],
          ],
        },
      ],
      proTip:
        'Add `access_log off;` inside noisy health-check locations like `location = /healthz` so automated Kubernetes or Docker probes don’t bury real visitor traffic in gigabytes of logs.',
      dosAndDonts: {
        dos: [
          'Always check `error.log` before guessing why a `502` or `403` happened.',
          'Keep `error_log` level at `warn` or `error` in production (use `debug` only temporarily).',
          'Rotate logs with `logrotate` and signal `nginx -s reopen` so disks never fill up.',
        ],
        donts: [
          'Don’t leave `error_log` at `debug` level permanently—it generates massive disk writes.',
          'Don’t open a 5 GB log file in a plain text editor—use `tail`, `grep`, or `less`.',
          'Don’t delete active log files with `rm` without reopening logs (disk space stays held!).',
        ],
      },
      miniQuiz: {
        question: 'Users suddenly see `413 Request Entity Too Large` when uploading a 4 MB profile photo. What is the fix?',
        options: [
          'Increase `client_max_body_size` (NGINX defaults to `1m`)',
          'Turn off `gzip`',
          'Change `worker_processes` to `4`',
        ],
        answer: 0,
        explanation: 'NGINX rejects request bodies larger than `1m` by default until you increase `client_max_body_size`.',
      },
    },
    {
      slug: 'mime-types-compression-basics',
      id: 'b-07',
      track: 'beginner',
      order: 7,
      title: 'MIME Types & Fast Gzip Compression',
      summary: 'Make sure browsers render CSS/JS correctly and shrink text responses by 60–80% with gzip.',
      duration: '6 min',
      xp: 60,
      icon: 'zap',
      objectives: [
        'Explain why missing `mime.types` breaks CSS and JavaScript in browsers.',
        'Enable safe, high-speed `gzip` compression for text assets only.',
        'Verify compression headers directly with `curl`.',
      ],
      plainEnglish:
        'A **MIME type** is the label printed on the outside of a shipping box: "FRAGILE: CSS Stylesheet" or "JSON Data". Without that label, browsers refuse to run your stylesheet! And **gzip** is a vacuum-seal bag: it squeezes bulky text files (HTML, CSS, JS, JSON) down to a quarter of their size so mobile users load pages dramatically faster.',
      keyTerms: ['gzip', 'cache-control'],
      sections: [
        {
          type: 'code',
          heading: 'Safe, Fast Gzip Configuration',
          language: 'nginx',
          caption: 'Drop this inside `http {}` (or `server {}`) for instant page-speed wins.',
          code: 'gzip on;\ngzip_vary on;\ngzip_proxied any;\ngzip_comp_level 5;\ngzip_min_length 1024;\ngzip_types\n  text/plain\n  text/css\n  text/xml\n  application/json\n  application/javascript\n  application/xml\n  image/svg+xml;',
          breakdown: [
            { token: 'gzip on;', desc: 'Enables gzip compression (`text/html` is always compressed automatically).' },
            { token: 'gzip_vary on;', desc: 'Adds `Vary: Accept-Encoding` so CDNs/caches don’t mix compressed and uncompressed replies.' },
            { token: 'gzip_proxied any;', desc: 'Also compresses responses coming back from upstream reverse-proxy backends.' },
            { token: 'gzip_comp_level 5;', desc: 'Sweet spot between tiny file size and low CPU usage (level 9 barely shrinks more).' },
            { token: 'gzip_min_length 1024;', desc: 'Skips tiny files under 1 KB where gzip headers cost more than they save.' },
            { token: 'gzip_types ...;', desc: 'Lists text formats to compress—explicitly skips PNG, JPEG, MP4, and ZIP.' },
          ],
        },
        {
          type: 'code',
          heading: 'Verify Compression with `curl`',
          language: 'bash',
          caption: 'Confirm NGINX returns `Content-Encoding: gzip`.',
          code: 'curl -sI -H "Accept-Encoding: gzip" http://127.0.0.1/styles.css | grep -iE "content-(type|encoding)"',
          breakdown: [
            { token: '-H "Accept-Encoding: gzip"', desc: 'Pretends to be a browser that supports gzip compression.' },
            { token: 'grep -iE "content-(type|encoding)"', desc: 'Checks both the MIME type (`text/css`) and compression header (`gzip`).' },
          ],
        },
      ],
      proTip:
        'If your site gets lots of static traffic, build `.gz` or `.br` files ahead of time during CI and enable `gzip_static on;`—NGINX sends pre-compressed bytes straight from disk with zero CPU cost.',
      dosAndDonts: {
        dos: [
          'Always include `gzip_vary on;` for correct proxy/CDN caching.',
          'Compress SVG (`image/svg+xml`)—SVGs are XML text and shrink hugely!',
          'Use compression level `4`–`6` for live dynamic compression.',
        ],
        donts: [
          'Don’t add `image/png`, `image/jpeg`, or `video/mp4` to `gzip_types`—they are already compressed.',
          'Don’t crank `gzip_comp_level` to `9` unless you enjoy spiking CPU for a 1% gain.',
          'Don’t forget `include /etc/nginx/mime.types;` when writing a custom `nginx.conf`.',
        ],
      },
      miniQuiz: {
        question: 'Why does `gzip_min_length 1024;` help performance?',
        options: [
          'Files smaller than 1 KB are not worth CPU time because headers can erase any savings',
          'Gzip cannot compress files smaller than 1 KB',
          'It limits uploads to 1 KB',
        ],
        answer: 0,
        explanation: 'Tiny payloads compress poorly and still pay CPU + framing overhead, so skipping under 1 KB is cleaner and faster.',
      },
    },
    {
      slug: 'troubleshooting-permissions-and-basics',
      id: 'b-08',
      track: 'beginner',
      order: 8,
      title: 'Beginner Troubleshooting Playbook',
      summary: 'Follow a calm 5-step checklist to fix port conflicts, `403 Forbidden`, broken reloads, and permission errors fast.',
      duration: '7 min',
      xp: 80,
      icon: 'wrench',
      objectives: [
        'Run a repeatable 5-step diagnostic flow instead of random trial-and-error.',
        'Fix `Address already in use` when port `80` is occupied by Apache or another service.',
        'Solve `403 Forbidden` file and parent-directory permission issues cleanly.',
      ],
      plainEnglish:
        'When a car won’t start, a good mechanic doesn’t randomly swap the tires—they check **battery → starter → fuel** in order. With NGINX, 95% of beginner bugs vanish in 60 seconds when you check **`nginx -t` → running status → port `80`/`443` → `error.log` → file permissions** in that exact order.',
      keyTerms: ['config-test', 'access-log', 'worker-process', 'status-502'],
      sections: [
        {
          type: 'code',
          heading: 'The 5-Step Diagnostic Checklist',
          language: 'bash',
          caption: 'Run these from top to bottom whenever NGINX misbehaves.',
          code: 'sudo nginx -t\nsudo systemctl status nginx --no-pager\nsudo ss -tlnp | grep -E ":80|:443"\nsudo tail -n 20 /var/log/nginx/error.log\nnamei -l /var/www/mysite/index.html',
          breakdown: [
            { token: 'sudo nginx -t', desc: 'Step 1: Rules out typos, missing semicolons, and broken `include` paths.' },
            { token: 'systemctl status nginx', desc: 'Step 2: Confirms the master process is actually running.' },
            { token: 'ss -tlnp | grep -E ":80|:443"', desc: 'Step 3: Shows which program owns ports `80`/`443` (spots stray Apache or Docker containers).' },
            { token: 'tail -n 20 .../error.log', desc: 'Step 4: Reveals the exact failure reason recorded by NGINX.' },
            { token: 'namei -l /var/www/...', desc: 'Step 5: Prints permissions of **every parent folder** so a single locked folder jumps out.' },
          ],
        },
        {
          type: 'callout',
          variant: 'info',
          title: 'The Sneaky Parent-Folder Permission Trap',
          body: 'Even if `index.html` is readable (`644`), the NGINX worker user needs **execute (`+x`)** permission on *every* parent folder above it to traverse inside. That’s why `namei -l` is pure magic.',
        },
      ],
      proTip:
        'Keep files owned by your deploy user and readable by the web group (`chmod 755` for directories, `644` for files)—never reach for `chmod 777`!',
      dosAndDonts: {
        dos: [
          'Check `ss -tlnp` when you see `bind() to 0.0.0.0:80 failed (98: Address already in use)`.',
          'Use `namei -l` to debug `Permission denied` errors on static files.',
          'Read the very **last** lines of `error.log` matching the exact timestamp of your test request.',
        ],
        donts: [
          'Don’t run `chmod -R 777` to "fix" permissions—it creates a serious security hole.',
          'Don’t guess blindly without running `nginx -t` first.',
          'Don’t change three settings at once before testing—change one, validate, verify.',
        ],
      },
      miniQuiz: {
        question: 'Which command reveals if **any** parent folder in `/var/www/app/index.html` blocks the NGINX worker user?',
        options: [
          '`namei -l /var/www/app/index.html`',
          '`nginx -v`',
          '`gzip -t /var/www/app/index.html`',
        ],
        answer: 0,
        explanation: '`namei -l` lists ownership and permission flags for every directory component along the path.',
      },
    },
    {
      slug: 'built-in-variables-explained',
      id: 'b-09',
      track: 'beginner',
      order: 9,
      title: 'Built-in Variables (`$host`, `$uri`, `$remote_addr`)',
      summary: 'Stop memorizing mystery `$` names—learn the 8 everyday NGINX variables you will see in almost every config.',
      duration: '6 min',
      xp: 60,
      icon: 'code',
      objectives: [
        'Explain what `$` variables represent inside an incoming HTTP request.',
        'Tell apart `$uri`, `$request_uri`, `$args`, and `$host` effortlessly.',
        'Use built-in variables inside redirects, headers, and logs.',
      ],
      plainEnglish:
        'When a package arrives at a warehouse, it has a **shipping label** listing *who sent it*, *what address it goes to*, and *which aisle it belongs in*. NGINX reads every incoming HTTP request and fills out those exact sticky-note labels automatically as **`$` variables**—so you can drop `$host` or `$remote_addr` anywhere in your config without typing them by hand.',
      keyTerms: ['directive', 'server-name', 'proxy-headers'],
      sections: [
        {
          type: 'table',
          heading: 'The 8 Variables You Will Use Constantly',
          headers: ['Variable', 'Example Value', 'Plain-English Meaning'],
          rows: [
            ['`$scheme`', '`https`', 'Protocol the visitor used (`http` or `https`)'],
            ['`$host`', '`example.com`', 'Domain name requested (normalized lowercase, no port)'],
            ['`$uri`', '`/docs/guide.html`', 'Clean path **without** `?query=string`'],
            ['`$request_uri`', '`/docs/guide?v=2`', 'Original full path **with** query string'],
            ['`$args`', '`v=2&tab=tls`', 'Everything after the `?` question mark'],
            ['`$remote_addr`', '`203.0.113.42`', 'IP address of the connecting client (or proxy)'],
            ['`$request_method`', '`GET` / `POST`', 'HTTP verb used by the browser or API client'],
            ['`$status`', '`200` / `404`', 'HTTP status code NGINX sent back'],
          ],
        },
        {
          type: 'code',
          heading: 'Using Variables in Redirects & Debug Headers',
          language: 'nginx',
          caption: 'A clean HTTPS redirect plus a temporary header showing how NGINX sees the request.',
          code: 'server {\n  listen 80;\n  server_name example.com;\n  return 301 https://$host$request_uri;\n}\n\nserver {\n  listen 443 ssl;\n  server_name example.com;\n  location = /whoami {\n    add_header Content-Type text/plain;\n    return 200 "IP=$remote_addr Host=$host Path=$uri\\n";\n  }\n}',
          breakdown: [
            { token: 'https://$host$request_uri', desc: 'Rebuilds the exact HTTPS URL including the original path and `?query=params`.' },
            { token: '$remote_addr', desc: 'Prints the connecting client IP address directly inside the response.' },
            { token: '$uri', desc: 'Outputs only the normalized path (here `/whoami`), stripping query parameters.' },
          ],
        },
      ],
      proTip:
        'Always use `$request_uri` (not `$uri`) inside `301` redirects—otherwise search parameters like `?utm_source=...` or `?page=3` get silently stripped off!',
      dosAndDonts: {
        dos: [
          'Use `$request_uri` in HTTP→HTTPS redirects so query strings survive intact.',
          'Check `$host` instead of `$http_host` when you want a safe normalized hostname without spoofed ports.',
          'Test how variables evaluate by exposing a temporary plain-text route on localhost.',
        ],
        donts: [
          'Don’t assume `$remote_addr` is the real user IP when sitting behind Cloudflare or a load balancer.',
          'Don’t confuse `$uri` (normalized, no query string) with `$request_uri` (raw, with query string).',
          'Don’t leave public `/debug` variable-dump endpoints running on production servers.',
        ],
      },
      miniQuiz: {
        question: 'Which variable preserves both the URL path **and** the `?page=2` query string during a redirect?',
        options: ['`$uri`', '`$request_uri`', '`$host`'],
        answer: 1,
        explanation: '`$request_uri` contains the original full URI including query parameters, whereas `$uri` strips everything from `?` onward.',
      },
    },
    {
      slug: 'custom-error-pages-and-maintenance',
      id: 'b-10',
      track: 'beginner',
      order: 10,
      title: 'Custom Error Pages & Maintenance Mode',
      summary: 'Replace harsh default NGINX error pages with friendly branded HTML and enable zero-panic `503` maintenance screens.',
      duration: '6 min',
      xp: 60,
      icon: 'alert-circle',
      objectives: [
        'Serve branded `404` and `50x` error pages without breaking HTTP status codes.',
        'Use `internal;` so visitors cannot browse error templates directly.',
        'Toggle a clean `503 Service Unavailable` maintenance mode with one flag file.',
      ],
      plainEnglish:
        'By default, when something goes wrong, NGINX hands visitors a stark white 1998-style page reading **`502 Bad Gateway`**. Custom error pages are like a polite store sign saying *"We’re restocking this shelf — back in 2 minutes!"* while still telling search engines honestly (`503`, not `200`) that the downtime is temporary.',
      keyTerms: ['location-block', 'directive', 'try-files'],
      sections: [
        {
          type: 'code',
          heading: 'Branded Error Pages + One-File Maintenance Switch',
          language: 'nginx',
          caption: 'Create `/var/www/mysite/maintenance.on` to turn maintenance mode on; delete it to reopen instantly.',
          code: 'error_page 404 /errors/404.html;\nerror_page 500 502 503 504 /errors/50x.html;\n\nlocation ^~ /errors/ {\n  internal;\n  root /var/www/mysite;\n}\n\n# Toggle maintenance mode by creating/removing one file:\nif (-f /var/www/mysite/maintenance.on) {\n  return 503;\n}\n\nerror_page 503 @maintenance;\nlocation @maintenance {\n  root /var/www/mysite;\n  add_header Retry-After 300 always;\n  try_files /errors/maintenance.html =503;\n}',
          breakdown: [
            { token: 'error_page 404 /errors/404.html;', desc: 'Shows your custom HTML while keeping the real `404` HTTP status code.' },
            { token: 'internal;', desc: 'Prevents users from opening `/errors/404.html` directly by typing it in the URL bar.' },
            { token: 'if (-f .../maintenance.on)', desc: 'One of the two completely safe uses of `if`: returning a status code directly.' },
            { token: 'location @maintenance', desc: 'A **named location** reachable only internally via `error_page`, never by public URL.' },
            { token: 'Retry-After 300 always;', desc: 'Tells browsers and Googlebot politely to check back in 300 seconds (5 minutes).' },
          ],
        },
      ],
      proTip:
        'Always inline your CSS inside `maintenance.html` and `50x.html` so the page still looks gorgeous even if your static asset CDN or backend is down.',
      dosAndDonts: {
        dos: [
          'Keep maintenance mode returning `503` (never `200`) so search engines don’t index the "Be Right Back" page.',
          'Mark error-page locations with `internal;` so they stay hidden from direct URL hits.',
          'Add `Retry-After` on planned `503` maintenance windows.',
        ],
        donts: [
          'Don’t reference external CSS or backend APIs inside your `50x` fallback page.',
          'Don’t forget to allow `/healthz` or your office IP during maintenance if you need to test the live upgrade.',
          'Don’t use `error_page 404 =200 /404.html;` unless you intentionally want soft-404 SEO problems.',
        ],
      },
      miniQuiz: {
        question: 'Which HTTP status code should your site return during planned maintenance so Google doesn’t replace your homepage with "Down for Maintenance"?',
        options: ['`200 OK`', '`503 Service Unavailable`', '`301 Moved Permanently`'],
        answer: 1,
        explanation: '`503` plus `Retry-After` tells search engines the outage is temporary and preserves your rankings.',
      },
    },
    {
      slug: 'safe-file-downloads-and-autoindex',
      id: 'b-11',
      track: 'beginner',
      order: 11,
      title: 'Safe File Downloads & Controlled `autoindex`',
      summary: 'Serve PDFs, ZIPs, and shared team folders intentionally with `autoindex`, clean sizes, and forced downloads.',
      duration: '6 min',
      xp: 60,
      icon: 'download',
      objectives: [
        'Enable clean directory listings ONLY on dedicated public download folders.',
        'Format file sizes cleanly (`autoindex_exact_size off;`) and timestamps in local time.',
        'Force browsers to save files instead of previewing them using `Content-Disposition`.',
      ],
      plainEnglish:
        'Normally, leaving directory listing (`autoindex on;`) turned on across a whole website is like leaving your **filing cabinet unlocked** in the lobby. Used carefully on *one* dedicated `/downloads/` folder, though, it becomes a lightning-fast, zero-database file shelf for sharing installers, public PDFs, or release archives!',
      keyTerms: ['root-vs-alias', 'location-block'],
      sections: [
        {
          type: 'code',
          heading: 'Controlled Public Downloads Folder',
          language: 'nginx',
          caption: 'Keeps directory listing strictly off everywhere except `/downloads/`.',
          code: 'autoindex off;\n\nlocation /downloads/ {\n  alias /srv/public-files/;\n  autoindex on;\n  autoindex_exact_size off;\n  autoindex_localtime on;\n  charset utf-8;\n\n  location ~* \\.(?:zip|tar\\.gz|pdf)$ {\n    add_header Content-Disposition "attachment";\n  }\n}',
          breakdown: [
            { token: 'autoindex off;', desc: 'Safe global default so random folders never expose their contents.' },
            { token: 'alias /srv/public-files/;', desc: 'Maps `/downloads/` cleanly to a folder completely outside your app’s source code.' },
            { token: 'autoindex_exact_size off;', desc: 'Shows friendly sizes (`14M`, `320K`) instead of raw byte counts like `14680064`.' },
            { token: 'autoindex_localtime on;', desc: 'Displays server local time instead of UTC if preferred.' },
            { token: 'Content-Disposition "attachment"', desc: 'Prompts the browser to download the file rather than opening it inline in a tab.' },
          ],
        },
      ],
      proTip:
        'Store downloadable binaries in a dedicated directory like `/srv/public-files/`—never point `autoindex on;` at your app root where `.env`, backups, or config files might accidentally land!',
      dosAndDonts: {
        dos: [
          'Keep `autoindex off;` globally and enable it only inside one scoped `location`.',
          'Set `charset utf-8;` so international filenames render properly.',
          'Disable dotfiles (`location ~ /\\.(?!well-known) { deny all; }`) even inside download folders.',
        ],
        donts: [
          'Don’t turn on `autoindex on;` at `server {}` or `location /` on a production site.',
          'Don’t store private customer invoices inside an unauthenticated public downloads folder.',
          'Don’t forget trailing slashes on both `location /downloads/` and `alias /srv/public-files/;`.',
        ],
      },
      miniQuiz: {
        question: 'Which header tells a browser to **save** a PDF or ZIP straight to disk instead of opening it inside a browser tab?',
        options: [
          '`Content-Disposition: attachment`',
          '`X-Download-Mode: save`',
          '`Cache-Control: immutable`',
        ],
        answer: 0,
        explanation: 'Setting `Content-Disposition "attachment";` triggers a file download dialog instead of inline preview.',
      },
    },
    {
      slug: 'modular-configs-with-include-snippets',
      id: 'b-12',
      track: 'beginner',
      order: 12,
      title: 'Clean, Reusable Configs with `include` & Snippets',
      summary: 'Stop copying and pasting 30 identical lines into every site file—organize NGINX like a clean codebase.',
      duration: '6 min',
      xp: 70,
      icon: 'folder-tree',
      objectives: [
        'Organize site configs, global drop-ins, and shared snippets cleanly.',
        'Extract repeated TLS, proxy, and security headers into `/etc/nginx/snippets/`.',
        'Inspect the final merged config effortlessly using `nginx -T`.',
      ],
      plainEnglish:
        'Copy-pasting the same 10 security headers into 12 different website files means the day you want to tweak one header, you have to edit **12 files** and hope you didn’t miss one. NGINX’s **`include`** directive works like a **shared template**: write the rules once in a tiny snippet file, and every site pulls them in automatically.',
      keyTerms: ['include', 'sites-available', 'config-test'],
      sections: [
        {
          type: 'code',
          heading: 'Reusable Snippet + Clean Site Config',
          language: 'nginx',
          caption: 'One shared file powers every domain on your server.',
          code: '# /etc/nginx/snippets/proxy-params.conf\nproxy_http_version 1.1;\nproxy_set_header Host $host;\nproxy_set_header X-Real-IP $remote_addr;\nproxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\nproxy_set_header X-Forwarded-Proto $scheme;\n\n# /etc/nginx/sites-available/api.example.com\nserver {\n  listen 80;\n  server_name api.example.com;\n\n  location / {\n    include /etc/nginx/snippets/proxy-params.conf;\n    proxy_pass http://127.0.0.1:3000;\n  }\n}',
          breakdown: [
            { token: '/etc/nginx/snippets/*.conf', desc: 'Conventional folder holding tiny reusable directive groups (never full `server {}` blocks).' },
            { token: 'include /etc/nginx/snippets/proxy-params.conf;', desc: 'Literally pastes those 5 header lines right here when NGINX reads the config.' },
            { token: 'nginx -T', desc: 'Dumps the merged result so you can double-check every included file in one view.' },
          ],
        },
        {
          type: 'callout',
          variant: 'tip',
          title: 'Context Matters for Snippets!',
          body: 'An `include`d file is valid **only** if its directives are legal in the exact context where you include it (`http {}`, `server {}`, or `location {}`). Name snippets clearly (e.g. `tls-modern.conf` for `server`, `proxy-params.conf` for `location`).',
        },
      ],
      proTip:
        'Use `include /etc/nginx/conf.d/*.conf;` with numbered prefixes (`00-logging.conf`, `01-limits.conf`, `10-app.conf`) when load order helps humans read your configuration at a glance.',
      dosAndDonts: {
        dos: [
          'Put repeated proxy headers, security headers, and TLS settings into `/etc/nginx/snippets/`.',
          'Run `sudo nginx -T` whenever debugging which file contributed a directive.',
          'Keep `/etc/nginx/` tracked in Git so every snippet edit is auditable and reversible.',
        ],
        donts: [
          'Don’t leave stale backup files like `mysite-old.conf` inside `conf.d/` — the `*.conf` glob loads them automatically!',
          'Don’t nest `include` calls 5 layers deep—keep structure simple and flat.',
          'Don’t edit `snippets/` without re-running `nginx -t` across **all** sites that depend on it.',
        ],
      },
      miniQuiz: {
        question: 'Which command lets you view the final **merged** configuration across every `include`d file and snippet?',
        options: ['`nginx -T`', '`nginx -v`', '`nginx -s reopen`'],
        answer: 0,
        explanation: '`nginx -T` both validates syntax and prints every loaded file in full order.',
      },
    },
  ],
  commonMistakes: [
    {
      title: 'Forgetting the trailing semicolon (`;`)',
      cause: 'Every simple directive ends with `;`. Missing one makes `nginx -t` complain about the **next** line.',
      fix: 'Look one line **above** the reported error line and add the missing `;`.',
    },
    {
      title: 'Editing files in `sites-enabled/` as duplicates',
      cause: 'Copying instead of symlinking causes two configs to drift out of sync.',
      fix: 'Keep the real file in `/etc/nginx/sites-available/` and create a symlink with `ln -s`.',
    },
    {
      title: 'Forgetting `include /etc/nginx/mime.types;`',
      cause: 'Without MIME mappings, browsers receive `.css` and `.js` as `application/octet-stream` and ignore styles.',
      fix: 'Include `/etc/nginx/mime.types;` inside `http {}` in your main `nginx.conf`.',
    },
    {
      title: 'Using `chmod 777` for `403 Forbidden`',
      cause: 'Grants anyone on the system write access to your website files.',
      fix: 'Use `chmod 755` on directories, `644` on files, and inspect traversal with `namei -l`.',
    },
  ],
  interviewQA: [
    {
      q: 'What is the difference between NGINX’s master process and worker processes?',
      a: 'The **master process** reads/validates config, opens privileged ports (`80`/`443`), manages logs, and coordinates zero-downtime reloads. **Worker processes** run unprivileged and handle real client traffic using an event-driven loop.',
    },
    {
      q: 'Why is NGINX faster and lighter than process-per-connection servers under high concurrency?',
      a: 'Each worker uses non-blocking asynchronous I/O (`epoll`/`kqueue`) to juggle thousands of sockets in a single thread, avoiding heavy per-connection memory and context-switching overhead.',
    },
    {
      q: 'How do `root` and `alias` differ inside a `location` block?',
      a: '`root` **appends** the entire request URI to the path. `alias` **replaces** the matched `location` prefix with the given directory path.',
    },
    {
      q: 'What is the difference between `nginx -s reload` and `nginx -s restart`?',
      a: '`reload` validates the new config, spawns updated workers, and drains old workers gracefully with zero dropped connections. `restart` stops and starts the service completely, dropping active requests.',
    },
  ],
};
