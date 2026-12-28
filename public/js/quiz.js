/* global window, document */
(function (root) {
  'use strict';

  function render(container, allQuestions) {
    const U = root.N4AUtils;
    let mode = 'setup'; // setup | active | summary
    let sessionTitle = '';
    let questions = [];
    let index = 0;
    let selected = null;
    let score = 0;
    let isExam = false;
    let timerId = null;
    let remainingSec = 600;
    let missedThisRun = [];

    function stopTimer() {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
    }

    function formatTime(sec) {
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      return `${m}:${s}`;
    }

    function startSession(opts) {
      stopTimer();
      isExam = Boolean(opts.isExam);
      sessionTitle = opts.title;
      questions = opts.questions;
      index = 0;
      selected = null;
      score = 0;
      missedThisRun = [];
      remainingSec = 600;
      mode = 'active';
      if (isExam) {
        timerId = setInterval(() => {
          remainingSec -= 1;
          const badge = container.querySelector('#examTimerBadge');
          if (badge) badge.textContent = `⏱ ${formatTime(Math.max(0, remainingSec))}`;
          if (remainingSec <= 0) {
            finishSession();
          }
        }, 1000);
      }
      paint();
    }

    function finishSession() {
      stopTimer();
      mode = 'summary';
      const state = U.loadState();
      const pct = questions.length ? Math.round((score / questions.length) * 100) : 0;
      const earnedXp = score * (isExam ? 20 : 15);
      state.xp += earnedXp;

      const missedSet = new Set(state.missedQuizIds || []);
      for (const q of questions) {
        if (missedThisRun.includes(q.id)) missedSet.add(q.id);
        else missedSet.delete(q.id);
      }
      state.missedQuizIds = [...missedSet];
      state.quizHistory.push({
        date: new Date().toISOString(),
        title: sessionTitle,
        score,
        total: questions.length,
        pct,
      });
      if (isExam && (state.bestExamScore === null || pct > state.bestExamScore)) {
        state.bestExamScore = pct;
      }
      U.recordActivity(state);
      U.saveState(state);
      paint();
    }

    function paint() {
      const state = U.loadState();
      const missedCount = (state.missedQuizIds || []).length;

      const bCount = allQuestions.filter((q) => q.track === 'beginner').length;
      const iCount = allQuestions.filter((q) => q.track === 'intermediate').length;
      const aCount = allQuestions.filter((q) => q.track === 'advanced').length;

      if (mode === 'setup') {
        container.innerHTML = `
          <div class="page-hero">
            <span class="eyebrow">Active Recall</span>
            <h1>Smart NGINX Quizzes & Mock Exam</h1>
            <p>Questions are shuffled every round with plain-English explanations after every answer. Inline code and formatting render everywhere.</p>
          </div>

          <div class="grid-2" style="margin-bottom:18px;">
            <div class="card">
              <span class="badge badge-green">Track Quiz</span>
              <h2 style="margin-top:8px;">Beginner Track (${bCount} Qs)</h2>
              <p style="margin-bottom:14px;">CLI commands, architecture, ${U.renderInlineMd('`nginx.conf`')}, variables, error pages, and snippets.</p>
              <button type="button" class="btn btn-primary" data-start-track="beginner">Start Beginner Quiz</button>
            </div>
            <div class="card">
              <span class="badge badge-teal">Track Quiz</span>
              <h2 style="margin-top:8px;">Intermediate Track (${iCount} Qs)</h2>
              <p style="margin-bottom:14px;">${U.renderInlineMd('`location`')} priority, proxying, CORS, uploads, TLS, and Basic Auth.</p>
              <button type="button" class="btn btn-primary" data-start-track="intermediate">Start Intermediate Quiz</button>
            </div>
            <div class="card">
              <span class="badge badge-purple">Track Quiz</span>
              <h2 style="margin-top:8px;">Advanced Track (${aCount} Qs)</h2>
              <p style="margin-bottom:14px;">Proxy caching, rate limiting, HTTP/3, gRPC, canary, mTLS, and ${U.renderInlineMd('`stub_status`')}.</p>
              <button type="button" class="btn btn-primary" data-start-track="advanced">Start Advanced Quiz</button>
            </div>
            <div class="card" style="border-color: var(--amber);">
              <span class="badge badge-amber">Timed Certification Mock</span>
              <h2 style="margin-top:8px;">15 Mixed Questions · 10 Min</h2>
              <p style="margin-bottom:14px;">Simulate a real engineering screen. ${state.bestExamScore !== null ? `Best score: <strong>${state.bestExamScore}%</strong>.` : 'No attempts yet.'}</p>
              <button type="button" class="btn btn-primary" id="startExamBtn">Start Mock Exam</button>
            </div>
          </div>

          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
              <div>
                <h2 style="margin:0 0 4px;">Review Missed Questions (${missedCount})</h2>
                <p>Practice only the questions you missed previously until you master them all.</p>
              </div>
              <button type="button" class="btn" id="startMissedBtn" ${missedCount === 0 ? 'disabled' : ''}>Review Missed</button>
            </div>
          </div>
        `;

        container.querySelectorAll('[data-start-track]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const track = btn.getAttribute('data-start-track');
            const pool = U.shuffle(allQuestions.filter((q) => q.track === track));
            startSession({ title: `${track[0].toUpperCase() + track.slice(1)} Track Quiz`, questions: pool, isExam: false });
          });
        });

        container.querySelector('#startExamBtn').addEventListener('click', () => {
          const pool = U.shuffle(allQuestions).slice(0, 15);
          startSession({ title: 'Timed Mock Certification Exam', questions: pool, isExam: true });
        });

        container.querySelector('#startMissedBtn').addEventListener('click', () => {
          const missedSet = new Set(U.loadState().missedQuizIds || []);
          const pool = U.shuffle(allQuestions.filter((q) => missedSet.has(q.id)));
          if (pool.length) startSession({ title: 'Review Missed Questions', questions: pool, isExam: false });
        });
        return;
      }

      if (mode === 'active') {
        const q = questions[index];
        const pct = Math.round(((index) / questions.length) * 100);
        container.innerHTML = `
          <div class="page-hero">
            <span class="eyebrow">${U.escapeHtml(sessionTitle)}</span>
            <h1>Question ${index + 1} of ${questions.length}</h1>
            <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px;">
              <span class="badge badge-green">Score: ${score}/${questions.length}</span>
              <span class="badge badge-info">${U.escapeHtml(q.track)} · ${U.escapeHtml(q.difficulty)}</span>
              ${isExam ? `<span class="badge badge-amber" id="examTimerBadge">⏱ ${formatTime(remainingSec)}</span>` : ''}
            </div>
          </div>

          <div class="progress-bar" style="margin-bottom:18px;"><div class="progress-fill" style="width:${pct}%;"></div></div>

          <section class="card" style="max-width:780px;">
            <h2 style="font-size:1.2rem;line-height:1.45;">${U.renderInlineMd(q.question)}</h2>
            <div style="margin-top:14px;">
              ${q.options.map((opt, idx) => {
                let cls = 'quiz-option';
                if (selected !== null) {
                  if (idx === q.answer) cls += ' correct';
                  else if (idx === selected && idx !== q.answer) cls += ' wrong';
                }
                return `<button type="button" class="${cls}" data-ans-idx="${idx}" ${selected !== null ? 'disabled' : ''}>${U.renderInlineMd(opt)}</button>`;
              }).join('')}
            </div>

            ${selected !== null ? `
              <div class="quiz-feedback">
                <strong>${selected === q.answer ? '✅ Correct!' : '❌ Not quite — here is why:'}</strong>
                <div style="margin-top:4px;">${U.renderInlineMd(q.explanation)}</div>
              </div>
              <div style="display:flex;justify-content:space-between;margin-top:16px;gap:10px;flex-wrap:wrap;">
                <button type="button" class="btn" id="quitQuizBtn">Exit</button>
                <button type="button" class="btn btn-primary" id="nextQBtn">${index < questions.length - 1 ? 'Next Question →' : 'See Final Score'}</button>
              </div>
            ` : `
              <div style="margin-top:16px;">
                <button type="button" class="btn" id="quitQuizBtn">Exit</button>
              </div>
            `}
          </section>
        `;

        container.querySelectorAll('[data-ans-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            selected = Number(btn.getAttribute('data-ans-idx'));
            if (selected === q.answer) {
              score += 1;
            } else {
              missedThisRun.push(q.id);
            }
            paint();
          });
        });
        container.querySelector('#quitQuizBtn').addEventListener('click', () => {
          stopTimer();
          mode = 'setup';
          paint();
        });
        const nextBtn = container.querySelector('#nextQBtn');
        if (nextBtn) {
          nextBtn.addEventListener('click', () => {
            if (index < questions.length - 1) {
              index += 1;
              selected = null;
              paint();
            } else {
              finishSession();
            }
          });
        }
        return;
      }

      // Summary mode
      const pct = questions.length ? Math.round((score / questions.length) * 100) : 0;
      const earnedXp = score * (isExam ? 20 : 15);
      container.innerHTML = `
        <div class="page-hero">
          <span class="eyebrow">Results</span>
          <h1>${pct >= 80 ? 'Awesome mastery!' : 'Solid practice round!'}</h1>
          <p>${U.escapeHtml(sessionTitle)} complete.</p>
        </div>
        <section class="card" style="max-width:600px;">
          <div class="stat-value" style="font-size:2.6rem;">${score} / ${questions.length} (${pct}%)</div>
          <p style="margin:8px 0 18px;">You earned <strong>+${earnedXp} XP</strong>. ${missedThisRun.length ? `${missedThisRun.length} missed question(s) added to your Review Missed queue.` : 'Perfect round — zero missed questions!'}</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="backToQuizzesBtn">Back to Quizzes</button>
            <a href="/profile" data-nav class="btn">View Progress</a>
          </div>
        </section>
      `;

      container.querySelector('#backToQuizzesBtn').addEventListener('click', () => {
        mode = 'setup';
        paint();
      });
    }

    paint();
    return stopTimer;
  }

  root.N4AQuiz = { render };
})(typeof window !== 'undefined' ? window : globalThis);
