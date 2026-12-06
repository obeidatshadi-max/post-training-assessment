// ── Insights tab: how well did people understand? ──────────────
// Works from each submission's own copy of the questions (questions_snapshot),
// so editing the bank later never changes past results.
// Uses el(), SESSIONS (admin-bank.js) and allSubmissions (admin.js).

// Each answer falls in one of four groups, from right/wrong × how sure the person was.
const GROUPS = [
  { key: 'mastered',      label: 'Right and sure',    hint: 'they know it',                   color: '#0E7490' },
  { key: 'unsure',        label: 'Right but unsure',  hint: 'thought or guessed',             color: '#67E8F9' },
  { key: 'gap',           label: 'Wrong and unsure',  hint: 'they know they don\'t know',     color: '#C4B5FD' },
  { key: 'misconception', label: 'Wrong but sure',    hint: 'a wrong belief: fix these first', color: '#6D28D9' }
];

function classifyAnswer(isCorrect, conf) {
  if (!conf) return null; // submitted before confidence was asked
  if (isCorrect) return conf === 'sure' ? 'mastered' : 'unsure';
  return conf === 'sure' ? 'misconception' : 'gap';
}

const pct = (a, b) => (b ? Math.round(a * 100 / b) : 0);
const avg = list => (list.length ? (list.reduce((s, v) => s + v, 0) / list.length) : null);
const ROLE_EN = { rep: 'Medical rep', senior: 'Senior rep / Specialist', kam: 'Key account manager', manager: 'Supervisor / Manager', other: 'Other' };
const YEARS_EN = { lt1: '< 1 year', '1-3': '1–3 years', '3-5': '3–5 years', '5-10': '5–10 years', '10p': '10+ years' };
const regionName = code => ((typeof REGIONS !== 'undefined' ? REGIONS : []).find(r => r[0] === code) || [code, code])[1];

function fillInsightsSession() {
  const sel = document.getElementById('insSession');
  if (!sel) return;
  const keep = sel.value;
  const subs = typeof allSubmissions !== 'undefined' ? allSubmissions : [];
  // Sessions with the newest submission first
  const latest = id => subs.filter(r => r.session_id === id).reduce((m, r) => (r.created_at > m ? r.created_at : m), '');
  const list = [...SESSIONS].sort((a, b) => latest(b.id).localeCompare(latest(a.id)));
  sel.replaceChildren(...list.map(s => el('option', { value: s.id,
    text: s.name + ' (' + subs.filter(r => r.session_id === s.id).length + ')' })));
  if (keep && list.some(s => s.id === keep)) sel.value = keep;
}

