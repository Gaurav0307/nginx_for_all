<div align="center">

<img src="./assets/banner.svg" alt="NGINX for All Banner" width="100%" />

# NGINX for All

**A mobile-first, 100% offline-capable Progressive Web App to master NGINX from Beginner → Intermediate → Advanced — with zero confusion.**

![Version](https://img.shields.io/badge/Version-v1.1.1-009639?style=for-the-badge)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-009639?style=for-the-badge&logo=node.js&logoColor=white)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-10b981?style=for-the-badge)
![PWA Offline](https://img.shields.io/badge/PWA-100%25%20Offline-0d9488?style=for-the-badge)
![Docker Ready](https://img.shields.io/badge/Docker-Hardened%20Alpine-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-10%2F10%20Passing-7c3aed?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)

</div>

---

## Why NGINX for All?

Most server docs throw jargon like `upstream`, `try_files`, `^~`, and `limit_req_zone` at beginners with zero context. **NGINX for All** teaches every concept like a friendly senior engineer sitting next to you: plain-English analogies first, tappable glossary terms inline, line-by-line breakdowns underneath every single code block, and safe interactive tools right in your browser.

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>🧠 Zero-Jargon Pedagogy</h3>
      <p>Every one of the 36 lessons opens with a warm <strong>In Plain English</strong> analogy, 3 clear objectives, clickable glossary pills, and a quick comprehension check.</p>
    </td>
    <td width="33%" valign="top">
      <h3>🔍 Interactive Code Breakdowns</h3>
      <p>Zero-dependency NGINX &amp; bash syntax highlighting with clickable line-to-explanation linking underneath every single code block.</p>
    </td>
    <td width="33%" valign="top">
      <h3>💻 Safe CLI Playground</h3>
      <p>Practice <code>nginx -t</code>, edit live <code>default.conf</code>, test proxy caching, and solve bugs across <strong>9 XP labs</strong> and <strong>3 real debugging scenarios</strong>.</p>
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <h3>🛠️ 4-Tool Config Studio</h3>
      <p>Generate shareable configs (<code>#cfg=</code>), lint for real NGINX gotchas, explore <strong>3 interactive visualizers</strong>, and compose copy-ready commands.</p>
    </td>
    <td width="33%" valign="top">
      <h3>📴 100% Offline PWA</h3>
      <p>Zero external CDNs, fonts, or analytics. Service worker precaches the entire app shell and every <code>/api/*</code> endpoint so it works on flights and subways.</p>
    </td>
    <td width="33%" valign="top">
      <h3>🐳 Hardened Container</h3>
      <p>Zero runtime dependencies on minimal Alpine Linux, non-root user, read-only filesystem, <code>cap_drop: ALL</code>, <code>no-new-privileges</code>, and health checks.</p>
    </td>
  </tr>
</table>

---

## Learning Roadmap

<img src="./assets/roadmap.svg" alt="NGINX Learning Roadmap" width="100%" />

<details>
<summary><strong>🌱 Beginner Track — 12 Lessons (Foundations from Zero)</strong></summary>

| # | Lesson | Core Focus |
|:-:|:-------|:-----------|
| 1 | What Is NGINX & How It Works | Event-driven architecture, master vs worker processes |
| 2 | Installing NGINX & Essential CLI Commands | Folders, `nginx -t`, `nginx -s reload`, `systemctl` |
| 3 | Reading `nginx.conf` Without Confusion | Directives, semicolons, nested contexts, `include` |
| 4 | Serving Your First Static Website | `root` vs `alias`, `try_files`, custom `404` |
| 5 | Server Blocks: Hosting Multiple Websites | `server_name` priority, `default_server`, `444` drop |
| 6 | Reading Access Logs, Error Logs & Status Codes | `403`, `404`, `413`, `429`, `502`, `504` decoder |
| 7 | MIME Types & Fast Gzip Compression | `mime.types`, `gzip_types`, `curl` checks |
| 8 | Beginner Troubleshooting Playbook | 5-step triage flow, `ss -tlnp`, `namei -l` |
| 9 | Built-in Variables (`$host`, `$uri`, `$remote_addr`) | Request variables in redirects, headers, and logs |
| 10 | Custom Error Pages & Maintenance Mode | `error_page`, `internal`, `503` + `Retry-After` |
| 11 | Safe File Downloads & Controlled `autoindex` | Scoped listings, `Content-Disposition: attachment` |
| 12 | Clean, Reusable Configs with `include` & Snippets | Modular `snippets/`, `conf.d/`, `nginx -T` |

*Includes 4 collapsible Common Mistakes + 4 Interview Prep Q&A.*
</details>

<details>
<summary><strong>🔀 Intermediate Track — 12 Lessons (Routing, Proxying & HTTPS)</strong></summary>

| # | Lesson | Core Focus |
|:-:|:-------|:-----------|
| 1 | Location Block Matching Priority | Exact `=`, prefix `^~`, regex `~`/`~*`, fallback |
| 2 | Reverse Proxying Backend Apps | `proxy_pass` trailing slash trap, forwarded headers |
| 3 | WebSockets & Server-Sent Events (SSE) | `map` upgrade header, `proxy_buffering off;` |
| 4 | Load Balancing with `upstream` Blocks | `least_conn`, weights, `max_fails`, `backup` |
| 5 | HTTPS, Modern TLS & HTTP/2 | TLS 1.2/1.3, `http2 on;`, Certbot renewal |
| 6 | Security Headers & Hardening Basics | `HSTS`, `CSP`, dotfile blocking, `add_header` trap |
| 7 | Clean Redirects: `return` vs `rewrite` | `301`/`302`/`307`/`308` cleanly without loops |
| 8 | Browser Caching & Immutable Assets | `no-cache` HTML vs `immutable` versioned bundles |
| 9 | CORS & Preflight (`OPTIONS`) Requests | Allowlist `map`, `204` preflight, `Vary: Origin` |
| 10 | Large File Uploads & Proxy Buffering | Scoped `client_max_body_size`, `proxy_request_buffering off;` |
| 11 | Subdomains vs Subpaths for Frontend + API | Same-origin `/api/` vs `api.example.com` tradeoffs |
| 12 | Staging Protection: Basic Auth & IP Allowlists | `htpasswd`, `allow`/`deny` ordering, `satisfy all` |

*Includes 4 collapsible Common Mistakes + 4 Interview Prep Q&A.*
</details>

<details>
<summary><strong>⚡ Advanced Track — 12 Lessons (Caching, Security & Scale)</strong></summary>

| # | Lesson | Core Focus |
|:-:|:-------|:-----------|
| 1 | Proxy Caching & Stale-While-Error | `proxy_cache_lock`, `X-Cache-Status`, stale fallback |
| 2 | Rate Limiting & Connection Controls | Leaky bucket, `$binary_remote_addr`, `429`, `burst` |
| 3 | Worker, Keepalive & Kernel Tuning | `worker_rlimit_nofile`, proxy socket math, `open_file_cache` |
| 4 | Clean Logic with `map` | Avoiding "if is evil", dynamic CORS allowlists |
| 5 | Structured JSON Logs & Latency Debugging | `$request_id`, `$request_time` vs `$upstream_response_time` |
| 6 | Zero-Trust Edge Hardening | `ssl_reject_handshake`, `allow`/`deny`, `limit_except` |
| 7 | Running NGINX in Docker & Read-Only Containers | `daemon off;`, stdout logs, dynamic `resolver` |
| 8 | Senior Debugging & Zero-Downtime Operations | `--resolve`, backend isolation, go-live checklist |
| 9 | gRPC Proxying & HTTP/3 (QUIC) at the Edge | UDP `443`, `Alt-Svc`, `grpc_pass` |
| 10 | Blue-Green & Canary Deployments | `split_clients`, sticky rollout, instant rollback |
| 11 | Mutual TLS (mTLS) for Internal APIs | Private CA, `ssl_verify_client`, `$ssl_client_s_dn` |
| 12 | Monitoring NGINX with `stub_status` & Key Metrics | Active/Reading/Writing/Waiting, `accepts` vs `handled` |

*Includes 4 collapsible Common Mistakes + 4 Interview Prep Q&A.*
</details>

---

## Interactive Tools Matrix

| Route | Tool | What You Can Do |
|:------|:-----|:----------------|
| `/sandbox` | **Interactive Playground** | Simulated NGINX CLI, live editable `default.conf`, `Tab` autocomplete, `↑`/`↓` history, `&&` chaining, **9 XP labs**, **3 debugging scenarios**, **Live State Inspector** |
| `/builder?tab=generator` | **Config Generator** | 5 presets (SPA, Static, Proxy, WebSocket, Load Balancer), best-practice toggles, shareable URL hash, live score bar, Copy/Download/Web Share |
| `/builder?tab=linter` | **Linter & Analyzer** | Paste any config (`Ctrl+Enter`) → syntax, TLS, `add_header` override, `deny all` order, `if`, and upstream `keepalive` checks |
| `/builder?tab=visualizer` | **Visualizers (3)** | **Location Matcher**, **Rate-Limit Leaky Bucket Simulator**, and **7-Stage Request Lifecycle Flow** |
| `/builder?tab=composer` | **Command Composer** | Visual form generating `curl`, `nginx`, `certbot`, and `ss` commands with **Run in Sandbox** |
| `/projects` | **3 Capstone Projects** | Beginner static site, Intermediate HTTPS gateway, Advanced hardened VPS edge (+XP) |
| `/glossary` | **Plain-English Glossary** | 46 categorized terms with everyday analogies, searchable & printable |
| `/cheatsheet` | **Cheat Sheet** | 56 copy-ready snippets with instant in-place filtering & `@media print` PDF layout |
| `/quiz` | **Smart Quizzes** | Shuffled track quizzes, Review Missed mode, and 15-question / 10-min Timed Mock Exam |
| `/profile` | **Progress & Certificate** | Rank, XP, 7-day streak calendar, bookmarks, storage estimate, JSON backup, high-contrast code, **offline PNG `<canvas>` Certificate** |

---

## Config Hardening Before & After

```diff
 server {
-  listen 443 ssl http2;
+  listen 443 ssl;
+  http2 on;
   server_name app.example.com;

-  ssl_protocols TLSv1.1 TLSv1.2 TLSv1.3;
+  server_tokens off;
+  ssl_protocols TLSv1.2 TLSv1.3;
+  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
+  add_header X-Content-Type-Options "nosniff" always;
+  add_header X-Frame-Options "SAMEORIGIN" always;

   location /api/ {
     proxy_pass http://127.0.0.1:3000;
+    proxy_http_version 1.1;
+    proxy_set_header Host $host;
+    proxy_set_header X-Real-IP $remote_addr;
+    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
+    proxy_set_header X-Forwarded-Proto $scheme;
   }
 }
```

---

## Architecture Overview

```mermaid
flowchart LR
  Browser["Browser / Mobile PWA"] -->|"HTTPS / Localhost"| Server["server.js (Zero-Dep Node.js)"]
  Browser -.->|"Offline Requests"| SW["sw.js (Precached Shell + /api/*)"]
  Server -->|"Brotli / gzip + ETags + CSP"| Static["public/ (HTML, CSS, JS, Icons)"]
  Server -->|"JSON REST API"| Data["data/ (Tracks, Glossary, Quizzes, Projects)"]
  Browser -->|"Local Progress"| LS["localStorage + Canvas PNG Cert"]
```

---

## REST API Endpoints

| Endpoint | Description |
|:---------|:------------|
| `GET /api/health` | Service health status, version, uptime & dataset counts |
| `GET /api/curriculum` | All 3 tracks, lesson summaries, Common Mistakes & Interview Q&A |
| `GET /api/lessons` | All 36 lessons (optional `?track=beginner\|intermediate\|advanced`) |
| `GET /api/lessons/:slug` | Full lesson payload with resolved glossary terms & prev/next links |
| `GET /api/glossary` | 46 plain-English definitions (optional `?q=` and `?category=`) |
| `GET /api/cheatsheet` | 56 copy-ready snippets (optional `?q=` and `?category=`) |
| `GET /api/quizzes` | 48 quiz questions across 3 tracks (optional `?track=`) |
| `GET /api/projects` | 3 end-to-end capstone projects |
| `GET /api/search?q=...` | Full-text offline-friendly search across lessons, code, glossary, cheat sheet, projects & tools |

---

## Quick Start

### Run Locally (Node.js 20+)
```bash
npm start
# Open http://localhost:3000
```

### Run with Docker Compose (Hardened)
```bash
docker compose up --build -d
# Read-only filesystem, non-root user, cap_drop ALL, healthcheck enabled
```

### Run Checks & Tests
```bash
npm run check
npm test
docker compose config --quiet
```

---

## Project Structure

```text
nginx_for_all/
├── package.json
├── server.js                        # Zero-dep Node HTTP server (memoized br/gzip, mtimeMs cache, ETags, CSP, SPA, API)
├── Dockerfile                       # Hardened Alpine container (non-root, exec CMD, HEALTHCHECK)
├── .dockerignore
├── compose.yaml                     # init, read_only, tmpfs, cap_drop ALL, log rotation, limits
├── .github/workflows/ci.yml         # Syntax check, tests, compose validation, image build & smoke test
├── assets/                          # README retina SVGs (excluded from Docker image)
│   ├── banner.svg
│   ├── roadmap.svg
│   └── wave-footer.svg
├── scripts/
│   └── generate-icons.js            # Zero-dependency PNG generator (zlib + CRC32)
├── data/
│   ├── index.js                     # Curriculum aggregator & full-text search
│   ├── glossary.js                  # 46 plain-English terms with analogies
│   ├── cheatsheet.js                # 56 categorized snippets
│   ├── quizzes.js                   # 48 questions (16 per track)
│   ├── projects.js                  # 3 end-to-end capstone builds
│   └── tracks/
│       ├── beginner.js              # 12 lessons + Common Mistakes + Interview Q&A
│       ├── intermediate.js          # 12 lessons + Common Mistakes + Interview Q&A
│       └── advanced.js              # 12 lessons + Common Mistakes + Interview Q&A
├── public/
│   ├── index.html                   # SPA shell with pre-paint theme init
│   ├── offline.html                 # Standalone offline fallback
│   ├── manifest.json                # Web App Manifest with shortcuts
│   ├── sw.js                        # Offline-first service worker
│   ├── styles.css                   # Mobile-first light/dark/print design system
│   ├── icons/                       # icon.svg + generated 180/192/512/maskable PNGs
│   └── js/
│       ├── utils.js                 # Inline markdown, syntax highlighter, copy feedback, XP, streaks, fades
│       ├── sandbox.js               # CLI simulator, editable default.conf, 9 XP labs, 3 debug scenarios
│       ├── studio.js                # Generator (#cfg= links), smarter Linter, 3 Visualizers, Composer
│       ├── quiz.js                  # 48-question quizzes, Review Missed & timed Mock Exam
│       ├── profile.js               # Rank, streak, bookmarks, backup & dynamic Canvas PNG cert
│       └── app.js                   # SPA router (race-guarded), search kbd nav, progress bar, PWA install
└── tests/
    └── app.test.js                  # Automated node:test suite (API, pedagogy, integrity, UI modules)
```

---

## Automated Test Coverage

`npm test` uses Node’s built-in `node:test` + `node:assert/strict` (**10/10 passing**) to verify:
- All REST API endpoints, memoized Brotli & gzip compression, `ETag`/`304`, security headers, PWA manifest & `sw.js` headers, icon payloads, SPA routing, and raw/encoded path-traversal blocking.
- Full pedagogy contract on **every single lesson** (36 lessons: `objectives`, `plainEnglish`, valid `keyTerms`, code `breakdown`, `proTip`, `>= 3` Do’s & Don’ts, `miniQuiz`).
- Content integrity (zero odd backticks, zero odd `**`, zero duplicate IDs, valid quiz answers across all 48 questions).
- Client modules in isolated VMs (`utils.js` markdown/XSS escaping & single-spaced syntax highlighting, `sandbox.js` chaining/live config/`MISS → HIT`/`413` fix, `studio.js` shareable hash/smarter linter exact line numbers/leaky bucket/location matcher).
- Automated documentation sync ensuring `README.md`, `assets/banner.svg`, and `assets/roadmap.svg` match live `data.getStats()` counts.

---

<div align="center">

### Ready to master NGINX?

Run `npm start` and open **`http://localhost:3000`** — zero installs, zero tracking, 100% offline-ready.

<br />

<p>
  <a href="#why-nginx-for-all">Why NGINX for All</a> &nbsp;·&nbsp;
  <a href="#learning-roadmap">Learning Roadmap</a> &nbsp;·&nbsp;
  <a href="#interactive-tools-matrix">Interactive Tools</a> &nbsp;·&nbsp;
  <a href="#rest-api-endpoints">REST API</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#automated-test-coverage">Tests</a> &nbsp;·&nbsp;
  <a href="#nginx-for-all">Back to top ↑</a>
</p>

<p>
  <sub>
    <strong>NGINX for All</strong> · v1.1.1 · Zero-Dependency Offline PWA<br />
    Built with built-in Node.js modules, plain HTML/CSS/JS, and love for clear documentation · Released under the MIT License
  </sub>
</p>

<p>
  <sub>
    <em>Note: "NGINX" is a trademark of F5, Inc. This is an independent, community-oriented educational project.</em>
  </sub>
</p>

</div>

<img src="./assets/wave-footer.svg" alt="NGINX for All decorative footer wave" width="100%" />
