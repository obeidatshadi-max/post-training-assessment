// Results tab: group submissions by workshop day and/or company.
// The summary lists every group in the current filters; clicking a group shows only its people in the table.

let groupPick = null; // key of the group clicked in the summary, or null for all

// Day the submission was made, in workshop time (Iraq), as YYYY-MM-DD.
// Fixed zone so the same person lands on the same day whatever computer the admin uses.
const WORKSHOP_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' });
function localDay(r) {
  return WORKSHOP_DAY.format(new Date(r.created_at));
}

function dayLabel(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
}

// People type company names differently ("Pfizer", "pfizer ", "PFIZER"; أ/ا, ة/ه, ى/ي in Arabic):
// they count as one company when they match after this cleanup.
function companyKey(r) {
  return (r.company || '').trim().replace(/\s+/g, ' ').toLowerCase()
    .replace(/[ً-ْـ]/g, '')   // Arabic diacritics and tatweel
    .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
}

function groupMode() {
  const sel = document.getElementById('groupBy');
  return sel ? sel.value : 'none';
}

function groupKeyOf(r, mode) {
  if (mode === 'day') return localDay(r);
  if (mode === 'company') return companyKey(r);
  if (mode === 'daycompany') return localDay(r) + '|' + companyKey(r);
  return '';
}

function inPickedGroup(r) {
  return !groupPick || groupKeyOf(r, groupMode()) === groupPick;
}

function onGroupByChange() {
  groupPick = null;
  applyFilters();
}

function pickGroup(key) {
  groupPick = groupPick === key ? null : key;
  applyFilters();
}

// Average recall of the people whose journal skills are all matched; null when none are
function recallOf(rows) {
  const scores = rows.map(recallScore).filter(s => s !== null);
  return { recallN: scores.length,
    recallAvg: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 10) / 10 : null };
}

// Build one summary row per group from the rows that pass the other filters.
function buildGroups(rows, mode) {
  const m = new Map();
  rows.forEach(r => {
    const key = groupKeyOf(r, mode);
    if (!m.has(key)) m.set(key, { key, day: localDay(r), rows: [], spellings: Object.create(null) }); // typed names may be 'constructor' etc.
    const g = m.get(key);
    g.rows.push(r);
    const name = (r.company || '').trim().replace(/\s+/g, ' ');
    if (name) g.spellings[name] = (g.spellings[name] || 0) + 1;
  });
  const list = [...m.values()].map(g => {
    const n = g.rows.length;
    const spell = Object.entries(g.spellings).sort((a, b) => b[1] - a[1]);
    return {
      key: g.key,
      day: g.day,
      company: spell.length ? spell[0][0] : '(no company)',
      otherSpellings: spell.slice(1).map(s => s[0]),
      n,
      avg: Math.round(g.rows.reduce((s, r) => s + r.score_pct, 0) / n),
      pass: g.rows.filter(r => r.score_pct >= 70).length,
      ...recallOf(g.rows),
      day30: typeof compareRows === 'function' ? compareRows(g.rows) : null,   // js/followup.js
      sessions: [...new Set(g.rows.map(r => sessionName(r.session_id)))].join(', ')
    };
  });
  list.sort((a, b) => {
    if (mode !== 'company' && a.day !== b.day) return a.day < b.day ? 1 : -1; // newest day first
    if (mode === 'company' && a.n !== b.n) return b.n - a.n;                   // biggest company first
    return a.company.localeCompare(b.company);
  });
  return list;
}

// "3 back: 58% → 70%" (same people), or "—" when nobody came back
function day30Text(g) {
  const c = g.day30;
  return c && c.back ? c.back + ' back: ' + c.day1Avg + '% → ' + c.day30Avg + '%' : '—';
}

function renderGroupSummary(rows) {
  const box = document.getElementById('groupSummary');
  const mode = groupMode();
  if (mode === 'none') { box.replaceChildren(); groupPick = null; return; }

  const groups = buildGroups(rows, mode);
  if (groupPick && !groups.some(g => g.key === groupPick)) groupPick = null;
  const showDay = mode !== 'company', showCompany = mode !== 'day';

  const head = [];
  if (showDay) head.push('Workshop day');
  if (showCompany) head.push('Company');
  head.push('Participants', 'Average score', 'Scored ≥70%', 'Avg recall', '30 days later', 'Sessions');

  const tbody = el('tbody', {}, ...groups.map(g => {
    const cells = [];
    if (showDay) cells.push(el('td', { text: dayLabel(g.day) }));
    if (showCompany) {
      const td = el('td', {}, el('bdi', { text: g.company }));
      if (g.otherSpellings.length) td.append(el('div', { class: 'stat-sub', text: 'also typed: ' + g.otherSpellings.join(', ') }));
      cells.push(td);
    }
    const cls = g.avg >= 70 ? 'badge-green' : g.avg >= 50 ? 'badge-amber' : 'badge-red';
    cells.push(
      el('td', { text: String(g.n) }),
      el('td', {}, el('span', { class: 'badge ' + cls, text: g.avg + '%' })),
      el('td', { text: g.pass + ' (' + Math.round(g.pass * 100 / g.n) + '%)' }),
      el('td', { text: g.recallAvg === null ? '—' : g.recallAvg + ' (' + g.recallN + ' scored)' }),
      el('td', { text: day30Text(g) }),
      el('td', { class: 'text-muted', text: g.sessions }));
    const tr = el('tr', { class: g.key === groupPick ? 'group-picked' : '' }, ...cells);
    tr.addEventListener('click', () => pickGroup(g.key));
    return tr;
  }));

  const title = mode === 'day' ? 'By workshop day' : mode === 'company' ? 'By company' : 'By workshop day and company';
  const picked = groups.find(g => g.key === groupPick);
  const pickedText = picked ? [showDay ? dayLabel(picked.day) : '', showCompany ? picked.company : ''].filter(Boolean).join(' · ') : '';
  const exportBtn = el('button', { class: 'btn btn-outline btn-sm', text: 'Export summary CSV' });
  exportBtn.addEventListener('click', () => downloadCSV('assessment-summary', head,
    groups.map(g => [...(showDay ? [g.day] : []), ...(showCompany ? [g.company] : []), g.n, g.avg + '%', g.pass, g.recallAvg === null ? '' : g.recallAvg, day30Text(g), g.sessions])));

  box.replaceChildren(el('div', { class: 'ins-card group-summary' },
    el('div', { class: 'group-summary-head' },
      el('h3', { text: title + ' (' + groups.length + ')' }), exportBtn),
    el('p', { class: 'ins-note', text: picked ? 'Showing only: ' + pickedText + '. Click it again to show everyone.'
      : 'Click a row to show only those people in the table below.' }),
    groups.length ? el('div', { class: 'table-wrap' }, el('table', { class: 'ins-table group-table' },
      el('thead', {}, el('tr', {}, ...head.map(h => el('th', { text: h })))), tbody))
      : el('div', { class: 'empty-note', text: 'No submissions match the filters.' })));
}