function renderInsights() {
  const box = document.getElementById('insBody');
  if (!box) return;
  fillInsightsSession();
  const sessionId = document.getElementById('insSession').value;
  const rows = (typeof allSubmissions !== 'undefined' ? allSubmissions : []).filter(r => r.session_id === sessionId);
  if (!rows.length) {
    box.replaceChildren(el('div', { class: 'empty-note', text: 'Nobody has answered this quiz yet.' }));
    return;
  }
  const session = (typeof SESSIONS !== 'undefined' ? SESSIONS : []).find(x => x.id === sessionId);
  const cmp = compareRows(rows);

  // ── Walk every answer once ──
  const qStats = new Map();    // qid -> stats
  const topicStats = new Map();
  const groupCount = { mastered: 0, unsure: 0, gap: 0, misconception: 0 };
  let withConf = 0;
  const people = [];
  rows.forEach(r => {
    const conf = r.confidence || {};
    const hasConf = Object.keys(conf).length > 0;
    if (hasConf) withConf++;
    let mis = 0;
    (r.questions_snapshot || []).forEach(q => {
      const key = (r.answers || {})[q.id];
      const ok = key === q.correct;
      let s = qStats.get(q.id);
      if (!s) {
        s = { q, n: 0, right: 0, wrong: {}, confN: 0, mis: 0 };
        qStats.set(q.id, s);
      }
      s.n++;
      if (ok) s.right++; else if (key) s.wrong[key] = (s.wrong[key] || 0) + 1;
      let tp = topicStats.get(q.topic || 'General');
      if (!tp) { tp = { n: 0, right: 0, confN: 0, mis: 0 }; topicStats.set(q.topic || 'General', tp); }
      tp.n++; if (ok) tp.right++;
      const g = classifyAnswer(ok, conf[q.id]);
      if (g) {
        groupCount[g]++; s.confN++; tp.confN++;
        if (g === 'misconception') { s.mis++; tp.mis++; mis++; }
      }
    });
    people.push({ r, mis });
  });
  const totalGrouped = Object.values(groupCount).reduce((a, b) => a + b, 0);
  const relevance = rows.map(r => (r.ratings || {}).relevance).filter(Number.isFinite);
  const apply = rows.map(r => (r.ratings || {}).apply).filter(Number.isFinite);
  const fmt5 = list => (list.length ? avg(list).toFixed(1) + ' / 5' : '—');

  // ── KPI cards ──
  const kpi = (num, label, sub) => el('div', { class: 'stat-card' },
    el('div', { class: 'stat-num', text: num }), el('div', { class: 'stat-label', text: label }),
    sub ? el('div', { class: 'stat-sub', text: sub }) : null);
  const kpis = el('div', { class: 'stats-grid ins-kpis' },
    kpi(String(rows.length), 'People'),
    kpi(Math.round(avg(rows.map(r => r.score_pct))) + '%', 'Average score'),
    kpi(totalGrouped ? pct(groupCount.misconception, totalGrouped) + '%' : '—', 'Wrong but sure',
      totalGrouped ? groupCount.misconception + ' of ' + totalGrouped + ' answers' : 'not asked yet'),
    kpi(fmt5(relevance), 'Useful for work', relevance.length + ' answers'),
    kpi(fmt5(apply), 'Ready to use it', apply.length + ' answers'));

  // ── Understanding map (stacked bar) ──
  const older = rows.length - withConf;
  const map = el('div', { class: 'ins-card' },
    el('h3', { text: 'Right or wrong, and how sure' }),
    el('p', { class: 'ins-note', text: 'Every answer, by right/wrong and how sure the person was. "Wrong but sure" needs the most attention.' +
      (older ? ' ' + older + ' submission(s) from before confidence was asked are not included here.' : '') }),
    totalGrouped ? el('div', { class: 'stack-bar' }, ...GROUPS.filter(g => groupCount[g.key]).map(g =>
      el('div', { class: 'stack-seg', style: 'width:' + (groupCount[g.key] * 100 / totalGrouped) + '%;background:' + g.color,
        title: g.label + ': ' + groupCount[g.key] }))) : el('div', { class: 'empty-note', text: 'No confidence data yet.' }),
    el('div', { class: 'legend' }, ...GROUPS.map(g => el('div', { class: 'legend-item' },
      el('span', { class: 'legend-dot', style: 'background:' + g.color }),
      el('strong', { text: g.label + ' ' + pct(groupCount[g.key], totalGrouped) + '%' }),
      el('span', { class: 'legend-hint', text: ' · ' + g.hint + ' (' + groupCount[g.key] + ')' })))));

  // ── Topic mastery ──
  const topicRows = [...topicStats.entries()].sort((a, b) => pct(a[1].right, a[1].n) - pct(b[1].right, b[1].n));
  const topics = el('div', { class: 'ins-card' },
    el('h3', { text: 'How well each topic was understood (weakest first)' }),
    ...topicRows.map(([name, s]) => el('div', { class: 'bar-row' },
      el('div', { class: 'bar-label', text: name }),
      el('div', { class: 'bar-track' }, el('div', { class: 'bar-fill', style: 'width:' + pct(s.right, s.n) + '%' })),
      el('div', { class: 'bar-value', text: pct(s.right, s.n) + '% right' }),
      el('div', { class: 'bar-sub', text: (s.confN ? pct(s.mis, s.confN) + '% wrong but sure · ' : '') + s.n + ' answers' }))));

  // ── Question analysis ──
  const qRows = [...qStats.values()].sort((a, b) => pct(a.right, a.n) - pct(b.right, b.n));
  const table = el('table', { class: 'ins-table' },
    el('thead', {}, el('tr', {}, ...['Question', '% right', 'Most chosen wrong answer', 'Sure but wrong'].map(h => el('th', { text: h })))),
    el('tbody', {}, ...qRows.map(s => {
      const top = Object.entries(s.wrong).sort((a, b) => b[1] - a[1])[0];
      const opt = top ? s.q.options.find(o => o.key === top[0]) : null;
      const misPct = s.confN ? pct(s.mis, s.confN) : null;
      return el('tr', {},
        el('td', {}, el('div', { text: s.q.en }), el('small', { class: 'text-muted', text: (s.q.topic || '') + ' · ' + s.n + ' answers' })),
        el('td', {}, el('span', { class: 'badge ' + (pct(s.right, s.n) >= 70 ? 'badge-green' : pct(s.right, s.n) >= 50 ? 'badge-amber' : 'badge-red'),
          text: pct(s.right, s.n) + '%' })),
        el('td', { text: opt ? top[0].toUpperCase() + ') ' + opt.en + ' — ' + pct(top[1], s.n) + '%' : '—' }),
        el('td', {}, misPct == null ? '—' : el('span', { class: 'mis-pill' + (misPct >= 25 ? ' high' : ''), text: misPct + '%' })));
    })));
  const questions = el('div', { class: 'ins-card' },
    el('h3', { text: 'Each question (hardest first)' }),
    el('p', { class: 'ins-note', text: 'The most chosen wrong answer shows what to explain again. "Sure but wrong" of 25% or more is highlighted.' }),
    el('div', { class: 'table-wrap' }, table));

  // ── People to follow up: 2+ answers wrong while sure ──
  const follow = people.filter(p => p.mis >= 2).sort((a, b) => b.mis - a.mis);
  const followCard = el('div', { class: 'ins-card' },
    el('h3', { text: 'People to follow up' }),
    el('p', { class: 'ins-note', text: 'People who were sure of 2 or more wrong answers. Click a name for the details.' }),
    follow.length ? el('div', { class: 'chip-list' }, ...follow.map(p =>
      el('button', { class: 'person-chip', onclick: () => openPanel(p.r) },
        el('strong', {}, el('bdi', { text: p.r.name })), el('span', { text: ' · ' + p.mis + ' wrong but sure · ' + p.r.score_pct + '%' }))))
      : el('div', { class: 'empty-note', text: 'Nobody yet.' }));

  // ── Commitments ──
  const commits = {};
  rows.forEach(r => { if (r.commitment) commits[r.commitment] = (commits[r.commitment] || 0) + 1; });
  const commitList = Object.entries(commits).sort((a, b) => b[1] - a[1]);
  const commitCard = el('div', { class: 'ins-card' },
    el('h3', { text: 'Skill they will apply first' }),
    commitList.length ? el('div', {}, ...commitList.map(([k, n]) => el('div', { class: 'bar-row' },
      el('div', { class: 'bar-label', text: k === 'other' ? 'Something else' : k }),
      el('div', { class: 'bar-track' }, el('div', { class: 'bar-fill alt', style: 'width:' + pct(n, rows.length) + '%' })),
      el('div', { class: 'bar-value', text: n + ' (' + pct(n, rows.length) + '%)' }))))
      : el('div', { class: 'empty-note', text: 'No answers yet.' }));

  // ── Score by group (company / role / experience / region) ──
  // Company: same cleanup as the Results grouping; shown with the spelling most people used
  const companyNames = Object.create(null); // keys are typed by participants
  rows.forEach(r => { const k = companyKey(r); if (k) (companyNames[k] = companyNames[k] || []).push((r.company || '').trim().replace(/\s+/g, ' ')); });
  const companyLabel = k => { const c = Object.create(null); companyNames[k].forEach(n => c[n] = (c[n] || 0) + 1); return Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; };
  const groupTable = (title, field, nameOf) => {
    const m = Object.create(null);
    const valueOf = typeof field === 'function' ? field : r => (r.profile || {})[field];
    rows.forEach(r => { const v = valueOf(r); if (v) (m[v] = m[v] || []).push(r.score_pct); });
    const list = Object.entries(m).sort((a, b) => avg(b[1]) - avg(a[1]));
    return el('div', { class: 'group-col' }, el('h4', { text: title }),
      list.length ? el('table', { class: 'ins-table compact' }, el('tbody', {}, ...list.map(([k, v]) =>
        el('tr', {}, el('td', { text: nameOf(k) }), el('td', { text: Math.round(avg(v)) + '%' }), el('td', { class: 'text-muted', text: v.length + (v.length === 1 ? ' person' : ' people') })))))
        : el('div', { class: 'empty-note', text: 'Not filled in.' }));
  };
  const groups = el('div', { class: 'ins-card' }, el('h3', { text: 'Average score by group' }),
    el('div', { class: 'group-grid' },
      groupTable('Company', companyKey, companyLabel),
      groupTable('Role', 'role', k => ROLE_EN[k] || k),
      groupTable('Experience', 'years', k => YEARS_EN[k] || k),
      groupTable('Region', 'region', regionName)));

  // ── Skills recalled in the learning journal (trainer's matches) ──
  const recalled = skillRecallCounts(rows);
  const untagged = untaggedCount(rows);
  const tagged = taggedJournalCount(rows);
  const matchBtn = el('button', { class: 'btn btn-primary btn-sm', style: 'width:auto',
    text: untagged ? 'Match skills to topics (' + untagged + ' to do)' : 'Review skill matches', onclick: () => openMatchSkills(sessionId) });
  const recallCard = el('div', { class: 'ins-card' },
    el('h3', { text: 'Skills remembered' }),
    el('p', { class: 'ins-note', text: 'Of the ' + tagged + ' people whose journal skills are matched to workshop topics: how many named each topic from memory, before the quiz.' +
      (untagged ? ' Journals not matched yet: ' + untagged + '.' : '') }),
    journalSkillRows(rows).length ? matchBtn : null,
    recalled.length ? el('div', {}, ...recalled.map(([k, n]) => el('div', { class: 'bar-row' },
      el('div', { class: 'bar-label', text: k }),
      el('div', { class: 'bar-track' }, el('div', { class: 'bar-fill', style: 'width:' + pct(n, tagged) + '%' })),
      el('div', { class: 'bar-value', text: n + ' (' + pct(n, tagged) + '%)' }))))
      : el('div', { class: 'empty-note', text: 'No matched journals yet.' }));

  // ── What to do next: plain sentences at the top ──
  const hard = qRows[0];
  const hardTop = hard ? Object.entries(hard.wrong).sort((a, b) => b[1] - a[1])[0] : null;
  const hardOpt = hardTop ? hard.q.options.find(o => o.key === hardTop[0]) : null;
  const steps = nextSteps({
    topics: topicRows.map(([name, s]) => ({ name, pctRight: pct(s.right, s.n) })),
    hardest: hardOpt ? { text: hard.q.en, wrongOption: hardOpt.en, wrongPct: pct(hardTop[1], hard.n) } : null,
    followUp: follow.length, unmatched: untagged, applyAvg: apply.length ? avg(apply) : null, people: rows.length,
    followup: { open: !!(session && session.followup_open), back: cmp.back, notYetPct: notYetPct(cmp) } });
  const day30Card = followupCard(cmp);
  const nextCard = el('div', { class: 'ins-card ins-next' },
    el('h3', { text: 'What to do next' }),
    el('ul', {}, ...steps.map(s => el('li', { text: s }))));

  box.replaceChildren(nextCard, kpis, map, el('div', { class: 'ins-two' }, topics, followCard), questions,
    commitList.length ? el('div', { class: 'ins-two' }, commitCard, groups) : groups, recallCard, day30Card);
}

