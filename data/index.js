'use strict';

const beginner = require('./tracks/beginner');
const intermediate = require('./tracks/intermediate');
const advanced = require('./tracks/advanced');
const glossary = require('./glossary');
const cheatsheet = require('./cheatsheet');
const quizzes = require('./quizzes');
const projects = require('./projects');

const tracks = [beginner, intermediate, advanced];
const allLessons = tracks.flatMap((t) =>
  t.lessons.map((lesson) => ({
    ...lesson,
    trackTitle: t.title,
    trackBadge: t.badge,
    trackColor: t.color,
  }))
);

const glossaryById = new Map(glossary.map((g) => [g.id, g]));

function getStats() {
  return {
    tracks: tracks.length,
    lessons: allLessons.length,
    glossaryTerms: glossary.length,
    cheatsheetCommands: cheatsheet.length,
    quizQuestions: quizzes.length,
    projects: projects.length,
  };
}

function getCurriculum() {
  return {
    tracks: tracks.map((t) => ({
      id: t.id,
      title: t.title,
      subtitle: t.subtitle,
      description: t.description,
      badge: t.badge,
      color: t.color,
      icon: t.icon,
      lessonCount: t.lessons.length,
      totalXp: t.lessons.reduce((sum, l) => sum + l.xp, 0),
      lessons: t.lessons.map((l) => ({
        slug: l.slug,
        id: l.id,
        track: l.track,
        order: l.order,
        title: l.title,
        summary: l.summary,
        duration: l.duration,
        xp: l.xp,
        icon: l.icon,
      })),
      commonMistakes: t.commonMistakes,
      interviewQA: t.interviewQA,
    })),
    stats: getStats(),
  };
}

function getLessonsList(trackFilter) {
  const list = trackFilter
    ? allLessons.filter((l) => l.track === trackFilter)
    : allLessons;
  return {
    lessons: list,
    total: list.length,
  };
}

function getLessonBySlug(slug) {
  const idx = allLessons.findIndex((l) => l.slug === slug);
  if (idx === -1) return null;
  const lesson = allLessons[idx];
  const prev = idx > 0 ? allLessons[idx - 1] : null;
  const next = idx < allLessons.length - 1 ? allLessons[idx + 1] : null;
  const resolvedTerms = (lesson.keyTerms || [])
    .map((id) => glossaryById.get(id))
    .filter(Boolean);

  return {
    lesson,
    resolvedTerms,
    prev: prev ? { slug: prev.slug, title: prev.title, track: prev.track, order: prev.order } : null,
    next: next ? { slug: next.slug, title: next.title, track: next.track, order: next.order } : null,
  };
}

function getGlossary({ q = '', category = '' } = {}) {
  const needle = q.trim().toLowerCase();
  const cat = category.trim().toLowerCase();
  const categories = [...new Set(glossary.map((g) => g.category))];
  const items = glossary.filter((g) => {
    if (cat && cat !== 'all' && g.category.toLowerCase() !== cat) return false;
    if (!needle) return true;
    return (
      g.term.toLowerCase().includes(needle) ||
      g.shortDef.toLowerCase().includes(needle) ||
      g.definition.toLowerCase().includes(needle) ||
      g.analogy.toLowerCase().includes(needle) ||
      g.category.toLowerCase().includes(needle)
    );
  });
  return { items, categories, total: items.length };
}

function getCheatsheet({ q = '', category = '' } = {}) {
  const needle = q.trim().toLowerCase();
  const cat = category.trim().toLowerCase();
  const categories = [...new Set(cheatsheet.map((c) => c.category))];
  const items = cheatsheet.filter((c) => {
    if (cat && cat !== 'all' && c.category.toLowerCase() !== cat) return false;
    if (!needle) return true;
    return (
      c.title.toLowerCase().includes(needle) ||
      c.code.toLowerCase().includes(needle) ||
      c.description.toLowerCase().includes(needle) ||
      c.category.toLowerCase().includes(needle)
    );
  });
  return { items, categories, total: items.length };
}

function getQuizzes(track = '') {
  const filter = track.trim().toLowerCase();
  const items =
    filter && filter !== 'all'
      ? quizzes.filter((q) => q.track.toLowerCase() === filter)
      : quizzes;
  return { items, total: items.length };
}

function getProjects() {
  return { items: projects, total: projects.length };
}

function snippet(text, needle) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!needle) return clean.slice(0, 120);
  const idx = clean.toLowerCase().indexOf(needle);
  if (idx === -1) return clean.slice(0, 120);
  const start = Math.max(0, idx - 32);
  const end = Math.min(clean.length, idx + needle.length + 72);
  return (start > 0 ? '…' : '') + clean.slice(start, end) + (end < clean.length ? '…' : '');
}

