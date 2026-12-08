// ── State ─────────────────────────────────────────
let allSubmissions = [];
let filtered = [];
let activeRow = null;

// ── Auth ──────────────────────────────────────────
async function handleLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl = document.getElementById('loginError');
  errEl.textContent = '';
  errEl.classList.remove('visible');

  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) {
    errEl.textContent = 'Invalid email or password. Please try again.';
    errEl.classList.add('visible');
    return;
  }
  showDashboard();
}

function togglePassword() {
  const input = document.getElementById('loginPassword');
  const btn = document.getElementById('pwToggle');
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  btn.textContent = show ? 'Hide' : 'Show';
  btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
}

async function handleLogout() {
  await db.auth.signOut();
  document.getElementById('dashboard').style.display = 'none';
  document.getElementById('loginWrap').style.display = 'flex';
}

async function checkSession() {
  const { data: { session } } = await db.auth.getSession();
  if (session) showDashboard();
}

async function showDashboard() {
  document.getElementById('loginWrap').style.display = 'none';
  document.getElementById('dashboard').style.display = 'block';
  await loadBank(); // sessions + questions (admin-bank.js); fills the session filter
  await loadSubmissions();
}

function rowTotal(r) {
  return r.total || (r.questions_snapshot || []).length || 12;
}

function sessionName(id) {
  const s = (typeof SESSIONS !== 'undefined' ? SESSIONS : []).find(x => x.id === id);
  return s ? s.name : '—';
}

// ── Data ──────────────────────────────────────────
async function loadSubmissions() {
  const { data, error } = await db
    .from('submissions')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to load submissions:', error.message);
    return;
  }
  allSubmissions = data || [];
  // 30-day follow-ups (table exists once sql/2026-12-11-followup.sql has run)
  const fu = await db.from('pta_followups').select('*');
  const bySub = new Map((fu.data || []).map(f => [f.submission_id, f]));
  allSubmissions.forEach(r => { r.followup = bySub.get(r.id) || null; });
  updateStats(allSubmissions);
  applyFilters();
  renderSessions(); // refresh submission counts per session
  renderInsights();
}

function updateStats(rows) {
  document.getElementById('statTotal').textContent = rows.length;
  const avg = rows.length
    ? Math.round(rows.reduce((sum, r) => sum + r.score_pct, 0) / rows.length)
    : 0;
  document.getElementById('statAvg').textContent = rows.length ? avg + '%' : '—';
  document.getElementById('statAutoFlag').textContent = rows.filter(r => r.auto_flagged).length;
  document.getElementById('statTrainerFlag').textContent = rows.filter(r => r.trainer_flagged).length;
}

// ── Filters ───────────────────────────────────────
function applyFilters() {
  const from = document.getElementById('filterFrom').value;
  const to = document.getElementById('filterTo').value;
  const score = document.getElementById('filterScore').value;
  const flag = document.getElementById('filterFlag').value;
  const sessionId = document.getElementById('filterSession').value;

  const matching = allSubmissions.filter(r => {
    const date = localDay(r);
    if (sessionId !== 'all' && r.session_id !== sessionId) return false;
    if (from && date < from) return false;
    if (to && date > to) return false;
    if (score === 'pass' && r.score_pct < 70) return false;
    if (score === 'fail' && r.score_pct >= 70) return false;
    if (flag === 'auto' && !r.auto_flagged) return false;
    if (flag === 'trainer' && !r.trainer_flagged) return false;
    if (flag === 'either' && !r.auto_flagged && !r.trainer_flagged) return false;
    return true;
  });

  renderGroupSummary(matching);           // admin-groups.js
  filtered = matching.filter(inPickedGroup);
  renderTable(filtered);
}

// Same order as the <th> cells in admin.html.
const RESULT_LABELS = ['Name', 'Company', 'Contact', 'Quiz', 'Score', 'Recall', 'Day 30', 'Change', '70%+', 'Follow up', 'Date'];

