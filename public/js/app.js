/* global window, document, navigator, fetch, history, location */
(function () {
  'use strict';

  const U = window.N4AUtils;
  const appEl = document.getElementById('app');

  const cache = {
    curriculum: null,
    lessons: null,
    glossary: null,
    cheatsheet: null,
    quizzes: null,
    projects: null,
  };

  let activeCleanup = null;
  let routeSeq = 0;
  let deferredInstallPrompt = null;
  let waitingWorker = null;

  async function apiGet(url) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
    return resp.json();
  }

  async function ensureCoreData() {
    const tasks = [];
    if (!cache.curriculum) tasks.push(apiGet('/api/curriculum').then((d) => { cache.curriculum = d; }));
    if (!cache.lessons) tasks.push(apiGet('/api/lessons').then((d) => { cache.lessons = d.lessons || []; }));
    if (!cache.glossary) tasks.push(apiGet('/api/glossary').then((d) => { cache.glossary = d; }));
    if (!cache.cheatsheet) tasks.push(apiGet('/api/cheatsheet').then((d) => { cache.cheatsheet = d; }));
    if (!cache.quizzes) tasks.push(apiGet('/api/quizzes').then((d) => { cache.quizzes = d.items || []; }));
    if (!cache.projects) tasks.push(apiGet('/api/projects').then((d) => { cache.projects = d.items || []; }));
    await Promise.all(tasks);
  }

  /* ==================== Theme, Font Size & Modals ==================== */
  function updateThemeIcon() {
    const iconEl = document.getElementById('themeIcon');
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (iconEl) iconEl.textContent = isLight ? '🌙' : '☀️';
    const meta = document.getElementById('themeColorMeta');
    if (meta) meta.setAttribute('content', isLight ? '#f8fafc' : '#0b1220');
  }

  function toggleTheme() {
    const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try { window.localStorage.setItem('n4a_theme', next); } catch { /* ignore */ }
    updateThemeIcon();
  }

  const FONT_SCALES = ['sm', 'md', 'lg', 'xl'];
  function stepFont(delta) {
    const cur = document.documentElement.getAttribute('data-font-scale') || 'md';
    const idx = Math.max(0, FONT_SCALES.indexOf(cur));
    const next = FONT_SCALES[Math.min(FONT_SCALES.length - 1, Math.max(0, idx + delta))];
    document.documentElement.setAttribute('data-font-scale', next);
    try { window.localStorage.setItem('n4a_font_scale', next); } catch { /* ignore */ }
    U.showToast(`Reading size: ${next.toUpperCase()}`);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
    document.body.classList.add('modal-open');
  }

  function closeAllModals() {
    ['searchModal', 'iosInstallModal'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.hidden = true;
    });
    document.body.classList.remove('modal-open');
  }

  /* ==================== Active Nav Highlight ==================== */
  function highlightNav(pathname) {
    let route = 'home';
    if (pathname.startsWith('/learn')) route = 'learn';
    else if (pathname.startsWith('/sandbox')) route = 'sandbox';
    else if (pathname.startsWith('/builder')) route = 'builder';
    else if (pathname.startsWith('/projects')) route = 'projects';
    else if (pathname.startsWith('/glossary')) route = 'glossary';
    else if (pathname.startsWith('/cheatsheet')) route = 'cheatsheet';
    else if (pathname.startsWith('/quiz')) route = 'quiz';
    else if (pathname.startsWith('/profile')) route = 'profile';

    document.querySelectorAll('[data-route]').forEach((a) => {
      a.classList.toggle('active', a.getAttribute('data-route') === route);
    });
  }

  function setPageTitle(title) {
    document.title = title ? `${title} · NGINX for All` : 'NGINX for All — Zero-Confusion Offline Learning PWA';
  }

  function truncateLabel(raw, maxLen) {
    const clean = String(raw || '').replace(/`/g, '').trim();
    if (clean.length <= maxLen) return clean;
    const cut = clean.slice(0, maxLen);
    const spaceIdx = cut.lastIndexOf(' ');
    return `${(spaceIdx > maxLen * 0.5 ? cut.slice(0, spaceIdx) : cut).trim()}…`;
  }

  /* ==================== Global Search (Offline-Safe) ==================== */
  function clientFallbackSearch(query) {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    const out = [];

    for (const l of cache.lessons || []) {
      const hay = `${l.title} ${l.summary} ${l.plainEnglish}`.toLowerCase();
      if (hay.includes(needle)) {
        out.push({
          type: 'lesson',
          title: l.title,
          subtitle: `${l.trackBadge} · ${l.duration}`,
          preview: l.summary,
          url: `/learn/${l.slug}`,
        });
      }
    }
    for (const g of (cache.glossary && cache.glossary.items) || []) {
      if (`${g.term} ${g.shortDef} ${g.analogy}`.toLowerCase().includes(needle)) {
        out.push({
          type: 'glossary',
          title: g.term,
          subtitle: g.category,
          preview: g.shortDef,
          url: `/glossary?q=${encodeURIComponent(g.term)}`,
        });
      }
    }
    for (const c of (cache.cheatsheet && cache.cheatsheet.items) || []) {
      if (`${c.title} ${c.code} ${c.description}`.toLowerCase().includes(needle)) {
        out.push({
          type: 'cheatsheet',
          title: c.title,
          subtitle: c.category,
          preview: c.code,
          url: `/cheatsheet?q=${encodeURIComponent(c.title)}`,
        });
      }
    }
    for (const p of cache.projects || []) {
      if (`${p.title} ${p.summary} ${p.level}`.toLowerCase().includes(needle)) {
        out.push({
          type: 'project',
          title: p.title,
          subtitle: `${p.level} Project`,
          preview: p.summary,
          url: `/projects#${p.id}`,
        });
      }
    }
    return out.slice(0, 24);
  }

  function renderSearchResults(results, query) {
    const body = document.getElementById('globalSearchResults');
    if (!body) return;
    if (!query.trim()) {
      body.innerHTML = `
        <div style="padding:10px 6px;">
          <p style="font-size:0.86rem;color:var(--text-subtle);margin:0 0 10px;">Popular jumps</p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <a href="/learn?track=beginner" data-nav class="pill-tab" data-close-search>Beginner Track</a>
            <a href="/builder?tab=visualizer" data-nav class="pill-tab" data-close-search>Visualizers</a>
            <a href="/builder?tab=linter" data-nav class="pill-tab" data-close-search>Config Linter</a>
            <a href="/glossary?q=Reverse%20Proxy" data-nav class="pill-tab" data-close-search>Reverse Proxy</a>
            <a href="/cheatsheet" data-nav class="pill-tab" data-close-search>Cheat Sheet</a>
          </div>
        </div>
      `;
      body.querySelectorAll('[data-close-search]').forEach((a) => a.addEventListener('click', closeAllModals));
      return;
    }

    if (!results.length) {
      body.innerHTML = `<div class="empty-state" style="padding:26px;">No matches for <strong>${U.escapeHtml(query)}</strong>. Try <code>proxy_pass</code>, <code>tls</code>, <code>gzip</code>, or <code>502</code>.</div>`;
      return;
    }

    body.innerHTML = results.map((item, idx) => `
      <a href="${U.escapeHtml(item.url)}" data-nav class="search-result-item ${idx === 0 ? 'active-result' : ''}" data-search-idx="${idx}" data-close-search>
        <div class="search-result-meta">
          <span class="badge badge-info">${U.escapeHtml(item.type)}</span>
          <span>${U.escapeHtml(item.subtitle || '')}</span>
        </div>
        <div class="search-result-title">${U.renderInlineMd(item.title)}</div>
        <div class="search-result-preview">${U.renderInlineMd(item.preview || '')}</div>
      </a>
    `).join('');
    body.querySelectorAll('[data-close-search]').forEach((a) => a.addEventListener('click', closeAllModals));
  }

  let searchReqSeq = 0;
  async function runGlobalSearch(query) {
    const seq = ++searchReqSeq;
    if (!query.trim()) {
      renderSearchResults([], '');
      return;
    }
    try {
      const data = await apiGet(`/api/search?q=${encodeURIComponent(query)}`);
      if (seq !== searchReqSeq) return;
      if (data && Array.isArray(data.results) && !data.offline) {
        renderSearchResults(data.results, query);
        return;
      }
    } catch {
      // Offline fallback below
    }
    if (seq !== searchReqSeq) return;
    renderSearchResults(clientFallbackSearch(query), query);
  }

  function getPracticeLinksForLesson(lesson) {
    const slug = lesson.slug || '';
    const links = [];
    if (slug.includes('location')) {
      links.push({ label: 'Try Location Visualizer', href: '/builder?tab=visualizer&viz=location' });
    }
    if (slug.includes('rate-limit')) {
      links.push({ label: 'Try Leaky Bucket Simulator', href: '/builder?tab=visualizer&viz=bucket' });
    }
    if (slug.includes('proxy') || slug.includes('cache') || slug.includes('upstream') || slug.includes('load-balancing')) {
      links.push({ label: 'Try Request Lifecycle Flow', href: '/builder?tab=visualizer&viz=lifecycle' });
      links.push({ label: 'Open Config Generator', href: '/builder?tab=generator' });
    }
    if (slug.includes('security') || slug.includes('tls') || slug.includes('cors') || slug.includes('basic-auth')) {
      links.push({ label: 'Test in Config Linter', href: '/builder?tab=linter' });
    }
    if (slug.includes('install') || slug.includes('troubleshoot') || slug.includes('log') || slug.includes('gzip')) {
      links.push({ label: 'Practice in CLI Sandbox', href: '/sandbox' });
    }
    if (!links.length) {
      links.push({ label: 'Open CLI Sandbox', href: '/sandbox' });
      links.push({ label: 'Open Config Studio', href: '/builder?tab=generator' });
    }
    return links;
  }

  /* ==================== Views ==================== */
  function renderHome() {
    setPageTitle('');
    const stats = cache.curriculum.stats;
    const state = U.loadState();
    const pct = stats.lessons ? Math.round((state.completedLessons.length / stats.lessons) * 100) : 0;
    const { current } = U.getRank(state.xp);
    const nextLesson = (cache.lessons || []).find((l) => !state.completedLessons.includes(l.slug)) || null;
    const heroSnippet = `server {
  listen 443 ssl;
  http2 on;
  server_name app.example.com;

  server_tokens off;

  location /api/ {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
  }

  location / {
    try_files $uri $uri/ /index.html;
  }
}`;

    appEl.innerHTML = `
      <section class="hero-banner">
        <div>
          <span class="eyebrow" style="background:rgba(16,185,129,0.2);color:#a7f3d0;border-color:rgba(52,211,153,0.4);">100% Offline-First PWA · Zero Dependencies</span>
          <h1>Learn NGINX With Zero Confusion</h1>
          <p>Go from <strong>Beginner → Intermediate → Advanced</strong> through plain-English analogies, line-by-line directive breakdowns, an interactive CLI playground, and a 4-tool Config Studio.</p>
          <div class="hero-actions">
            <a href="${nextLesson ? `/learn/${nextLesson.slug}` : '/learn?track=beginner'}" data-nav class="btn btn-primary">${state.completedLessons.length && nextLesson ? 'Continue Learning →' : 'Start Learning Free →'}</a>
            <a href="/sandbox" data-nav class="btn btn-secondary">Open Playground</a>
            <a href="/builder?tab=generator" data-nav class="btn btn-secondary">Config Studio</a>
          </div>
        </div>
        <div class="hero-code-preview" aria-hidden="true">
          <div class="code-bar">
            <span class="dots"><span class="d-r"></span><span class="d-y"></span><span class="d-g"></span></span>
            <span>app.example.com.conf</span>
          </div>
          <pre><code>${U.highlightCode(heroSnippet, 'nginx')}</code></pre>
        </div>
      </section>

      <section class="stat-strip" aria-label="Curriculum overview">
        <div class="stat-card"><div class="stat-value">${stats.lessons}</div><div class="stat-label">Plain-English Lessons</div></div>
        <div class="stat-card"><div class="stat-value">${stats.glossaryTerms}</div><div class="stat-label">Glossary Analogies</div></div>
        <div class="stat-card"><div class="stat-value">${stats.cheatsheetCommands}</div><div class="stat-label">Cheat Sheet Snippets</div></div>
        <div class="stat-card"><div class="stat-value">${stats.quizQuestions}</div><div class="stat-label">Smart Quiz Questions</div></div>
      </section>

      <section class="card" style="margin-bottom:24px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px;">
          <div>
            <strong>${current.badge} ${U.escapeHtml(current.title)}</strong>
            <span style="color:var(--text-muted);font-size:0.9rem;"> · ${state.xp} XP · ${state.completedLessons.length}/${stats.lessons} lessons complete</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${nextLesson
              ? `<a href="/learn/${nextLesson.slug}" data-nav class="btn btn-primary btn-sm">Next: ${U.escapeHtml(truncateLabel(nextLesson.title, 26))} →</a>`
              : `<span class="badge badge-green">All ${stats.lessons} lessons complete!</span>`
            }
            <a href="/profile" data-nav class="btn btn-sm">Profile & Certificate</a>
          </div>
        </div>
        <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;"></div></div>
      </section>

      <div class="section-heading">
        <h2>3 Structured Learning Tracks</h2>
        <a href="/learn" data-nav>View all →</a>
      </div>
      <div class="grid-3">
        ${cache.curriculum.tracks.map((t) => {
          const done = t.lessons.filter((l) => state.completedLessons.includes(l.slug)).length;
          const tPct = Math.round((done / t.lessonCount) * 100);
          const badgeCls = t.id === 'beginner' ? 'badge-green' : t.id === 'intermediate' ? 'badge-teal' : 'badge-purple';
          return `
            <a href="/learn?track=${t.id}" data-nav class="card card-link">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span class="badge ${badgeCls}">${U.escapeHtml(t.badge)}</span>
                <span style="font-size:12px;color:var(--text-subtle);">${done}/${t.lessonCount} done</span>
              </div>
              <h3 style="margin-top:6px;">${U.escapeHtml(t.title)}</h3>
              <p>${U.renderInlineMd(t.description)}</p>
              <div class="progress-bar" style="margin-top:auto;"><div class="progress-fill" style="width:${tPct}%;"></div></div>
            </a>
          `;
        }).join('')}
      </div>

      <div class="section-heading">
        <h2>Interactive Learning Tools</h2>
      </div>
      <div class="grid-4">
        <a href="/sandbox" data-nav class="card card-link">
          <span class="badge badge-green">Playground</span>
          <h3>CLI Simulator</h3>
          <p>9 guided XP labs, editable config, 3 debugging bugs & live state inspector.</p>
        </a>
        <a href="/builder?tab=generator" data-nav class="card card-link">
          <span class="badge badge-teal">Studio</span>
          <h3>Config Generator</h3>
          <p>5 real stack presets with security toggles, live score & one-click download.</p>
        </a>
        <a href="/builder?tab=linter" data-nav class="card card-link">
          <span class="badge badge-amber">Analyzer</span>
          <h3>Config Linter</h3>
          <p>Paste any config for instant security, TLS & syntax diagnostics.</p>
        </a>
        <a href="/builder?tab=visualizer" data-nav class="card card-link">
          <span class="badge badge-purple">Visual</span>
          <h3>Location Matcher</h3>
          <p>Click through exact, ${U.renderInlineMd('`^~`')}, regex & prefix evaluation step by step.</p>
        </a>
      </div>

      <div class="section-heading">
        <h2>Practice & Reference</h2>
      </div>
      <div class="grid-3">
        <a href="/projects" data-nav class="card card-link">
          <span class="badge badge-info">3 Capstones</span>
          <h3>End-to-End Projects</h3>
          <p>Build a static SPA, HTTPS API gateway, and hardened production VPS edge.</p>
        </a>
        <a href="/glossary" data-nav class="card card-link">
          <span class="badge badge-green">${stats.glossaryTerms} Terms</span>
          <h3>Plain-English Glossary</h3>
          <p>Every scary NGINX word explained with a friendly everyday analogy.</p>
        </a>
        <a href="/cheatsheet" data-nav class="card card-link">
          <span class="badge badge-teal">${stats.cheatsheetCommands} Snippets</span>
          <h3>Printable Cheat Sheet</h3>
          <p>Instant filtering, one-click copy, and clean PDF print formatting.</p>
        </a>
      </div>
    `;
  }

  function renderLearn(params) {
    setPageTitle('Learn Tracks');
    const tracks = cache.curriculum.tracks;
    let selectedTrack = params.get('track') || 'beginner';
    if (!tracks.some((t) => t.id === selectedTrack)) selectedTrack = 'beginner';

    function paint() {
      const state = U.loadState();
      const track = tracks.find((t) => t.id === selectedTrack);
      const badgeCls = track.id === 'beginner' ? 'badge-green' : track.id === 'intermediate' ? 'badge-teal' : 'badge-purple';

      appEl.innerHTML = `
        <div class="page-hero">
          <span class="eyebrow">${cache.curriculum.stats.lessons} Structured Lessons</span>
          <h1>NGINX Learning Tracks</h1>
          <p>Every lesson opens with a zero-jargon analogy, clickable glossary terms, line-by-line code breakdowns, senior pro tips, Do’s & Don’ts, and a quick check.</p>
        </div>

        <div class="pill-tabs-wrap">
          <div class="pill-tabs" role="tablist">
            ${tracks.map((t) => `
              <button type="button" class="pill-tab ${t.id === selectedTrack ? 'active' : ''}" data-track-tab="${t.id}">
                ${U.escapeHtml(t.title)} (${t.lessonCount})
              </button>
            `).join('')}
          </div>
        </div>

        <section class="card" style="margin-bottom:20px;">
          <span class="badge ${badgeCls}">${U.escapeHtml(track.subtitle)}</span>
          <h2 style="margin-top:8px;">${U.escapeHtml(track.title)}</h2>
          <p>${U.renderInlineMd(track.description)}</p>
        </section>

        <div class="lesson-list">
          ${track.lessons.map((l) => {
            const done = state.completedLessons.includes(l.slug);
            return `
              <a href="/learn/${l.slug}" data-nav class="lesson-card ${done ? 'completed' : ''}">
                <div class="lesson-card-top">
                  <span class="badge ${done ? 'badge-green' : 'badge-info'}">${done ? '✓ Completed' : `Lesson ${l.order}`}</span>
                  <span style="font-size:12px;color:var(--text-subtle);">${U.escapeHtml(l.duration)} · +${l.xp} XP</span>
                </div>
                <h3>${U.renderInlineMd(l.title)}</h3>
                <p>${U.renderInlineMd(l.summary)}</p>
              </a>
            `;
          }).join('')}
        </div>

        <div class="section-heading">
          <h2>Common Mistakes (${U.escapeHtml(track.title)})</h2>
        </div>
        ${track.commonMistakes.map((m) => `
          <details class="collapsible-card">
            <summary>${U.renderInlineMd(m.title)}</summary>
            <div class="collapsible-body">
              <p style="margin:12px 0 6px;"><strong>Why it happens:</strong> ${U.renderInlineMd(m.cause)}</p>
              <p style="margin:0;"><strong>How to fix it:</strong> ${U.renderInlineMd(m.fix)}</p>
            </div>
          </details>
        `).join('')}

        <div class="section-heading">
          <h2>Interview Prep Q&A (${U.escapeHtml(track.title)})</h2>
        </div>
        ${track.interviewQA.map((item) => `
          <details class="collapsible-card">
            <summary>${U.renderInlineMd(item.q)}</summary>
            <div class="collapsible-body">
              <p style="margin:12px 0 0;">${U.renderInlineMd(item.a)}</p>
            </div>
          </details>
        `).join('')}
      `;

      appEl.querySelectorAll('[data-track-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedTrack = btn.getAttribute('data-track-tab');
          history.replaceState({}, '', `/learn?track=${selectedTrack}`);
          paint();
        });
      });

      U.attachPillTabFades(appEl);
    }

    paint();
  }

  async function renderLesson(slug, seq) {
    appEl.innerHTML = `<div class="loading-shell"><div class="spinner"></div><p>Loading lesson…</p></div>`;
    let payload;
    try {
      payload = await apiGet(`/api/lessons/${slug}`);
    } catch {
      if (seq !== routeSeq) return null;
      appEl.innerHTML = `<div class="empty-state"><h1>Lesson not found</h1><p>That lesson slug does not exist.</p><a href="/learn" data-nav class="btn btn-primary" style="margin-top:12px;">Browse Tracks</a></div>`;
      return null;
    }
    if (seq !== routeSeq) return null;

    const { lesson, resolvedTerms, prev, next } = payload;
    setPageTitle(lesson.title.replace(/`/g, ''));

    const progBar = document.getElementById('readingProgressBar');
    if (progBar) progBar.hidden = false;

    let activeTermId = null;
    let quizPicked = null;

    function sectionAnchor(heading, idx) {
      return `sec-${idx}-${String(heading || 'block').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}`;
    }

    function paint() {
      const state = U.loadState();
      const isDone = state.completedLessons.includes(lesson.slug);
      const isBookmarked = (state.bookmarks || []).includes(lesson.slug);
      const badgeCls = lesson.track === 'beginner' ? 'badge-green' : lesson.track === 'intermediate' ? 'badge-teal' : 'badge-purple';

      const outlineLinks = (lesson.sections || [])
        .filter((s) => s.heading)
        .map((s, idx) => `<a href="#${sectionAnchor(s.heading, idx)}">${U.escapeHtml(s.heading.replace(/`/g, ''))}</a>`);

      appEl.innerHTML = `
        <div class="lesson-layout" id="lessonSwipeArea">
          <article class="lesson-article">
            <nav class="breadcrumb" aria-label="Breadcrumb">
              <a href="/learn" data-nav>Learn</a>
              <span>/</span>
              <a href="/learn?track=${lesson.track}" data-nav>${U.escapeHtml(lesson.trackTitle)}</a>
              <span>/</span>
              <span>Lesson ${lesson.order}</span>
            </nav>

            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">
              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                <span class="badge ${badgeCls}">${U.escapeHtml(lesson.trackBadge)} · #${lesson.order}</span>
                <span class="badge">${U.escapeHtml(lesson.duration)} · +${lesson.xp} XP</span>
              </div>
              <button type="button" class="btn btn-sm" id="bookmarkLessonBtn">${isBookmarked ? '★ Bookmarked' : '☆ Bookmark'}</button>
            </div>

            <h1 style="margin:6px 0 10px;font-size:clamp(1.6rem,3.4vw,2.2rem);line-height:1.2;">${U.renderInlineMd(lesson.title)}</h1>
            <p style="color:var(--text-muted);margin:0 0 16px;">${U.renderInlineMd(lesson.summary)}</p>

            <section class="objectives-box" id="sec-objectives">
              <h2>What You’ll Learn</h2>
              <ul>
                ${(lesson.objectives || []).map((o) => `<li>${U.renderInlineMd(o)}</li>`).join('')}
              </ul>
            </section>

            <section class="plain-english-box" id="sec-plain-english">
              <div class="plain-english-label">Start Here · In Plain English</div>
              <p style="margin:0;">${U.renderInlineMd(lesson.plainEnglish)}</p>
            </section>

            ${resolvedTerms.length ? `
              <section class="key-terms-wrap" aria-label="Key terms">
                <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-subtle);margin-bottom:8px;">Tap a Key Term for Definition & Analogy</div>
                <div class="key-terms-pills">
                  ${resolvedTerms.map((t) => `
                    <button type="button" class="term-pill ${activeTermId === t.id ? 'active' : ''}" data-term-id="${t.id}" aria-expanded="${activeTermId === t.id}">
                      ${U.renderInlineMd(t.term)}
                    </button>
                  `).join('')}
                </div>
                ${activeTermId ? (() => {
                  const t = resolvedTerms.find((x) => x.id === activeTermId);
                  if (!t) return '';
                  return `
                    <div class="term-drawer">
                      <h4>${U.renderInlineMd(t.term)}</h4>
                      <p>${U.renderInlineMd(t.definition)}</p>
                      <div class="term-analogy"><strong>Analogy:</strong> ${U.renderInlineMd(t.analogy)}</div>
                    </div>
                  `;
                })() : ''}
              </section>
            ` : ''}

            ${(lesson.sections || []).map((sec, idx) => {
              const idAttr = sectionAnchor(sec.heading, idx);
              if (sec.type === 'prose') {
                return `
                  <section id="${idAttr}" style="margin:22px 0;">
                    ${sec.heading ? `<h2>${U.renderInlineMd(sec.heading)}</h2>` : ''}
                    ${(sec.paragraphs || []).map((p) => `<p>${U.renderInlineMd(p)}</p>`).join('')}
                  </section>
                `;
              }
              if (sec.type === 'callout') {
                return `
                  <aside class="callout callout-${sec.variant || 'info'}" id="${idAttr}">
                    <h4>${U.renderInlineMd(sec.title)}</h4>
                    <p>${U.renderInlineMd(sec.body).replace(/\n/g, '<br>')}</p>
                  </aside>
                `;
              }
              if (sec.type === 'table') {
                return `
                  <section id="${idAttr}" style="margin:22px 0;">
                    ${sec.heading ? `<h2>${U.renderInlineMd(sec.heading)}</h2>` : ''}
                    <div class="table-wrap">
                      <table>
                        <thead><tr>${(sec.headers || []).map((h) => `<th>${U.renderInlineMd(h)}</th>`).join('')}</tr></thead>
                        <tbody>
                          ${(sec.rows || []).map((r) => `<tr>${r.map((cell) => `<td>${U.renderInlineMd(cell)}</td>`).join('')}</tr>`).join('')}
                        </tbody>
                      </table>
                    </div>
                  </section>
                `;
              }
              if (sec.type === 'code') {
                return `
                  <section id="${idAttr}" style="margin:22px 0;">
                    ${sec.heading ? `<h2>${U.renderInlineMd(sec.heading)}</h2>` : ''}
                    ${sec.caption ? `<p style="color:var(--text-muted);font-size:0.92rem;margin:0 0 8px;">${U.renderInlineMd(sec.caption)}</p>` : ''}
                    <div class="code-block-wrap" data-code-wrap="${idx}">
                      <div class="code-header">
                        <span>${U.escapeHtml(sec.language || 'nginx')} · tap any line or breakdown row</span>
                        <button type="button" class="copy-btn" data-copy-code="${idx}">Copy</button>
                      </div>
                      <pre><code>${U.highlightInteractiveCode(sec.code, sec.language || 'nginx')}</code></pre>
                      ${(sec.breakdown && sec.breakdown.length) ? `
                        <div class="breakdown-panel">
                          <div class="breakdown-title">Line-by-Line & Flag Breakdown</div>
                          <ul class="breakdown-list">
                            ${sec.breakdown.map((b, bIdx) => `
                              <li data-bd-token="${U.escapeHtml(b.token)}" data-bd-idx="${bIdx}">
                                <span class="breakdown-token">${U.escapeHtml(b.token)}</span>
                                <span>${U.renderInlineMd(b.desc)}</span>
                              </li>
                            `).join('')}
                          </ul>
                        </div>
                      ` : ''}
                    </div>
                  </section>
                `;
              }
              return '';
            }).join('')}

            <section class="pro-tip-card" id="sec-protip">
              <strong class="label">Senior Engineer Pro Tip</strong>
              <p style="margin:0;">${U.renderInlineMd(lesson.proTip)}</p>
            </section>

            <section class="dos-donts" id="sec-dos-donts" aria-label="Do's and Don'ts">
              <div class="dd-card dd-dos">
                <h3>✅ Do’s</h3>
                <ul>${(lesson.dosAndDonts.dos || []).map((d) => `<li>${U.renderInlineMd(d)}</li>`).join('')}</ul>
              </div>
              <div class="dd-card dd-donts">
                <h3>❌ Don’ts</h3>
                <ul>${(lesson.dosAndDonts.donts || []).map((d) => `<li>${U.renderInlineMd(d)}</li>`).join('')}</ul>
              </div>
            </section>

            <section class="mini-quiz" id="sec-miniquiz">
              <span class="badge badge-info">Quick Check</span>
              <h2 style="font-size:1.08rem;margin:8px 0 4px;">${U.renderInlineMd(lesson.miniQuiz.question)}</h2>
              <div>
                ${lesson.miniQuiz.options.map((opt, idx) => {
                  let cls = 'quiz-option';
                  if (quizPicked !== null) {
                    if (idx === lesson.miniQuiz.answer) cls += ' correct';
                    else if (idx === quizPicked) cls += ' wrong';
                  }
                  return `<button type="button" class="${cls}" data-mini-ans="${idx}" ${quizPicked !== null ? 'disabled' : ''}>${U.renderInlineMd(opt)}</button>`;
                }).join('')}
              </div>
              ${quizPicked !== null ? `
                <div class="quiz-feedback">
                  <strong>${quizPicked === lesson.miniQuiz.answer ? '✅ Spot on!' : '💡 Good try!'}</strong>
                  <div>${U.renderInlineMd(lesson.miniQuiz.explanation)}</div>
                </div>
              ` : ''}
            </section>

            <div class="practice-strip" aria-label="Practice this lesson">
              <strong>Practice this:</strong>
              ${getPracticeLinksForLesson(lesson).map((p) => `<a href="${U.escapeHtml(p.href)}" data-nav class="btn btn-sm">${U.escapeHtml(p.label)} →</a>`).join('')}
              <a href="/quiz" data-nav class="btn btn-sm">Quiz Yourself</a>
            </div>

            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:20px 0;">
              <button type="button" class="btn ${isDone ? '' : 'btn-primary'}" id="markCompleteBtn">
                ${isDone ? '✓ Lesson Completed' : `Mark Complete (+${lesson.xp} XP)`}
              </button>
              <a href="/sandbox" data-nav class="btn">Try in Sandbox →</a>
            </div>

            <nav class="lesson-nav-bar" aria-label="Lesson navigation">
              ${prev ? `<a href="/learn/${prev.slug}" data-nav class="btn">← ${U.escapeHtml(truncateLabel(prev.title, 30))}</a>` : '<span></span>'}
              ${next ? `<a href="/learn/${next.slug}" data-nav class="btn btn-primary">${U.escapeHtml(truncateLabel(next.title, 30))} →</a>` : `<a href="/quiz" data-nav class="btn btn-primary">Take Track Quiz →</a>`}
            </nav>
          </article>

          <aside class="lesson-outline" aria-label="On this page">
            <h3>On This Page</h3>
            <a href="#sec-objectives">Objectives</a>
            <a href="#sec-plain-english">In Plain English</a>
            ${outlineLinks.join('')}
            <a href="#sec-protip">Pro Tip</a>
            <a href="#sec-dos-donts">Do’s & Don’ts</a>
            <a href="#sec-miniquiz">Quick Check</a>
          </aside>
        </div>
      `;

      // Bind synchronously
      appEl.querySelectorAll('[data-term-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-term-id');
          if (activeTermId === id) {
            activeTermId = null;
            btn.blur();
          } else {
            activeTermId = id;
          }
          paint();
        });
      });

      appEl.querySelectorAll('[data-copy-code]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-copy-code'));
          const sec = lesson.sections[idx];
          if (sec && sec.code) {
            U.copyText(sec.code);
            U.flashCopyButton(btn);
          }
        });
      });

      // Interactive Code <-> Breakdown bidirectional highlighting
      appEl.querySelectorAll('.code-block-wrap[data-code-wrap]').forEach((wrap) => {
        const idx = Number(wrap.getAttribute('data-code-wrap'));
        const sec = lesson.sections[idx];
        if (!sec || !sec.code || !sec.breakdown) return;
        const codeLines = String(sec.code).split('\n');
        const lineEls = [...wrap.querySelectorAll('.code-line')];
        const bdEls = [...wrap.querySelectorAll('.breakdown-list li')];

        const clearLinks = () => {
          lineEls.forEach((el) => el.classList.remove('linked'));
          bdEls.forEach((el) => el.classList.remove('linked'));
        };

        const tokenMatchesLine = (rawLine, token) => {
          const lineNorm = String(rawLine || '').replace(/\s+/g, ' ').trim();
          const cleanTok = String(token || '').replace(/\s*\.\.\.\s*/g, ' ').replace(/;$/, '').replace(/\s+/g, ' ').trim();
          if (!lineNorm || !cleanTok) return false;
          // Prefer exact/normalized substring match so "location = /healthz" doesn't hit every "location" line
          if (lineNorm.includes(cleanTok)) return true;
          const parts = cleanTok.split(' ').filter((p) => p.length >= 2);
          if (parts.length >= 2) {
            return parts.every((p) => lineNorm.includes(p));
          }
          return false;
        };

        bdEls.forEach((li) => {
          li.addEventListener('click', () => {
            const wasActive = li.classList.contains('linked');
            clearLinks();
            if (wasActive) return;
            li.classList.add('linked');
            const token = li.getAttribute('data-bd-token');
            codeLines.forEach((line, lIdx) => {
              if (tokenMatchesLine(line, token) && lineEls[lIdx]) {
                lineEls[lIdx].classList.add('linked');
              }
            });
          });
        });

        lineEls.forEach((lineEl, lIdx) => {
          lineEl.addEventListener('click', () => {
            const wasActive = lineEl.classList.contains('linked');
            clearLinks();
            if (wasActive) return;
            lineEl.classList.add('linked');
            const rawLine = codeLines[lIdx] || '';
            bdEls.forEach((li) => {
              if (tokenMatchesLine(rawLine, li.getAttribute('data-bd-token'))) {
                li.classList.add('linked');
              }
            });
          });
        });
      });

      appEl.querySelectorAll('[data-mini-ans]').forEach((btn) => {
        btn.addEventListener('click', () => {
          quizPicked = Number(btn.getAttribute('data-mini-ans'));
          if (quizPicked === lesson.miniQuiz.answer) {
            U.addXp(10, 'Quick check!');
          }
          paint();
        });
      });

      appEl.querySelector('#bookmarkLessonBtn').addEventListener('click', () => {
        const st = U.loadState();
        const set = new Set(st.bookmarks || []);
        if (set.has(lesson.slug)) {
          set.delete(lesson.slug);
          U.showToast('Bookmark removed.');
        } else {
          set.add(lesson.slug);
          U.showToast('Lesson bookmarked!');
        }
        st.bookmarks = [...set];
        U.saveState(st);
        paint();
      });

      appEl.querySelector('#markCompleteBtn').addEventListener('click', () => {
        const st = U.loadState();
        if (!st.completedLessons.includes(lesson.slug)) {
          st.completedLessons.push(lesson.slug);
          st.xp += lesson.xp;
          U.recordActivity(st);
          U.saveState(st);
          U.showToast(`+${lesson.xp} XP · Lesson completed!`);
          paint();
        }
      });

      // Touch swipe left/right between lessons on mobile
      const swipeArea = appEl.querySelector('#lessonSwipeArea');
      if (swipeArea) {
        let startX = 0;
        let startY = 0;
        swipeArea.addEventListener('touchstart', (e) => {
          if (e.target.closest('pre, .table-wrap, input, textarea')) return;
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
        }, { passive: true });
        swipeArea.addEventListener('touchend', (e) => {
          if (!startX) return;
          const dx = e.changedTouches[0].clientX - startX;
          const dy = e.changedTouches[0].clientY - startY;
          startX = 0;
          if (Math.abs(dx) > 85 && Math.abs(dy) < 55) {
            if (dx < 0 && next) navigateTo(`/learn/${next.slug}`);
            if (dx > 0 && prev) navigateTo(`/learn/${prev.slug}`);
          }
        }, { passive: true });
      }
    }

    paint();

    // Reading progress bar (in sticky header) + ArrowLeft/ArrowRight lesson shortcuts
    const onScroll = () => {
      const fill = document.getElementById('readingProgressFill');
      if (!fill) return;
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 100;
      fill.style.width = `${pct}%`;
    };
    const onKeyNav = (e) => {
      if (e.target.closest('input, textarea, select') || document.body.classList.contains('modal-open')) return;
      if (e.key === 'ArrowLeft' && prev) navigateTo(`/learn/${prev.slug}`);
      if (e.key === 'ArrowRight' && next) navigateTo(`/learn/${next.slug}`);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('keydown', onKeyNav);
    onScroll();

    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('keydown', onKeyNav);
      const bar = document.getElementById('readingProgressBar');
      const fill = document.getElementById('readingProgressFill');
      if (bar) bar.hidden = true;
      if (fill) fill.style.width = '0%';
    };
  }

  function renderProjects() {
    setPageTitle('Capstone Projects');
    const projects = cache.projects || [];

    function paint() {
      const state = U.loadState();
      appEl.innerHTML = `
        <div class="page-hero">
          <span class="eyebrow">Hands-On Builds</span>
          <h1>3 End-to-End Capstone Projects</h1>
          <p>Put every concept together step-by-step — from a fast static portfolio to a hardened production VPS edge.</p>
        </div>

        <div style="display:grid;gap:20px;">
          ${projects.map((p) => {
            const done = state.completedProjects.includes(p.id);
            const cls = p.track === 'beginner' ? 'badge-green' : p.track === 'intermediate' ? 'badge-teal' : 'badge-purple';
            return `
              <section class="card" id="${p.id}" style="${done ? 'border-color: var(--brand-bright);' : ''}">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:8px;">
                  <div>
                    <span class="badge ${cls}">${U.escapeHtml(p.level)} · ${U.escapeHtml(p.duration)} · +${p.xp} XP</span>
                    <h2 style="margin:8px 0 4px;">${U.escapeHtml(p.title)}</h2>
                  </div>
                  <button type="button" class="btn btn-sm ${done ? '' : 'btn-primary'}" data-complete-project="${p.id}" data-xp="${p.xp}">
                    ${done ? '✓ Completed' : 'Mark Complete'}
                  </button>
                </div>
                <p style="margin-bottom:10px;">${U.renderInlineMd(p.summary)}</p>
                <div class="callout callout-info" style="margin:10px 0 16px;">
                  <h4>Architecture Flow</h4>
                  <p style="font-family:var(--font-mono);font-size:0.86rem;">${U.escapeHtml(p.architecture)}</p>
                </div>

                ${p.steps.map((s, idx) => `
                  <div style="margin:14px 0;">
                    <h3 style="margin:0 0 4px;font-size:1rem;">Step ${idx + 1}: ${U.escapeHtml(s.title)}</h3>
                    <p style="font-size:0.9rem;color:var(--text-muted);margin:0 0 8px;">${U.renderInlineMd(s.description)}</p>
                    <div class="code-block-wrap" style="margin:0;">
                      <div class="code-header">
                        <span>config / shell</span>
                        <button type="button" class="copy-btn" data-proj-copy="${p.id}:${idx}">Copy</button>
                      </div>
                      <pre><code>${U.highlightCode(s.code, s.code.trim().startsWith('server') || s.code.includes('proxy_pass') || s.code.includes('limit_req') ? 'nginx' : 'bash')}</code></pre>
                    </div>
                  </div>
                `).join('')}
              </section>
            `;
          }).join('')}
        </div>
      `;

      appEl.querySelectorAll('[data-proj-copy]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [pid, idx] = btn.getAttribute('data-proj-copy').split(':');
          const proj = projects.find((x) => x.id === pid);
          if (proj && proj.steps[Number(idx)]) {
            U.copyText(proj.steps[Number(idx)].code);
            U.flashCopyButton(btn);
          }
        });
      });

      appEl.querySelectorAll('[data-complete-project]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pid = btn.getAttribute('data-complete-project');
          const xp = Number(btn.getAttribute('data-xp')) || 200;
          const st = U.loadState();
          if (!st.completedProjects.includes(pid)) {
            st.completedProjects.push(pid);
            st.xp += xp;
            U.recordActivity(st);
            U.saveState(st);
            U.showToast(`+${xp} XP · Capstone project completed!`);
            paint();
          }
        });
      });
    }

    paint();
  }

  function renderGlossary(params) {
    setPageTitle('Plain-English Glossary');
    const items = (cache.glossary && cache.glossary.items) || [];
    const categories = ['All', ...((cache.glossary && cache.glossary.categories) || [])];
    let query = params.get('q') || '';
    let activeCat = 'All';

    appEl.innerHTML = `
      <div class="page-hero">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
          <div>
            <span class="eyebrow">${items.length} Plain-English Definitions</span>
            <h1>NGINX Glossary</h1>
            <p>Every concept, directive, and acronym explained with a friendly everyday analogy.</p>
          </div>
          <button type="button" class="btn print-hide" id="printGlossaryBtn">Print / Save PDF</button>
        </div>
      </div>

      <div class="filter-row">
        <input type="search" id="glossarySearchInput" value="${U.escapeHtml(query)}" placeholder="Search terms or analogies (e.g. proxy, bucket, 502)…" aria-label="Search glossary">
        <span class="badge" id="glossaryCountBadge">${items.length} terms</span>
      </div>

      <div class="pill-tabs-wrap">
        <div class="pill-tabs" id="glossaryCatTabs">
          ${categories.map((c) => `<button type="button" class="pill-tab ${c === activeCat ? 'active' : ''}" data-gcat="${U.escapeHtml(c)}">${U.escapeHtml(c)}</button>`).join('')}
        </div>
      </div>

      <div class="grid-2" id="glossaryGrid"></div>
      <div class="empty-state" id="glossaryEmpty" hidden>No glossary terms match your filter. Try clearing the search box.</div>
    `;

    const grid = appEl.querySelector('#glossaryGrid');
    const empty = appEl.querySelector('#glossaryEmpty');
    const countBadge = appEl.querySelector('#glossaryCountBadge');
    const searchInput = appEl.querySelector('#glossarySearchInput');

    function applyFilter() {
      const needle = query.trim().toLowerCase();
      const filtered = items.filter((g) => {
        if (activeCat !== 'All' && g.category !== activeCat) return false;
        if (!needle) return true;
        return `${g.term} ${g.shortDef} ${g.definition} ${g.analogy} ${g.category}`.toLowerCase().includes(needle);
      });
      countBadge.textContent = `${filtered.length} terms`;
      empty.hidden = filtered.length > 0;
      grid.innerHTML = filtered.map((g) => `
        <article class="card glossary-card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
            <h3>${U.renderInlineMd(g.term)}</h3>
            <span class="badge badge-info">${U.escapeHtml(g.category)}</span>
          </div>
          <p style="font-size:0.92rem;color:var(--text);">${U.renderInlineMd(g.definition)}</p>
          <div class="analogy-box"><strong>Analogy:</strong> ${U.renderInlineMd(g.analogy)}</div>
          ${g.example ? `<div style="margin-top:8px;font-size:0.82rem;color:var(--text-subtle);">Example: <code>${U.escapeHtml(g.example)}</code></div>` : ''}
        </article>
      `).join('');
    }

    searchInput.addEventListener('input', () => {
      query = searchInput.value;
      applyFilter();
    });
    appEl.querySelectorAll('[data-gcat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCat = btn.getAttribute('data-gcat');
        appEl.querySelectorAll('[data-gcat]').forEach((b) => b.classList.toggle('active', b === btn));
        applyFilter();
      });
    });
    appEl.querySelector('#printGlossaryBtn').addEventListener('click', () => window.print());

    U.attachPillTabFades(appEl);
    applyFilter();
  }

  function renderCheatsheet(params) {
    setPageTitle('Cheat Sheet');
    const items = (cache.cheatsheet && cache.cheatsheet.items) || [];
    const categories = ['All', ...((cache.cheatsheet && cache.cheatsheet.categories) || [])];
    const initialQ = params.get('q') || '';
    let activeCat = 'All';

    // Render all cards once and filter IN-PLACE on keystroke (zero full re-render!)
    appEl.innerHTML = `
      <div class="page-hero">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
          <div>
            <span class="eyebrow">${items.length} Copy-Ready Snippets</span>
            <h1>NGINX Cheat Sheet</h1>
            <p>Instant in-place filtering, one-click copy, and clean print/PDF formatting.</p>
          </div>
          <button type="button" class="btn print-hide" id="printCheatBtn">Print / Save PDF</button>
        </div>
      </div>

      <div class="filter-row">
        <input type="search" id="cheatSearchInput" value="${U.escapeHtml(initialQ)}" placeholder="Filter commands & directives (e.g. reload, proxy, gzip, 429)…" aria-label="Filter cheat sheet">
        <span class="badge" id="cheatCountBadge">${items.length} snippets</span>
      </div>

      <div class="pill-tabs-wrap">
        <div class="pill-tabs" id="cheatCatTabs">
          ${categories.map((c) => `<button type="button" class="pill-tab ${c === activeCat ? 'active' : ''}" data-ccat="${U.escapeHtml(c)}">${U.escapeHtml(c)}</button>`).join('')}
        </div>
      </div>

      <div class="grid-2" id="cheatGrid">
        ${items.map((c) => `
          <article class="cheat-card" data-cat="${U.escapeHtml(c.category)}" data-hay="${U.escapeHtml(`${c.title} ${c.code} ${c.description} ${c.category}`.toLowerCase())}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong style="font-size:0.96rem;">${U.renderInlineMd(c.title)}</strong>
              <button type="button" class="copy-btn" data-cheat-id="${c.id}">Copy</button>
            </div>
            <pre><code>${U.highlightCode(c.code, c.category === 'CLI & Lifecycle' || c.code.trim().startsWith('sudo ') || c.code.trim().startsWith('curl ') ? 'bash' : 'nginx')}</code></pre>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.84rem;color:var(--text-muted);">
              <span>${U.renderInlineMd(c.description)}</span>
              <span class="badge" style="flex-shrink:0;">${U.escapeHtml(c.category)}</span>
            </div>
          </article>
        `).join('')}
      </div>
      <div class="empty-state" id="cheatEmpty" hidden>No commands or directives match your search. Try <code>nginx</code>, <code>ssl</code>, or <code>cache</code>.</div>
    `;

    const searchInput = appEl.querySelector('#cheatSearchInput');
    const countBadge = appEl.querySelector('#cheatCountBadge');
    const empty = appEl.querySelector('#cheatEmpty');
    const cards = [...appEl.querySelectorAll('#cheatGrid .cheat-card')];

    function filterInPlace() {
      const needle = searchInput.value.trim().toLowerCase();
      let shown = 0;
      for (const card of cards) {
        const catOk = activeCat === 'All' || card.getAttribute('data-cat') === activeCat;
        const textOk = !needle || card.getAttribute('data-hay').includes(needle);
        const visible = catOk && textOk;
        card.hidden = !visible;
        if (visible) shown += 1;
      }
      countBadge.textContent = `${shown} snippets`;
      empty.hidden = shown > 0;
    }

    searchInput.addEventListener('input', filterInPlace);
    appEl.querySelectorAll('[data-ccat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCat = btn.getAttribute('data-ccat');
        appEl.querySelectorAll('[data-ccat]').forEach((b) => b.classList.toggle('active', b === btn));
        filterInPlace();
      });
    });
    appEl.querySelectorAll('[data-cheat-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = items.find((x) => x.id === btn.getAttribute('data-cheat-id'));
        if (item) {
          U.copyText(item.code);
          U.flashCopyButton(btn);
        }
      });
    });
    appEl.querySelector('#printCheatBtn').addEventListener('click', () => window.print());

    U.attachPillTabFades(appEl);
    filterInPlace();
  }

  /* ==================== Router ==================== */
  async function renderRoute(rawUrl) {
    const seq = ++routeSeq;
    if (typeof activeCleanup === 'function') {
      activeCleanup();
      activeCleanup = null;
    }

    const urlObj = new URL(rawUrl, location.origin);
    const path = urlObj.pathname.replace(/\/+$/, '') || '/';
    highlightNav(path);

    try {
      await ensureCoreData();
    } catch {
      if (seq !== routeSeq) return;
      appEl.innerHTML = `<div class="empty-state"><h1>Unable to load data</h1><p>Check your connection or cached offline shell and refresh.</p></div>`;
      return;
    }
    if (seq !== routeSeq) return;

    if (path === '/') {
      renderHome();
    } else if (path === '/learn') {
      renderLearn(urlObj.searchParams);
    } else if (path.startsWith('/learn/')) {
      const slug = path.slice('/learn/'.length);
      const cleanup = await renderLesson(slug, seq);
      if (seq === routeSeq) activeCleanup = cleanup;
      else if (typeof cleanup === 'function') cleanup();
    } else if (path === '/sandbox') {
      setPageTitle('Interactive Playground');
      window.N4ASandbox.render(appEl, urlObj.searchParams.get('cmd') || '');
    } else if (path === '/builder') {
      setPageTitle('Config Studio & Tools');
      activeCleanup = window.N4AStudio.render(appEl, urlObj.searchParams.get('tab') || 'generator', urlObj.searchParams.get('viz') || 'location');
    } else if (path === '/projects') {
      renderProjects();
    } else if (path === '/glossary') {
      renderGlossary(urlObj.searchParams);
    } else if (path === '/cheatsheet') {
      renderCheatsheet(urlObj.searchParams);
    } else if (path === '/quiz') {
      setPageTitle('Smart Quizzes & Mock Exam');
      activeCleanup = window.N4AQuiz.render(appEl, cache.quizzes || []);
    } else if (path === '/profile') {
      setPageTitle('Progress & Certificate');
      window.N4AProfile.render(appEl, cache.lessons || []);
    } else {
      setPageTitle('Page Not Found');
      appEl.innerHTML = `<div class="empty-state"><h1>Page not found</h1><p>Let’s take you back to the home dashboard.</p><a href="/" data-nav class="btn btn-primary" style="margin-top:12px;">Go Home</a></div>`;
    }

    if (urlObj.hash) {
      const target = document.getElementById(urlObj.hash.slice(1));
      if (target) target.scrollIntoView();
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  function navigateTo(url, replace = false) {
    if (replace) history.replaceState({}, '', url);
    else history.pushState({}, '', url);
    renderRoute(url);
  }

  /* ==================== PWA Install & Service Worker ==================== */
  function isIosSafari() {
    const ua = navigator.userAgent || '';
    const isIos = /iPad|iPhone|iPod/.test(ua);
    const isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    return isIos && !isStandalone;
  }

  function initPwa() {
    const installBtn = document.getElementById('installBtn');
    if (isIosSafari() && installBtn) {
      installBtn.hidden = false;
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (installBtn) installBtn.hidden = false;
    });

    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (deferredInstallPrompt) {
          deferredInstallPrompt.prompt();
          await deferredInstallPrompt.userChoice;
          deferredInstallPrompt = null;
          installBtn.hidden = true;
        } else if (isIosSafari()) {
          openModal('iosInstallModal');
        }
      });
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((reg) => {
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                waitingWorker = newWorker;
                const toast = document.getElementById('updateToast');
                if (toast) toast.hidden = false;
              }
            });
          });
        })
        .catch(() => {
          // Ignore SW registration failures in unsupported contexts
        });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (waitingWorker) window.location.reload();
      });
    }

    const reloadSwBtn = document.getElementById('reloadSwBtn');
    if (reloadSwBtn) {
      reloadSwBtn.addEventListener('click', () => {
        if (waitingWorker) waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      });
    }
  }

  /* ==================== Global Listeners ==================== */
  function bindShell() {
    updateThemeIcon();

    document.getElementById('themeToggleBtn').addEventListener('click', toggleTheme);
    document.getElementById('fontDownBtn').addEventListener('click', () => stepFont(-1));
    document.getElementById('fontUpBtn').addEventListener('click', () => stepFont(1));

    const openSearch = () => {
      openModal('searchModal');
      const input = document.getElementById('globalSearchInput');
      if (input) {
        input.focus();
        runGlobalSearch(input.value);
      }
    };

    document.getElementById('openSearchBtn').addEventListener('click', openSearch);
    document.getElementById('closeSearchBtn').addEventListener('click', closeAllModals);
    document.getElementById('closeIosModalBtn').addEventListener('click', closeAllModals);

    document.getElementById('searchModal').addEventListener('click', (e) => {
      if (e.target.id === 'searchModal') closeAllModals();
    });
    document.getElementById('iosInstallModal').addEventListener('click', (e) => {
      if (e.target.id === 'iosInstallModal') closeAllModals();
    });

    const searchInput = document.getElementById('globalSearchInput');
    searchInput.addEventListener('input', () => runGlobalSearch(searchInput.value));
    searchInput.addEventListener('keydown', (e) => {
      const items = [...document.querySelectorAll('#globalSearchResults .search-result-item')];
      if (!items.length) return;
      let idx = items.findIndex((el) => el.classList.contains('active-result'));
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        items.forEach((el) => el.classList.remove('active-result'));
        idx = (idx + 1) % items.length;
        items[idx].classList.add('active-result');
        items[idx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        items.forEach((el) => el.classList.remove('active-result'));
        idx = idx <= 0 ? items.length - 1 : idx - 1;
        items[idx].classList.add('active-result');
        items[idx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && idx >= 0) {
        e.preventDefault();
        const href = items[idx].getAttribute('href');
        closeAllModals();
        if (href) navigateTo(href);
      }
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
      } else if (e.key === 'Escape') {
        closeAllModals();
      }
    });

    // SPA link interception
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[data-nav]');
      if (!link) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.target === '_blank') return;
      const href = link.getAttribute('href');
      if (!href || href.startsWith('http://') || href.startsWith('https://')) return;
      e.preventDefault();
      navigateTo(href);
    });

    window.addEventListener('popstate', () => renderRoute(location.href));
  }

  window.N4AApp = { navigateTo, renderRoute };

  bindShell();
  initPwa();
  renderRoute(location.href);
})();