function search(rawQuery = '') {
  const needle = rawQuery.trim().toLowerCase();
  if (!needle) {
    return {
      query: rawQuery,
      total: 0,
      results: [],
      groups: { lessons: [], glossary: [], cheatsheet: [], projects: [], tools: [] },
    };
  }

  const toolsIndex = [
    { title: 'Interactive Playground', tab: '', url: '/sandbox', desc: 'Safe NGINX simulator with 6 guided XP labs and 3 debugging scenarios.' },
    { title: 'Config Generator', tab: 'generator', url: '/builder?tab=generator', desc: 'Generate static, SPA, reverse proxy, WebSocket, and load-balanced NGINX configs.' },
    { title: 'Config Linter & Analyzer', tab: 'linter', url: '/builder?tab=linter', desc: 'Paste any NGINX config for instant security, TLS, and performance findings.' },
    { title: 'Location Match Visualizer', tab: 'visualizer', url: '/builder?tab=visualizer', desc: 'Interactive visual simulator for `=`, `^~`, `~`, `~*`, and prefix location priority.' },
    { title: 'Command Composer', tab: 'composer', url: '/builder?tab=composer', desc: 'Visual builder for `nginx`, `curl`, `certbot`, and `ss` commands with Run in Sandbox.' },
  ];

  const matchedLessons = [];
  for (const lesson of allLessons) {
    const codeText = (lesson.sections || [])
      .filter((s) => s.type === 'code')
      .map((s) => `${s.heading} ${s.code}`)
      .join(' ');
    const proseText = (lesson.sections || [])
      .filter((s) => s.type === 'prose')
      .map((s) => `${s.heading} ${(s.paragraphs || []).join(' ')}`)
      .join(' ');
    const hay = `${lesson.title} ${lesson.summary} ${lesson.plainEnglish} ${proseText} ${codeText} ${lesson.proTip}`.toLowerCase();
    if (hay.includes(needle)) {
      matchedLessons.push({
        type: 'lesson',
        id: lesson.id,
        slug: lesson.slug,
        track: lesson.track,
        title: lesson.title,
        subtitle: `${lesson.trackBadge} · ${lesson.duration}`,
        preview: snippet(
          lesson.summary.toLowerCase().includes(needle)
            ? lesson.summary
            : codeText.toLowerCase().includes(needle)
              ? codeText
              : lesson.plainEnglish,
          needle
        ),
        url: `/learn/${lesson.slug}`,
      });
    }
  }

  const matchedGlossary = glossary
    .filter((g) => `${g.term} ${g.shortDef} ${g.definition} ${g.analogy} ${g.category}`.toLowerCase().includes(needle))
    .map((g) => ({
      type: 'glossary',
      id: g.id,
      title: g.term,
      subtitle: g.category,
      preview: snippet(g.shortDef, needle),
      url: `/glossary?q=${encodeURIComponent(g.term)}`,
    }));

  const matchedCheatsheet = cheatsheet
    .filter((c) => `${c.title} ${c.code} ${c.description} ${c.category}`.toLowerCase().includes(needle))
    .map((c) => ({
      type: 'cheatsheet',
      id: c.id,
      title: c.title,
      subtitle: c.category,
      preview: snippet(c.code, needle),
      url: `/cheatsheet?q=${encodeURIComponent(c.title)}`,
    }));

  const matchedProjects = projects
    .filter((p) => `${p.title} ${p.summary} ${p.level} ${p.architecture}`.toLowerCase().includes(needle))
    .map((p) => ({
      type: 'project',
      id: p.id,
      title: p.title,
      subtitle: `${p.level} Project · ${p.duration}`,
      preview: snippet(p.summary, needle),
      url: `/projects#${p.id}`,
    }));

  const matchedTools = toolsIndex
    .filter((t) => `${t.title} ${t.desc}`.toLowerCase().includes(needle))
    .map((t) => ({
      type: 'tool',
      id: t.url,
      title: t.title,
      subtitle: 'Interactive Tool',
      preview: t.desc,
      url: t.url,
    }));

  const results = [
    ...matchedLessons.slice(0, 12),
    ...matchedGlossary.slice(0, 10),
    ...matchedCheatsheet.slice(0, 10),
    ...matchedProjects.slice(0, 5),
    ...matchedTools.slice(0, 5),
  ];

  return {
    query: rawQuery,
    total:
      matchedLessons.length +
      matchedGlossary.length +
      matchedCheatsheet.length +
      matchedProjects.length +
      matchedTools.length,
    results,
    groups: {
      lessons: matchedLessons.slice(0, 12),
      glossary: matchedGlossary.slice(0, 10),
      cheatsheet: matchedCheatsheet.slice(0, 10),
      projects: matchedProjects.slice(0, 5),
      tools: matchedTools.slice(0, 5),
    },
  };
}

module.exports = {
  tracks,
  allLessons,
  glossary,
  cheatsheet,
  quizzes,
  projects,
  getStats,
  getCurriculum,
  getLessonsList,
  getLessonBySlug,
  getGlossary,
  getCheatsheet,
  getQuizzes,
  getProjects,
  search,
};