function renderTable(rows) {
  const tbody = document.getElementById('tableBody');
  const empty = document.getElementById('tableEmpty');
  tbody.innerHTML = '';

  if (!rows.length) {
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  rows.forEach(r => {
    const scoreClass = r.score_pct >= 70 ? 'badge-green' : r.score_pct >= 50 ? 'badge-amber' : 'badge-red';
    const date = new Date(r.created_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Baghdad' });
    const tr = document.createElement('tr');

    const nameTd = document.createElement('td');
    nameTd.textContent = r.name;
    const companyTd = document.createElement('td');
    companyTd.textContent = r.company || '—';
    const mobileTd = document.createElement('td');
    mobileTd.textContent = r.mobile || r.email || '—';
    const sessionTd = document.createElement('td');
    sessionTd.textContent = sessionName(r.session_id);
    const scoreTd = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = 'badge ' + scoreClass;
    badge.textContent = r.score + '/' + rowTotal(r) + ' (' + r.score_pct + '%)';
    scoreTd.appendChild(badge);
    const autoTd = document.createElement('td');
    autoTd.textContent = r.auto_flagged ? '✓' : '—';
    if (r.auto_flagged) autoTd.style.color = '#16A34A';   // green = good score (red would read as a problem)
    const trainerTd = document.createElement('td');
    trainerTd.textContent = r.trainer_flagged ? '⚑' : '—';
    if (r.trainer_flagged) trainerTd.style.color = '#D97706';
    const dateTd = document.createElement('td');
    dateTd.textContent = date;

    tr.appendChild(nameTd);
    tr.appendChild(companyTd);
    tr.appendChild(mobileTd);
    tr.appendChild(sessionTd);
    tr.appendChild(scoreTd);
    const recall = recallScore(r);
    const recallTd = document.createElement('td');
    recallTd.textContent = recallLabel(r);
    tr.appendChild(recallTd);
    const day30Td = document.createElement('td');
    day30Td.textContent = r.followup ? r.followup.score_pct + '%' : '—';
    const changeTd = document.createElement('td');
    changeTd.textContent = changeLabel(r);
    if (r.followup) changeTd.style.color = r.followup.score_pct >= r.score_pct ? '#16A34A' : '#DC2626';
    tr.appendChild(day30Td);
    tr.appendChild(changeTd);
    tr.appendChild(autoTd);
    tr.appendChild(trainerTd);
    tr.appendChild(dateTd);
    // Labels for the phone card layout (css: .results-table at max-width 640px).
    RESULT_LABELS.forEach((label, i) => { if (tr.children[i]) tr.children[i].dataset.label = label; });
    nameTd.className = 'cell-name';
    tr.addEventListener('click', () => openPanel(r));
    tbody.appendChild(tr);
  });
}

// ── CSV Export ────────────────────────────────────
function exportCSV() {
  const headers = ['Name', 'Company', 'Mobile', 'Email', 'Quiz', 'Score', 'Total', 'Score%', 'Scored 70%+', 'Marked by trainer', 'Date',
    'Role', 'Experience', 'Region', 'Useful (1-5)', 'Confident to apply (1-5)', 'Will apply first',
    'Mastered', 'Right but unsure', 'Knows the gap', 'Misconceptions',
    'Open Q1', 'Open Q2', 'Open Q3', 'Notes',
    'Goal', 'Skill 1', 'Skill 2', 'Skill 3', 'Tag 1', 'Tag 2', 'Tag 3', 'Recall', 'Next quarter', 'Next month', 'Next week',
    'Day 30 score%', 'Change', 'Day 30 skills', 'Day 30 recall', 'Week plan', 'Month plan', 'Quarter plan', 'Day 30 note'];
  const rows = filtered.map(r => [
    r.name,
    r.company,
    r.mobile,
    r.email,
    sessionName(r.session_id),
    r.score,
    rowTotal(r),
    r.score_pct,
    r.auto_flagged ? 'Yes' : 'No',
    r.trainer_flagged ? 'Yes' : 'No',
    new Date(r.created_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Baghdad' }),
    ROLE_EN[(r.profile || {}).role] || '',
    YEARS_EN[(r.profile || {}).years] || '',
    (r.profile || {}).region ? regionName(r.profile.region) : '',
    (r.ratings || {}).relevance || '',
    (r.ratings || {}).apply || '',
    r.commitment === 'other' ? 'Something else' : (r.commitment || ''),
    ...answerGroups(r),
    r.open_q1,
    r.open_q2,
    r.open_q3,
    r.trainer_notes,
    ...journalCsv(r),
    ...followupCsv(r)
  ]);
  downloadCSV('assessment-results', headers, rows);
}

function journalCsv(r) {
  const j = r.journal || {}, skills = journalSkills(r), tags = r.journal_tags || {};
  const tagText = i => !skills[i] ? '' : tags[i] === 'none' ? 'Not a workshop skill' : (tags[i] || '');
  const recall = recallScore(r);
  return [j.goal || '', skills[0] || '', skills[1] || '', skills[2] || '', tagText(0), tagText(1), tagText(2),
    recall === null ? '' : recall, j.quarter || '', j.month || '', j.week || ''];
}

// Quote every cell; a leading ' stops Excel from running text that starts like a formula
function csvCell(v) {
  let s = String(v == null ? '' : v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function downloadCSV(baseName, headers, rows) {
  const csv = [headers, ...rows].map(r => r.map(csvCell).join(',')).join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = baseName + '-' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Count of each answer group for one submission (blank when confidence wasn't asked).
function answerGroups(r) {
  const c = { mastered: 0, unsure: 0, gap: 0, misconception: 0 };
  let any = false;
  (r.questions_snapshot || []).forEach(q => {
    const g = classifyAnswer((r.answers || {})[q.id] === q.correct, (r.confidence || {})[q.id]);
    if (g) { c[g]++; any = true; }
  });
  return any ? [c.mastered, c.unsure, c.gap, c.misconception] : ['', '', '', ''];
}

// ── Detail Panel ──────────────────────────────────
function openPanel(row) {
  activeRow = row;

  document.getElementById('panelName').textContent = row.name;
  document.getElementById('panelMobile').textContent = row.mobile || '';
  document.getElementById('panelEmail').textContent = row.email || '';

  const scoreColor = row.score_pct >= 70 ? '#16A34A' : row.score_pct >= 50 ? '#D97706' : '#DC2626';
  const panelScore = document.getElementById('panelScore');
  panelScore.textContent = row.score + '/' + rowTotal(row) + ' — ' + row.score_pct + '%';
  panelScore.style.color = scoreColor;

  renderJournalPanel(row);

  // MCQ answers
  const answersEl = document.getElementById('panelAnswers');
  answersEl.innerHTML = '';
  // Use the copy of the questions saved with this submission, so later edits don't change old results.
  (row.questions_snapshot || []).forEach(q => {
    const userKey = (row.answers || {})[q.id];
    const isCorrect = userKey === q.correct;
    const userOpt = q.options.find(o => o.key === userKey);
    const correctOpt = q.options.find(o => o.key === q.correct);

    const div = document.createElement('div');
    div.className = 'answer-row';

    const statusSpan = document.createElement('span');
    statusSpan.className = isCorrect ? 'answer-correct' : 'answer-wrong';
    statusSpan.textContent = isCorrect ? '✓ ' : '✗ ';

    const qStrong = document.createElement('strong');
    qStrong.textContent = q.en;

    const br = document.createElement('br');

    const detailSpan = document.createElement('span');
    detailSpan.style.fontSize = '.82rem';
    detailSpan.style.color = '#64748B';
    const userAnswerText = userOpt ? userOpt.en : '—';
    if (!isCorrect && correctOpt) {
      detailSpan.textContent = userAnswerText + ' → ';
      const em = document.createElement('em');
      em.textContent = correctOpt.en;
      detailSpan.appendChild(em);
    } else {
      detailSpan.textContent = userAnswerText;
    }

    div.appendChild(statusSpan);
    div.appendChild(qStrong);
    div.appendChild(br);
    div.appendChild(detailSpan);
    const g = classifyAnswer(isCorrect, (row.confidence || {})[q.id]);
    if (g) {
      const info = GROUPS.find(x => x.key === g);
      const tag = document.createElement('span');
      tag.className = 'group-tag';
      tag.style.borderColor = info.color;
      tag.textContent = info.label;
      div.appendChild(tag);
    }
    answersEl.appendChild(div);
  });

  // Open questions
  const openEl = document.getElementById('panelOpen');
  openEl.innerHTML = '';
  const asked = Array.isArray(row.open_snapshot) && row.open_snapshot.length ? row.open_snapshot : null;
  const defaults = ['Most interesting topic:', 'Topics for future learning:', 'Obstacles to career success:'];
  [row.open_q1, row.open_q2, row.open_q3].map((value, i) => ({
    label: asked ? (asked[i] ? (asked[i].en || asked[i].ar) : null) : defaults[i], value
  })).filter(item => item.label).forEach(item => {
    const p = document.createElement('p');
    p.style.fontSize = '.88rem';
    p.style.marginBottom = '10px';
    const strong = document.createElement('strong');
    strong.textContent = item.label;
    p.appendChild(strong);
    p.appendChild(document.createElement('br'));
    p.appendChild(document.createTextNode(item.value || '—'));
    openEl.appendChild(p);
  });

  // Ratings, commitment, profile
  const fb = document.getElementById('panelFeedback');
  const p = row.profile || {}, rt = row.ratings || {};
  const lines = [
    ['Useful for work', rt.relevance ? rt.relevance + ' / 5' : '—'],
    ['Confident to apply', rt.apply ? rt.apply + ' / 5' : '—'],
    ['Company', row.company || '—'],
    ['Will apply first', row.commitment === 'other' ? 'Something else' : (row.commitment || '—')],
    ['Role', ROLE_EN[p.role] || '—'],
    ['Experience', YEARS_EN[p.years] || '—'],
    ['Region', p.region ? regionName(p.region) : '—']
  ];
  fb.replaceChildren(...lines.map(([k, v]) => {
    const d = document.createElement('div');
    d.className = 'kv-row';
    const a = document.createElement('span'); a.textContent = k;
    const b = document.createElement('strong'); b.textContent = v;
    d.append(a, b);
    return d;
  }));

  document.getElementById('panelTrainerFlag').checked = row.trainer_flagged;
  document.getElementById('panelNotes').value = row.trainer_notes || '';

  document.getElementById('panelOverlay').classList.add('open');
  document.getElementById('detailPanel').classList.add('open');
}

// ── Learning journal: show it and let the trainer match each skill to a workshop topic ──
function renderJournalPanel(row) {
  const box = document.getElementById('panelJournal');
  const j = row.journal || {};
  const skills = journalSkills(row);
  if (!skills.length && !j.goal) { box.replaceChildren(el('p', { class: 'text-muted', text: 'No journal.' })); return; }

  const tags = row.journal_tags || {};
  const topics = rowTopics(row);
  const text = (label, value) => el('div', { class: 'journal-item' },
    el('div', { class: 'journal-label', text: label }), el('div', { dir: 'auto', class: 'journal-text', text: value || '—' }));

  const skillRows = skills.map((s, i) =>
    el('div', { class: 'journal-skill-row' }, el('div', { dir: 'auto', class: 'journal-text', text: (i + 1) + '. ' + s }), tagSelect(row, i)));

  const score = recallScore(row);
  box.replaceChildren(
    text('Business goal (year)', j.goal),
    el('div', { class: 'journal-item' }, el('div', { class: 'journal-label', text: 'Skills learned (from memory)' }), ...skillRows),
    el('div', { class: 'journal-recall', text: skills.length
      ? (score === null ? 'Recall: match every skill to score it' : 'Recall: ' + recallLabel(row) + ' of the workshop named from memory')
      : '' }),
    text('Next quarter', j.quarter), text('Next month', j.month), text('Next week', j.week));
  renderFollowupPanel(row);
}

const ACT_LABEL = { done: 'Done', partly: 'Partly', not: 'Not yet' };

// "30 days later" in the side panel: skills (with topic dropdowns), plan marks, note, score
function renderFollowupPanel(row) {
  const box = document.getElementById('panelFollowup');
  if (!box) return;
  const f = row.followup;
  if (!f) {
    const msg = el('span', { class: 'text-muted' });
    const unlock = el('button', { class: 'btn btn-outline btn-sm', style: 'width:auto', text: 'Unlock follow-up',
      title: 'After 5 wrong tries in an hour the follow-up page locks the number. This clears it.',
      onclick: () => clearFollowupLock(row, unlock, msg) });
    box.replaceChildren(el('p', { class: 'text-muted', text: 'Not back yet for the 30-day follow-up.' }),
      el('div', { style: 'display:flex;gap:8px;align-items:center' }, unlock, msg));
    return;
  }
  const j = row.journal || {};
  const acts = f.activities || {};
  const line = (label, value) => el('div', { class: 'journal-item' },
    el('div', { class: 'journal-label', text: label }), el('div', { dir: 'auto', class: 'journal-text', text: value || '—' }));
  box.replaceChildren(
    line('Score', 'Training day ' + row.score_pct + '% → day 30 ' + f.score_pct + '% (' + changeLabel(row) + ')'),
    el('div', { class: 'journal-item' }, el('div', { class: 'journal-label', text: 'Skills remembered after 30 days' }),
      ...(f.skills || []).map((s, i) => el('div', { class: 'journal-skill-row' },
        el('div', { dir: 'auto', class: 'journal-text', text: (i + 1) + '. ' + s }), followupTagSelect(row, i)))),
    ...['week', 'month', 'quarter'].filter(k => j[k]).map(k =>
      line({ week: 'Next week', month: 'Next month', quarter: 'Next quarter' }[k] + ': ' + j[k], ACT_LABEL[acts[k]] || '—')),
    line('What helped or got in the way', f.note));
}

// Clear wrong tries for this person's mobile and email (they are stored as the page sends them)
async function clearFollowupLock(row, btn, msg) {
  const contacts = [row.mobile, row.email && row.email.toLowerCase()].filter(Boolean);
  btn.disabled = true;
  const { error } = await db.from('pta_followup_fails').delete().eq('session_id', row.session_id).in('contact', contacts);
  btn.disabled = false;
  msg.textContent = error ? 'Could not unlock: ' + error.message : 'Unlocked. They can try again now.';
}

// Same dropdown as day 1, saved on the follow-up row
function followupTagSelect(row, i) {
  const f = row.followup;
  const proxy = f._tagRow || (f._tagRow = { id: f.id, journal_tags: f.skill_tags || {} });
  const topics = rowTopics(row);
  const current = (f.skill_tags || {})[i] || '';
  const options = ['', ...topics];
  if (current && current !== 'none' && !topics.includes(current)) options.push(current);
  const sel = el('select', { class: 'journal-tag', 'aria-label': 'Workshop topic for day-30 skill ' + (i + 1) },
    ...options.map(v => el('option', { value: v, text: v || '— match to topic —' })),
    el('option', { value: 'none', text: 'Not a workshop skill' }));
  sel.value = current;
  sel.addEventListener('change', async () => {
    try {
      await queueTagSave(proxy, i, sel.value, async (id, tags) => {
        const { error } = await db.from('pta_followups').update({ skill_tags: tags }).eq('id', id);
        if (error) throw error;
      });
      f.skill_tags = proxy.journal_tags;
    } catch (e) { console.error('Day-30 tag save failed:', e.message); }
    applyFilters();
    renderInsights();
  });
  return sel;
}

function followupCsv(r) {
  const f = r.followup;
  if (!f) return ['', '', '', '', '', '', '', ''];
  const a = f.activities || {};
  const rec = followupRecall(r);
  return [f.score_pct, changeLabel(r), (f.skills || []).join(' | '), rec === null ? '' : rec,
    ACT_LABEL[a.week] || '', ACT_LABEL[a.month] || '', ACT_LABEL[a.quarter] || '', f.note];
}

// Dropdown that matches one journal skill to a workshop topic; saves on change
function tagSelect(row, i) {
  const topics = rowTopics(row);
  const current = (row.journal_tags || {})[i] || '';
  const options = ['', ...topics];
  if (current && current !== 'none' && !topics.includes(current)) options.push(current); // re-tagged topic: keep it visible
  const sel = el('select', { class: 'journal-tag', 'aria-label': 'Workshop topic for skill ' + (i + 1) },
    ...options.map(v => el('option', { value: v, text: v || '— match to topic —' })),
    el('option', { value: 'none', text: 'Not a workshop skill' }));
  sel.value = current;
  sel.addEventListener('change', () => saveJournalTag(row, i, sel.value));
  return sel;
}

// Everyone of one quiz in one list: match all journal skills without opening people one by one
function openMatchSkills(sessionId) {
  const rows = allSubmissions.filter(r => r.session_id === sessionId && (journalSkills(r).length || (r.followup && (r.followup.skills || []).length)))
    .sort((a, b) => (recallScore(a) === null ? 0 : 1) - (recallScore(b) === null ? 0 : 1));   // not matched first
  const body = el('div', {},
    el('p', { class: 'text-muted', text: 'Match each skill people wrote from memory to a workshop topic, or "Not a workshop skill". Each change is saved straight away.' }),
    ...rows.map(r => el('div', { class: 'match-person' },
      el('div', { class: 'match-name' }, el('bdi', { text: r.name }), el('span', { class: 'text-muted', text: ' · ' + (r.company || '') })),
      ...journalSkills(r).map((s, i) => el('div', { class: 'journal-skill-row' },
        el('div', { dir: 'auto', class: 'journal-text', text: s }), tagSelect(r, i))),
      ...((r.followup && r.followup.skills) || []).map((s, i) => el('div', { class: 'journal-skill-row' },
        el('div', { dir: 'auto', class: 'journal-text', text: '30 days: ' + s }), followupTagSelect(r, i))))));
  openEditor('Match journal skills to topics', body, async () => null);
  document.getElementById('editSave').textContent = 'Done';
}

async function saveJournalTag(row, index, value) {
  try {
    await queueTagSave(row, index, value, async (id, tags) => {
      const { error } = await db.from('submissions').update({ journal_tags: tags }).eq('id', id);
      if (error) throw error;
    });
  } catch (e) {
    console.error('Journal tag save failed:', e.message);
  }
  // row is the same object as in allSubmissions; redraw the panel only if it still shows this person
  if (activeRow === row) renderJournalPanel(row);
  applyFilters();
  renderInsights();
}

function closePanel() {
  document.getElementById('panelOverlay').classList.remove('open');
  document.getElementById('detailPanel').classList.remove('open');
  activeRow = null;
}

async function saveTrainerFlag() {
  if (!activeRow) return;
  const flagged = document.getElementById('panelTrainerFlag').checked;
  const { error } = await db
    .from('submissions')
    .update({ trainer_flagged: flagged })
    .eq('id', activeRow.id);
  if (error) { console.error('Flag save failed:', error.message); return; }
  activeRow.trainer_flagged = flagged;
  const idx = allSubmissions.findIndex(r => r.id === activeRow.id);
  if (idx >= 0) allSubmissions[idx].trainer_flagged = flagged;
  applyFilters();
  updateStats(allSubmissions);
}

async function saveNotes() {
  if (!activeRow) return;
  const notes = document.getElementById('panelNotes').value.trim();
  const { error } = await db
    .from('submissions')
    .update({ trainer_notes: notes })
    .eq('id', activeRow.id);
  if (error) { console.error('Notes save failed:', error.message); return; }
  activeRow.trainer_notes = notes;
  const idx = allSubmissions.findIndex(r => r.id === activeRow.id);
  if (idx >= 0) allSubmissions[idx].trainer_notes = notes;
}

function copyContact() {
  if (!activeRow) return;
  const value = activeRow.mobile || activeRow.email || '';
  navigator.clipboard.writeText(value).catch(() => {
    const el = document.createElement('textarea');
    el.value = value;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
  });
}

// ── Init ──────────────────────────────────────────
checkSession();