// Share of planned activities marked "Not yet" (week + month + quarter together)
function notYetPct(cmp) {
  let all = 0, not = 0;
  Object.values(cmp.activities).forEach(a => { all += a.done + a.partly + a.not; not += a.not; });
  return all ? Math.round(not * 100 / all) : 0;
}

// "30 days later": same people on day 1 and day 30
function followupCard(cmp) {
  const card = el('div', { class: 'ins-card' }, el('h3', { text: '30 days later' }));
  if (!cmp.back) {
    card.append(el('p', { class: 'text-muted', text: 'Nobody has done the 30-day follow-up yet. Switch on "30-day follow-up" in Quizzes and share its link about 30 days after the training.' }));
    return card;
  }
  const actRow = (label, a) => {
    const n = a.done + a.partly + a.not;
    return el('li', { text: label + ': ' + (n ? a.done + ' done, ' + a.partly + ' partly, ' + a.not + ' not yet' : 'no plans') });
  };
  card.append(
    el('p', { text: cmp.back + ' of ' + cmp.people + ' people came back.' }),
    el('p', { text: 'Average score (same people): training day ' + cmp.day1Avg + '% → day 30 ' + cmp.day30Avg + '%.' }),
    el('p', { text: cmp.recallN ? 'Topics named from memory (' + cmp.recallN + ' people with all skills matched): ' + cmp.recall1Avg + ' → ' + cmp.recall30Avg + '.'
      : 'Match day-30 skills to topics to compare what people remember.' }),
    el('ul', {}, actRow('Next-week plan', cmp.activities.week), actRow('Next-month plan', cmp.activities.month), actRow('3-month plan', cmp.activities.quarter)));
  return card;
}
