/* global window, document, navigator, FileReader */
(function (root) {
  'use strict';

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function buildCertificateDataUrl(name, rankTitle, xp, lessonsCount, dateStr, totalLessons = 36) {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 760;
    const ctx = canvas.getContext('2d');

    // Deep emerald/slate background gradient
    const grad = ctx.createLinearGradient(0, 0, 1200, 760);
    grad.addColorStop(0, '#051d17');
    grad.addColorStop(0.55, '#0b2530');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1200, 760);

    // Ornate double border
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 6;
    ctx.strokeRect(32, 32, 1136, 696);
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, 1104, 664);

    // Top badge
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NGINX FOR ALL · CERTIFICATE OF COMPLETION', 600, 130);

    // Hexagon logo mark
    ctx.beginPath();
    const cx = 600;
    const cy = 205;
    const r = 42;
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 180) * (60 * i - 30);
      const x = cx + r * Math.cos(angle);
      const y = cy + r * Math.sin(angle);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#009639';
    ctx.fill();
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(585, 223);
    ctx.lineTo(585, 187);
    ctx.lineTo(615, 223);
    ctx.lineTo(615, 187);
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('This certifies that', 600, 305);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 54px system-ui, -apple-system, sans-serif';
    ctx.fillText(name || 'NGINX Learner', 600, 378);

    // Underline
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(280, 405);
    ctx.lineTo(920, 405);
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('has actively trained across the Beginner, Intermediate & Advanced NGINX tracks', 600, 458);

    // Stats strip
    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
    ctx.fillRect(190, 496, 820, 88);
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(190, 496, 820, 88);

    ctx.fillStyle = '#6ee7b7';
    ctx.font = '800 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(rankTitle, 340, 536);
    ctx.fillText(`${xp} XP`, 600, 536);
    ctx.fillText(`${lessonsCount} / ${totalLessons} Lessons`, 860, 536);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 14px system-ui, -apple-system, sans-serif';
    ctx.fillText('RANK ACHIEVED', 340, 564);
    ctx.fillText('EXPERIENCE', 600, 564);
    ctx.fillText('LESSONS COMPLETED', 860, 564);

    // Footer metadata
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Issued offline: ${dateStr}`, 90, 665);
    ctx.textAlign = 'right';
    ctx.fillText('NGINX for All · Zero-Dependency PWA', 1110, 665);

    return canvas.toDataURL('image/png');
  }

  function render(container, allLessons) {
    const U = root.N4AUtils;
    let storageLabel = 'Checking…';
    let lastCertDataUrl = null;

    async function loadStorageEstimate() {
      if (navigator.storage && navigator.storage.estimate) {
        try {
          const est = await navigator.storage.estimate();
          storageLabel = `${formatBytes(est.usage || 0)} used of ${formatBytes(est.quota || 0)}`;
        } catch {
          storageLabel = 'Estimate unavailable';
        }
      } else {
        storageLabel = 'Not supported by browser';
      }
      const el = container.querySelector('#storageEstimateValue');
      if (el) el.textContent = storageLabel;
    }

    function paint() {
      const state = U.loadState();
      const { current, next } = U.getRank(state.xp);
      const streak = U.calcStreak(state.streakDays);
      const days = U.last7Days(state.streakDays);
      const rankPct = next
        ? Math.min(100, Math.round(((state.xp - current.minXp) / (next.minXp - current.minXp)) * 100))
        : 100;
      const highContrast = document.documentElement.getAttribute('data-code-contrast') === 'high';
      const bookmarkedLessons = (state.bookmarks || [])
        .map((slug) => allLessons.find((l) => l.slug === slug))
        .filter(Boolean);

      container.innerHTML = `
        <div class="page-hero">
          <span class="eyebrow">Progress & Offline Settings</span>
          <h1>Your Learning Profile</h1>
          <p>Everything is stored privately in your browser — export a JSON backup anytime or generate an offline PNG completion certificate.</p>
        </div>

        <div class="profile-grid">
          <section class="card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
              <div>
                <div style="font-size:2rem;line-height:1;">${current.badge}</div>
                <h2 style="margin:6px 0 2px;">${U.escapeHtml(current.title)}</h2>
                <p><strong>${state.xp} XP</strong> total</p>
              </div>
              <div style="text-align:right;">
                <div class="stat-value">${streak}</div>
                <div class="stat-label">Day Streak</div>
              </div>
            </div>
            <div style="margin-top:14px;">
              <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--text-muted);margin-bottom:5px;">
                <span>Rank Progress</span>
                <span>${next ? `${next.minXp - state.xp} XP to ${next.title}` : 'Max Rank Reached!'}</span>
              </div>
              <div class="progress-bar"><div class="progress-fill" style="width:${rankPct}%;"></div></div>
            </div>

            <div class="stat-strip" style="margin:16px 0 0;grid-template-columns:repeat(3,minmax(0,1fr));">
              <div class="stat-card"><div class="stat-value">${state.completedLessons.length}</div><div class="stat-label">Lessons</div></div>
              <div class="stat-card"><div class="stat-value">${state.completedLabs.length + state.completedDebugs.length}</div><div class="stat-label">Labs/Debug</div></div>
              <div class="stat-card"><div class="stat-value">${state.completedProjects.length}</div><div class="stat-label">Projects</div></div>
            </div>

            <h3 style="margin:18px 0 6px;font-size:0.95rem;">7-Day Study Streak</h3>
            <div class="streak-grid">
              ${days.map((d) => `
                <div class="streak-day ${d.active ? 'active' : ''}">
                  <div>${d.label}</div>
                  <div style="margin-top:3px;">${d.dayNum}</div>
                </div>
              `).join('')}
            </div>
          </section>

          <section class="card">
            <h2>Offline Certificate (PNG)</h2>
            <p style="font-size:0.9rem;margin-bottom:12px;">Generated 100% locally via HTML5 ${U.renderInlineMd('`<canvas>`')} — zero external servers.</p>
            <div class="form-group">
              <label for="certNameInput">Your Name on Certificate</label>
              <input type="text" id="certNameInput" placeholder="e.g. Alex Rivera" value="${U.escapeHtml(state.learnerName || '')}">
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary" id="generateCertBtn">Generate Certificate</button>
              <button type="button" class="btn" id="downloadCertBtn" ${lastCertDataUrl ? '' : 'hidden'}>Download PNG</button>
            </div>
            <div class="cert-preview-wrap" id="certPreviewWrap"></div>
          </section>

          <section class="card">
            <h2>Saved Bookmarks (${bookmarkedLessons.length})</h2>
            ${bookmarkedLessons.length === 0
              ? '<p>Bookmark any lesson while reading to keep it pinned right here for quick review.</p>'
              : `<div style="display:grid;gap:8px;margin-top:8px;">
                  ${bookmarkedLessons.map((l) => `
                    <a href="/learn/${l.slug}" data-nav class="finding-item" style="display:flex;justify-content:space-between;align-items:center;gap:10px;text-decoration:none;color:inherit;margin:0;">
                      <strong>${U.renderInlineMd(l.title)}</strong>
                      <span class="badge badge-info">${U.escapeHtml(l.trackBadge)}</span>
                    </a>
                  `).join('')}
                </div>`
            }
          </section>

          <section class="card">
            <h2>Preferences, Storage & Backup</h2>
            <label class="toggle-item" style="margin:10px 0 14px;">
              <input type="checkbox" id="highContrastToggle" ${highContrast ? 'checked' : ''}>
              <span>High-Contrast Code Theme (pure black background)</span>
            </label>

            <div class="finding-item" style="margin-bottom:14px;">
              <strong>Offline Cache Storage:</strong>
              <span id="storageEstimateValue" style="color:var(--text-muted);">${U.escapeHtml(storageLabel)}</span>
            </div>

            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn" id="exportJsonBtn">Export Backup JSON</button>
              <label class="btn" style="cursor:pointer;">
                Import Backup JSON
                <input type="file" id="importJsonInput" accept="application/json" hidden>
              </label>
              <button type="button" class="btn btn-danger" id="resetAllBtn">Reset All Progress</button>
            </div>
          </section>
        </div>
      `;

      // Dynamically inject <img> ONLY after generation (never leave empty src <img>)
      if (lastCertDataUrl) {
        const wrap = container.querySelector('#certPreviewWrap');
        const img = document.createElement('img');
        img.src = lastCertDataUrl;
        img.alt = 'NGINX for All completion certificate preview';
        wrap.appendChild(img);
      }

      container.querySelector('#generateCertBtn').addEventListener('click', () => {
        const name = container.querySelector('#certNameInput').value.trim() || 'NGINX Learner';
        const st = U.loadState();
        st.learnerName = name;
        U.saveState(st);
        const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        lastCertDataUrl = buildCertificateDataUrl(name, current.title, st.xp, st.completedLessons.length, dateStr, allLessons.length);
        paint();
        U.showToast('Certificate generated!');
      });

      const dlBtn = container.querySelector('#downloadCertBtn');
      if (dlBtn) {
        dlBtn.addEventListener('click', () => {
          if (!lastCertDataUrl) return;
          const a = document.createElement('a');
          a.href = lastCertDataUrl;
          a.download = 'nginx-for-all-certificate.png';
          document.body.appendChild(a);
          a.click();
          a.remove();
        });
      }

      container.querySelector('#highContrastToggle').addEventListener('change', (e) => {
        const val = e.target.checked ? 'high' : 'normal';
        document.documentElement.setAttribute('data-code-contrast', val);
        try {
          window.localStorage.setItem('n4a_code_contrast', val);
        } catch {
          // ignore
        }
        U.showToast(val === 'high' ? 'High-contrast code theme enabled.' : 'Standard code theme restored.');
      });

      container.querySelector('#exportJsonBtn').addEventListener('click', () => {
        U.downloadFile('nginx-for-all-backup.json', JSON.stringify(U.loadState(), null, 2), 'application/json');
      });

      container.querySelector('#importJsonInput').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result));
            U.saveState({ ...U.defaultState(), ...parsed });
            U.showToast('Backup imported successfully!');
            paint();
          } catch {
            U.showToast('Invalid JSON backup file.');
          }
        };
        reader.readAsText(file);
      });

      container.querySelector('#resetAllBtn').addEventListener('click', () => {
        U.saveState(U.defaultState());
        lastCertDataUrl = null;
        U.showToast('All local progress has been reset.');
        paint();
      });

      loadStorageEstimate();
    }

    paint();
  }

  root.N4AProfile = { render, buildCertificateDataUrl };
})(typeof window !== 'undefined' ? window : globalThis);
