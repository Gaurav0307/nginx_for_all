'use strict';

/**
 * 3 End-to-End Capstone Projects
 */
const projects = [
  {
    id: 'proj-beginner',
    level: 'Beginner',
    track: 'beginner',
    xp: 200,
    duration: '20 min',
    title: 'Fast Static Portfolio & SPA Server',
    summary:
      'Build a clean, fast NGINX server hosting a static portfolio or React/Vue SPA with custom `404` page, clean caching headers, gzip compression, and dotfile protection.',
    architecture: 'Browser → NGINX (:80) → /var/www/portfolio (HTML/CSS/JS/SVG)',
    steps: [
      {
        title: 'Create the web root and test page',
        description: 'Prepare a clean folder owned by your user or web group, plus a custom `404.html` page.',
        code: 'sudo mkdir -p /var/www/portfolio\necho "<h1>Hello from NGINX!</h1>" | sudo tee /var/www/portfolio/index.html\necho "<h1>Page Not Found</h1>" | sudo tee /var/www/portfolio/404.html\nsudo chown -R www-data:www-data /var/www/portfolio',
      },
      {
        title: 'Write the site configuration',
        description: 'Create `/etc/nginx/sites-available/portfolio` with `try_files` SPA routing, gzip, asset caching, and hidden-file protection.',
        code: 'server {\n  listen 80;\n  server_name portfolio.local;\n\n  root /var/www/portfolio;\n  index index.html;\n\n  server_tokens off;\n\n  gzip on;\n  gzip_comp_level 5;\n  gzip_min_length 1024;\n  gzip_types text/plain text/css application/javascript application/json image/svg+xml;\n\n  location / {\n    try_files $uri $uri/ /index.html;\n  }\n\n  location ~* \\.(?:css|js|svg|png|jpg|webp|woff2)$ {\n    expires 1y;\n    add_header Cache-Control "public, max-age=31536000, immutable";\n    access_log off;\n  }\n\n  location ~ /\\.(?!well-known) {\n    deny all;\n  }\n\n  error_page 404 /404.html;\n  location = /404.html {\n    internal;\n  }\n}',
      },
      {
        title: 'Enable, validate, and reload gracefully',
        description: 'Symlink the config into `sites-enabled/`, run `nginx -t`, and reload without dropping connections.',
        code: 'sudo ln -s /etc/nginx/sites-available/portfolio /etc/nginx/sites-enabled/\nsudo nginx -t && sudo nginx -s reload',
      },
      {
        title: 'Verify routing, caching, and dotfile blocking',
        description: 'Test with `curl` to confirm SPA fallback, gzip header, and `403` on `/.env`.',
        code: 'curl -sI -H "Host: portfolio.local" http://127.0.0.1/\ncurl -sI -H "Host: portfolio.local" http://127.0.0.1/about\ncurl -sI -H "Host: portfolio.local" http://127.0.0.1/.env',
      },
    ],
  },
  {
    id: 'proj-intermediate',
    level: 'Intermediate',
    track: 'intermediate',
    xp: 350,
    duration: '35 min',
    title: 'HTTPS Reverse Proxy + WebSocket API Gateway',
    summary:
      'Put NGINX in front of a frontend static site, a Node.js REST API, and a live WebSocket endpoint with automatic HTTP→HTTPS redirects, modern TLS, and clean security headers.',
    architecture: 'Browser → NGINX (:443 TLS/HTTP2) → / (SPA) | /api/ (:3000) | /ws/ (:3001)',
    steps: [
      {
        title: 'Create reusable security & proxy snippets',
        description: 'Putting shared directives in `/etc/nginx/snippets/` prevents copy-paste mistakes and preserves `add_header` inheritance.',
        code: '# /etc/nginx/snippets/security-headers.conf\nadd_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;\nadd_header X-Content-Type-Options "nosniff" always;\nadd_header X-Frame-Options "SAMEORIGIN" always;\nadd_header Referrer-Policy "strict-origin-when-cross-origin" always;\nadd_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;',
      },
      {
        title: 'Define WebSocket connection map and HTTP redirect',
        description: 'Use `map` in `http {}` instead of fragile `if` checks, and permanently redirect all port `80` traffic to HTTPS.',
        code: 'map $http_upgrade $connection_upgrade {\n  default upgrade;\n  "" close;\n}\n\nserver {\n  listen 80;\n  server_name app.example.com;\n  return 301 https://$host$request_uri;\n}',
      },
      {
        title: 'Configure TLS server block with API & WebSocket routing',
        description: 'Route `/api/` with forwarded headers, `/ws/` with upgrade headers, and `/` to your built SPA.',
        code: 'server {\n  listen 443 ssl;\n  listen [::]:443 ssl;\n  http2 on;\n  server_name app.example.com;\n\n  ssl_certificate /etc/letsencrypt/live/app.example.com/fullchain.pem;\n  ssl_certificate_key /etc/letsencrypt/live/app.example.com/privkey.pem;\n  ssl_protocols TLSv1.2 TLSv1.3;\n  ssl_prefer_server_ciphers off;\n  ssl_session_cache shared:SSL:10m;\n  ssl_session_tickets off;\n\n  include /etc/nginx/snippets/security-headers.conf;\n  root /var/www/app;\n\n  location = /healthz {\n    access_log off;\n    return 200 "ok\\n";\n  }\n\n  location /api/ {\n    proxy_pass http://127.0.0.1:3000;\n    proxy_http_version 1.1;\n    proxy_set_header Host $host;\n    proxy_set_header X-Real-IP $remote_addr;\n    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n    proxy_set_header X-Forwarded-Proto $scheme;\n    proxy_read_timeout 30s;\n  }\n\n  location /ws/ {\n    proxy_pass http://127.0.0.1:3001;\n    proxy_http_version 1.1;\n    proxy_set_header Upgrade $http_upgrade;\n    proxy_set_header Connection $connection_upgrade;\n    proxy_read_timeout 3600s;\n  }\n\n  location / {\n    try_files $uri $uri/ /index.html;\n  }\n}',
      },
      {
        title: 'Test config, reload, and verify headers',
        description: 'Confirm TLS negotiation, HTTP/2, HSTS, and WebSocket upgrade behavior.',
        code: 'sudo nginx -t && sudo nginx -s reload\ncurl -I --http2 https://app.example.com/\ncurl -s https://app.example.com/healthz',
      },
    ],
  },
  {
    id: 'proj-advanced',
    level: 'Advanced',
    track: 'advanced',
    xp: 500,
    duration: '50 min',
    title: 'Hardened Production VPS Edge (LB + Cache + Rate Limits)',
    summary:
      'Architect a production-grade NGINX edge proxy with multi-node load balancing, upstream keepalive pooling, proxy micro-caching with stale fallback, leaky-bucket rate limiting, JSON logs, and scanner dropping.',
    architecture: 'Internet → Hardened NGINX Edge (444 drop, rate limit, cache) → Upstream Pool (node1, node2, backup)',
    steps: [
      {
        title: 'Define rate-limit zones, cache path, and JSON logging',
        description: 'Place global shared memory zones and structured JSON logging inside `http {}`.',
        code: 'limit_req_zone $binary_remote_addr zone=api_rl:10m rate=10r/s;\nlimit_req_zone $binary_remote_addr zone=login_rl:10m rate=5r/m;\nlimit_conn_zone $binary_remote_addr zone=conn_rl:10m;\nlimit_req_status 429;\n\nproxy_cache_path /var/cache/nginx/edge levels=1:2 keys_zone=edge_cache:20m max_size=1g inactive=60m use_temp_path=off;\n\nlog_format json_edge escape=json\n  \'{"time":"$time_iso8601","ip":"$remote_addr","method":"$request_method","uri":"$request_uri","status":$status,"cache":"$upstream_cache_status","rt":$request_time,"urt":"$upstream_response_time"}\';\n\nupstream api_cluster {\n  least_conn;\n  server 10.0.1.10:8080 max_fails=3 fail_timeout=15s;\n  server 10.0.1.11:8080 max_fails=3 fail_timeout=15s;\n  server 10.0.1.12:8080 backup;\n  keepalive 32;\n}',
      },
      {
        title: 'Drop unknown Host headers silently',
        description: 'Stop bots and raw IP scanners from wasting bandwidth or triggering app errors.',
        code: 'server {\n  listen 80 default_server;\n  listen 443 ssl default_server;\n  ssl_reject_handshake on;\n  server_name _;\n  return 444;\n}',
      },
      {
        title: 'Wire edge caching, rate limiting, and keepalive pooling',
        description: 'Cache public GET catalog reads with stale fallback, strictly rate-limit `/api/login`, and keep upstream sockets warm.',
        code: 'server {\n  listen 443 ssl;\n  http2 on;\n  server_name prod.example.com;\n\n  access_log /var/log/nginx/edge.json.log json_edge;\n  server_tokens off;\n  client_max_body_size 5m;\n\n  limit_conn conn_rl 25;\n\n  location = /api/login {\n    limit_req zone=login_rl burst=5 nodelay;\n    proxy_pass http://api_cluster;\n    proxy_http_version 1.1;\n    proxy_set_header Connection "";\n    proxy_set_header Host $host;\n    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n  }\n\n  location /api/public/ {\n    limit_req zone=api_rl burst=20 nodelay;\n    proxy_cache edge_cache;\n    proxy_cache_valid 200 5m;\n    proxy_cache_valid 404 30s;\n    proxy_cache_lock on;\n    proxy_cache_use_stale error timeout updating http_500 http_502 http_503;\n    add_header X-Cache-Status $upstream_cache_status always;\n\n    proxy_pass http://api_cluster;\n    proxy_http_version 1.1;\n    proxy_set_header Connection "";\n    proxy_set_header Host $host;\n  }\n}',
      },
      {
        title: 'Validate, stress-check, and inspect JSON metrics',
        description: 'Verify cache `MISS` → `HIT`, confirm `429` throttling, and parse slowest requests with `jq`.',
        code: 'sudo nginx -t && sudo nginx -s reload\ncurl -sI https://prod.example.com/api/public/items | grep -i x-cache-status\ncurl -sI https://prod.example.com/api/public/items | grep -i x-cache-status\ntail -n 20 /var/log/nginx/edge.json.log',
      },
    ],
  },
];

module.exports = projects;
