/* global window, document, navigator, localStorage, Blob, URL */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'n4a_progress_v1';

  const RANKS = [
    { minXp: 0, title: 'Curiosity Explorer', badge: '🌱' },
    { minXp: 250, title: 'Static Site Builder', badge: '🧭' },
    { minXp: 650, title: 'Proxy Apprentice', badge: '🔀' },
    { minXp: 1200, title: 'TLS & Routing Engineer', badge: '🔐' },
    { minXp: 1900, title: 'Edge Performance Pro', badge: '⚡' },
    { minXp: 2700, title: 'NGINX Architect', badge: '🏆' },
  ];

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Inline markdown renderer:
   * Protects `code` spans first so underscores/asterisks inside code are never parsed as italic/bold.
   */
  function renderInlineMd(raw) {
    const placeholders = [];
    let safe = escapeHtml(String(raw ?? ''));

    // 1. Protect inline `code` spans first
    safe = safe.replace(/`([^`\n]+)`/g, (_, inner) => {
      const idx = placeholders.length;
      placeholders.push(`<code>${inner}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });

    // 2. Bold **text**
    safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    // 3. Italic *text* (only outside code spans)
    safe = safe.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');

    // 4. Restore code spans
    safe = safe.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => placeholders[Number(idx)] || '');

    return safe;
  }

  function todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function defaultState() {
    return {
      xp: 0,
      completedLessons: [],
      completedLabs: [],
      completedDebugs: [],
      completedProjects: [],
      bookmarks: [],
      missedQuizIds: [],
      bestExamScore: null,
      quizHistory: [],
      streakDays: [],
      learnerName: '',
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return { ...defaultState(), ...(parsed && typeof parsed === 'object' ? parsed : {}) };
    } catch {
      return defaultState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  function recordActivity(state) {
    const today = todayKey();
    if (!state.streakDays.includes(today)) {
      state.streakDays.push(today);
      if (state.streakDays.length > 60) {
        state.streakDays = state.streakDays.slice(-60);
      }
    }
  }

  function addXp(amount, label) {
    const state = loadState();
    state.xp = (state.xp || 0) + Number(amount || 0);
    recordActivity(state);
    saveState(state);
    if (label) {
      showToast(`+${amount} XP · ${label}`);
    }
    return state;
  }

  function getRank(xp) {
    let current = RANKS[0];
    let next = RANKS[1] || null;
    for (let i = 0; i < RANKS.length; i++) {
      if (xp >= RANKS[i].minXp) {
        current = RANKS[i];
        next = RANKS[i + 1] || null;
      }
    }
    return { current, next };
  }

  function calcStreak(streakDays) {
    const set = new Set(streakDays || []);
    let count = 0;
    const cursor = new Date();
    // Allow streak to stay alive if today hasn't been logged yet but yesterday was
    const toKey = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!set.has(toKey(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (set.has(toKey(cursor))) {
      count += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }

  function last7Days(streakDays) {
    const set = new Set(streakDays || []);
    const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const result = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      result.push({ key, label: labels[d.getDay()], dayNum: d.getDate(), active: set.has(key) });
    }
    return result;
  }

  let toastTimer = null;
  function showToast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2600);
  }

  async function copyText(text, successMsg = 'Copied to clipboard!') {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast(successMsg);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(successMsg);
      return true;
    } catch {
      showToast('Copy failed — please select manually.');
      return false;
    }
  }

  function downloadFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Downloaded ${filename}`);
  }

  /**
   * Adds dynamic left/right scroll-fade mask classes to horizontal `.pill-tabs` on < 768px
   */
  function attachPillTabFades(container) {
    const wraps = (container || document).querySelectorAll('.pill-tabs-wrap');
    wraps.forEach((wrap) => {
      const scroller = wrap.querySelector('.pill-tabs');
      if (!scroller) return;
      const update = () => {
        if (window.innerWidth >= 768) {
          wrap.classList.remove('fade-left', 'fade-right');
          return;
        }
        const max = scroller.scrollWidth - scroller.clientWidth;
        wrap.classList.toggle('fade-left', scroller.scrollLeft > 6);
        wrap.classList.toggle('fade-right', max > 6 && scroller.scrollLeft < max - 6);
      };
      // Ensure active pill tab is scrolled cleanly into view on narrow viewports
      if (window.innerWidth < 768) {
        const activeTab = scroller.querySelector('.pill-tab.active');
        if (activeTab && activeTab.scrollIntoView) {
          const targetLeft = Math.max(0, activeTab.offsetLeft - (scroller.clientWidth - activeTab.offsetWidth) / 2);
          scroller.scrollLeft = targetLeft;
        }
      }
      scroller.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update, { passive: true });
      update();
    });
  }

  function flashCopyButton(btn, label = 'Copied ✓') {
    if (!btn) return;
    const prev = btn.getAttribute('data-orig-label') || btn.textContent;
    btn.setAttribute('data-orig-label', prev);
    btn.textContent = label;
    btn.classList.add('copied');
    if (btn._copyTimer) clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(() => {
      btn.textContent = prev;
      btn.classList.remove('copied');
    }, 1500);
  }

  function highlightLine(rawLine, language = 'nginx') {
    const line = String(rawLine ?? '');
    const trimmed = line.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('#')) {
      return `<span class="tok-comment">${escapeHtml(line)}</span>`;
    }

    const tokens = [];
    const stash = (cls, text) => {
      const idx = tokens.length;
      tokens.push(`<span class="${cls}">${escapeHtml(text)}</span>`);
      return `\u0000T${idx}\u0000`;
    };

    let work = line;

    // Inline trailing comment (preceded by whitespace)
    let commentPart = '';
    const hashIdx = work.search(/\s+#/);
    if (hashIdx !== -1 && !/["'][^"']*#/.test(work.slice(0, hashIdx + 2))) {
      commentPart = work.slice(hashIdx);
      work = work.slice(0, hashIdx);
    }

    // Quoted strings
    work = work.replace(/"[^"]*"|'[^']*'/g, (m) => stash('tok-string', m));

    // Variables ($host, $uri, $1, etc.)
    work = work.replace(/\$[a-zA-Z0-9_]+/g, (m) => stash('tok-var', m));

    if (language === 'bash' || language === 'sh') {
      work = work.replace(/\s(--?[a-zA-Z0-9-]+)/g, (m, flag) => m.replace(flag, stash('tok-flag', flag)));
      work = work.replace(/(^|\s|&&|\|\||\|)(sudo|nginx|curl|systemctl|ss|grep|tail|head|ls|cat|ln|rm|chmod|chown|certbot|htpasswd|namei|jq|echo|tee|mkdir)\b/g,
        (_, pre, cmd) => `${pre}${stash('tok-directive', cmd)}`);
      work = work.replace(/(&&|\|\||\|)/g, (m) => stash('tok-block', m));
    } else {
      // NGINX context/block keywords
      work = work.replace(/\b(http|events|server|location|upstream|map|if|limit_except|split_clients|types)\b(?=\s|\{|\/|=|\^|~)/g,
        (m) => stash('tok-block', m));
      // First directive word on the line
      work = work.replace(/^(\s*)([a-z_][a-z0-9_]*)(?=\s|;)/i,
        (_, sp, dir) => `${sp}${stash('tok-directive', dir)}`);
      // Numbers with optional units (443, 10m, 3600s, 1y, 5r/s)
      work = work.replace(/\b(\d+[smhdwykMG]?(?:\/[sm])?)\b/g, (m) => stash('tok-num', m));
    }

    let escaped = escapeHtml(work);
    escaped = escaped.replace(/\u0000T(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] || '');
    if (commentPart) {
      escaped += `<span class="tok-comment">${escapeHtml(commentPart)}</span>`;
    }
    return escaped;
  }

  function highlightCode(rawCode, language = 'nginx') {
    const lines = String(rawCode ?? '').split('\n');
    return lines.map((line) => highlightLine(line, language)).join('\n');
  }

  function highlightInteractiveCode(rawCode, language = 'nginx') {
    const lines = String(rawCode ?? '').split('\n');
    // Join with '' because .code-line is display: block (joining with '\n' double-spaces inside <pre>)
    return lines
      .map((line, i) => `<span class="code-line" data-line-idx="${i}">${highlightLine(line, language) || ' '}</span>`)
      .join('');
  }

  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  root.N4AUtils = {
    STORAGE_KEY,
    RANKS,
    escapeHtml,
    renderInlineMd,
    todayKey,
    defaultState,
    loadState,
    saveState,
    recordActivity,
    addXp,
    getRank,
    calcStreak,
    last7Days,
    showToast,
    copyText,
    flashCopyButton,
    highlightCode,
    highlightInteractiveCode,
    downloadFile,
    attachPillTabFades,
    shuffle,
  };
})(typeof window !== 'undefined' ? window : globalThis);
