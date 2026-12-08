// ── Question bank + sessions (admin) ──────────────
// Tables: pta_questions, pta_sessions (see sql/2026-12-06-question-bank-sessions.sql).
// "Remove" archives a question: past results keep their own copy, and the
// question drops out of every session's quiz.

let BANK = [];      // all questions, including archived
let SESSIONS = [];  // all sessions
const SITE_URL = 'https://post-training-assessment.netlify.app/';
const KEYS = ['a', 'b', 'c', 'd'];

// Small DOM helper — always sets text via textContent (no HTML injection).
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, '');
    else if (v !== false && v != null) node.setAttribute(k, v);
  });
  children.flat().forEach(c => { if (c != null) node.append(c); });
  return node;
}

// ── Tabs ──────────────────────────────────────────
function showTab(id) {
  document.querySelectorAll('.tab-section').forEach(s => s.classList.toggle('active', s.id === id));
  document.querySelectorAll('.admin-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
}

// ── Load ──────────────────────────────────────────
async function loadBank() {
  const [qRes, sRes] = await Promise.all([
    db.from('pta_questions').select('*').order('created_at', { ascending: true }),
    db.from('pta_sessions').select('*').order('created_at', { ascending: false })
  ]);
  const errBox = document.getElementById('bankError');
  if (qRes.error || sRes.error) {
    const msg = (qRes.error || sRes.error).message;
    console.error('Bank load failed:', msg);
    errBox.textContent = 'Could not load questions/sessions: ' + msg;
    errBox.classList.add('visible');
    return;
  }
  errBox.classList.remove('visible');
  BANK = qRes.data || [];
  SESSIONS = sRes.data || [];
  fillTopicFilter();
  fillSessionFilter();
  renderQuestions();
  renderSessions();
}

function topics() {
  return [...new Set(BANK.filter(q => !q.archived).map(q => q.topic))].sort();
}

function fillTopicFilter() {
  const sel = document.getElementById('qTopicFilter');
  const keep = sel.value;
  sel.replaceChildren(el('option', { value: 'all', text: 'All topics' }),
    ...topics().map(t => el('option', { value: t, text: t })));
  sel.value = [...sel.options].some(o => o.value === keep) ? keep : 'all';
}

function fillSessionFilter() {
  const sel = document.getElementById('filterSession');
  const keep = sel.value;
  sel.replaceChildren(el('option', { value: 'all', text: 'All quizzes' }),
    ...SESSIONS.map(s => el('option', { value: s.id, text: s.name })));
  sel.value = [...sel.options].some(o => o.value === keep) ? keep : 'all';
}

function sessionsUsing(qid) {
  return SESSIONS.filter(s => (s.question_ids || []).includes(qid));
}

// ── Questions list ────────────────────────────────
function renderQuestions() {
  const topic = document.getElementById('qTopicFilter').value;
  const search = document.getElementById('qSearch').value.trim().toLowerCase();
  const showRemoved = document.getElementById('qShowRemoved').checked;
  const list = document.getElementById('qList');

  const rows = BANK.filter(q =>
    (showRemoved || !q.archived) &&
    (topic === 'all' || q.topic === topic) &&
    (!search || (q.en + ' ' + q.ar + ' ' + q.topic).toLowerCase().includes(search)));

  if (!rows.length) {
    list.replaceChildren(el('div', { class: 'empty-note', text: 'No questions found.' }));
    return;
  }
  list.replaceChildren(...rows.map(questionCard));
}

function questionCard(q) {
  const correct = (q.options || []).find(o => o.key === q.correct);
  const used = sessionsUsing(q.id);
  const actions = q.archived
    ? [el('button', { class: 'btn btn-outline btn-sm', text: 'Restore', onclick: () => setArchived(q, false) })]
    : [el('button', { class: 'btn btn-outline btn-sm', text: 'Edit', onclick: () => openQuestionEditor(q) }),
       confirmButton('Remove', 'Click again to remove', () => setArchived(q, true))];

  return el('div', { class: 'item-card' + (q.archived ? ' archived' : '') },
    el('div', { class: 'item-main' },
      el('div', { class: 'item-meta' },
        el('span', { class: 'badge badge-topic', text: q.topic }),
        q.archived ? el('span', { class: 'badge badge-red', text: 'Removed' }) : null,
        el('span', { class: 'item-sub', text: used.length ? 'In ' + used.length + ' session(s)' : 'Not in any session' })),
      el('div', { class: 'item-title', text: q.en }),
      q.ar ? el('div', { class: 'item-ar', dir: 'rtl', text: q.ar }) : null,
      el('div', { class: 'item-sub', text: '✓ ' + (correct ? correct.key.toUpperCase() + ') ' + correct.en : '—') })),
    el('div', { class: 'item-actions' }, actions));
}

// Two-click button instead of a browser confirm() dialog.
function confirmButton(label, confirmLabel, action) {
  let armed = false, timer;
  const btn = el('button', { class: 'btn btn-outline btn-sm btn-danger-outline', text: label });
  btn.addEventListener('click', () => {
    if (!armed) {
      armed = true; btn.textContent = confirmLabel;
      timer = setTimeout(() => { armed = false; btn.textContent = label; }, 3000);
      return;
    }
    clearTimeout(timer);
    action();
  });
  return btn;
}

async function setArchived(q, archived) {
  const { error } = await db.from('pta_questions')
    .update({ archived, updated_at: new Date().toISOString() }).eq('id', q.id);
  if (error) return showBankError(error.message);
  q.archived = archived;
  fillTopicFilter();
  renderQuestions();
  renderSessions();
}

function showBankError(msg) {
  const box = document.getElementById('bankError');
  box.textContent = 'Save failed: ' + msg;
  box.classList.add('visible');
}

// ── Editor panel (shared) ─────────────────────────
function openEditor(title, body, onSave) {
  document.getElementById('editTitle').textContent = title;
  document.getElementById('editBody').replaceChildren(body);
  const err = document.getElementById('editError');
  err.textContent = ''; err.classList.remove('visible');
  const save = document.getElementById('editSave');
  save.textContent = 'Save';
  save.disabled = false;
  save.onclick = async () => {
    err.classList.remove('visible');
    save.disabled = true;
    const msg = await onSave();
    save.disabled = false;
    if (msg) { err.textContent = msg; err.classList.add('visible'); return; }
    closeEditor();
  };
  document.getElementById('editOverlay').classList.add('open');
  document.getElementById('editPanel').classList.add('open');
}

function closeEditor() {
  document.getElementById('editOverlay').classList.remove('open');
  document.getElementById('editPanel').classList.remove('open');
}

function field(label, input, hint) {
  return el('div', { class: 'form-group' }, el('label', { text: label }), input,
    hint ? el('div', { class: 'field-hint', text: hint }) : null);
}

// ── Question editor ───────────────────────────────
// The form is shared by the bank editor (side panel) and the inline editor
// inside a quiz. read() returns { error } or { record }.
function buildQuestionForm(q) {
  const opts = KEYS.map(k => (q && q.options.find(o => o.key === k)) || { key: k, en: '', ar: '' });
  const listId = 'topicList' + Math.random().toString(36).slice(2, 7);
  const topicIn = el('input', { type: 'text', list: listId, value: q ? q.topic : '', placeholder: 'e.g. Objection Handling' });
  const topicList = el('datalist', { id: listId }, topics().map(t => el('option', { value: t })));
  const enIn = el('textarea', { class: 'notes-textarea', rows: 2 }); enIn.value = q ? q.en : '';
  const arIn = el('textarea', { class: 'notes-textarea', rows: 2, dir: 'rtl' }); arIn.value = q ? q.ar : '';
  const radioName = 'correctKey' + listId;

  const optRows = opts.map(o => {
    const radio = el('input', { type: 'radio', name: radioName, value: o.key, checked: !!(q && q.correct === o.key) });
    const oEn = el('input', { type: 'text', value: o.en, placeholder: 'Option ' + o.key.toUpperCase() + ' (English)' });
    const oAr = el('input', { type: 'text', value: o.ar, dir: 'rtl', placeholder: 'الخيار ' + o.key.toUpperCase() });
    const row = el('div', { class: 'option-edit' },
      el('label', { class: 'option-correct', title: 'Correct answer' }, radio, el('span', { text: o.key.toUpperCase() })),
      el('div', { class: 'option-fields' }, oEn, oAr));
    return { key: o.key, radio, oEn, oAr, row };
  });

  const node = el('div', {},
    field('Topic', topicIn, 'Pick an existing topic or type a new one.'), topicList,
    field('Question (English)', enIn),
    field('Question (Arabic)', arIn, 'Optional — English is shown if empty.'),
    el('div', { class: 'form-group' },
      el('label', { text: 'Answers — tick the correct one' }),
      optRows.map(r => r.row)));

  function read() {
    const correct = optRows.find(r => r.radio.checked);
    return checkQuestionRecord({
      topic: topicIn.value.trim() || 'General',
      en: enIn.value.trim(),
      ar: arIn.value.trim(),
      options: optRows.map(r => ({ key: r.key, en: r.oEn.value.trim(), ar: r.oAr.value.trim() })),
      correct: correct ? correct.key : null,
      updated_at: new Date().toISOString()
    });
  }
  return { node, read };
}

function checkQuestionRecord(record) {
  if (!record.en) return { error: 'Please write the question in English.' };
  if (record.options.some(o => !o.en)) return { error: 'Please fill all 4 answers in English.' };
  if (!record.correct) return { error: 'Please tick the correct answer.' };
  return { record };
}

function openQuestionEditor(q) {
  const form = buildQuestionForm(q);
  const used = q ? sessionsUsing(q.id) : [];
  const body = el('div', {}, form.node,
    used.length ? el('p', { class: 'field-hint', text: 'Used in: ' + used.map(s => s.name).join(', ') + '. Changes apply to new takers; past results keep the old wording.' }) : null);

  openEditor(q ? 'Edit Question' : 'Add Question', body, async () => {
    const { error, record } = form.read();
    if (error) return error;
    const res = q
      ? await db.from('pta_questions').update(record).eq('id', q.id).select().single()
      : await db.from('pta_questions').insert(record).select().single();
    if (res.error) return res.error.message;
    if (q) Object.assign(q, res.data); else BANK.push(res.data);
    fillTopicFilter();
    renderQuestions();
    renderSessions();
    return null;
  });
}

// Edit a question from inside a quiz.
// scope 'all'  = change the bank question (every quiz that uses it changes).
// scope 'this' = save a copy and put it in this quiz at the same place.
// If the quiz is already saved (session), the swap is saved at once so the
// copy is never left unused. Returns { error } or { selected }.
async function saveQuestionInQuiz(q, record, scope, selected, index, session) {
  if (scope === 'all') {
    const res = await db.from('pta_questions').update(record).eq('id', q.id).select().single();
    if (res.error) return { error: res.error.message };
    Object.assign(q, res.data);
    return { selected };
  }
  const ins = await db.from('pta_questions').insert(record).select().single();
  if (ins.error) return { error: ins.error.message };
  BANK.push(ins.data);
  const next = selected.slice();
  next[index] = ins.data.id;
  if (session) {
    const saved = (session.question_ids || []).map(id => (id === q.id ? ins.data.id : id));
    const up = await db.from('pta_sessions').update({ question_ids: saved }).eq('id', session.id).select().single();
    if (up.error) return { error: up.error.message };
    Object.assign(session, up.data);
  }
  return { selected: next };
}

// ── Sessions list ─────────────────────────────────
function sessionLink(s) {
  return s.is_default ? SITE_URL : SITE_URL + '?s=' + encodeURIComponent(s.slug);
}

function followLink(s) {
  return SITE_URL + 'follow.html' + (s.is_default ? '' : '?s=' + encodeURIComponent(s.slug));
}

function liveCount(s) {
  return (s.question_ids || []).filter(id => BANK.some(q => q.id === id && !q.archived)).length;
}

// Workshop-day checklist at the top of the Quizzes tab (can be hidden; "Show the workshop steps" brings it back)
function renderChecklist() {
  const box = document.getElementById('sGuide');
  if (!box) return;
  const hidden = localStorage.getItem('pta_hide_guide') === '1';
  const toggle = el('button', { class: 'btn btn-outline btn-sm', style: 'width:auto', text: hidden ? 'Show the workshop steps' : 'Hide',
    onclick: () => { localStorage.setItem('pta_hide_guide', hidden ? '0' : '1'); renderChecklist(); } });
  if (hidden) return box.replaceChildren(toggle);
  const step = (title, text) => el('li', {}, el('strong', { text: title + ' ' }), el('span', { text }));
  box.replaceChildren(el('div', { class: 'guide-card' },
    el('div', { class: 'guide-head' }, el('h3', { text: 'Workshop day: what to do' }), toggle),
    el('ol', {},
      step('Before:', 'create a quiz (+ New quiz), add questions from the question bank. Keep it Closed.'),
      step('During the workshop:', 'press ▶ Live game and show it on the projector. People join with the QR code. No scores are saved.'),
      step('End of training:', 'switch the quiz to Open and show its QR (or send Copy link). People fill in the journal, then the quiz.'),
      step('After:', 'switch it back to Closed. In Insights, read "What to do next" and match journal skills. Results → Export CSV for a file.'),
      step('After about 30 days:', 'tick "30-day follow-up" on the quiz and send its link (Copy follow-up link). People find their answers with their mobile or email and first name. Untick it when done.'))));
}

function renderSessions() {
  renderChecklist();
  const list = document.getElementById('sList');
  if (!SESSIONS.length) {
    list.replaceChildren(el('div', { class: 'empty-note', text: 'No quizzes yet.' }));
    return;
  }
  list.replaceChildren(...SESSIONS.map(s => {
    const takers = (typeof allSubmissions !== 'undefined' ? allSubmissions : []).filter(r => r.session_id === s.id).length;
    const n = liveCount(s);
    const link = sessionLink(s);
    const activeToggle = el('label', { class: 'toggle-switch', title: 'Open / closed' },
      el('input', { type: 'checkbox', checked: s.active, onchange: e => setSessionActive(s, e.target.checked, e.target) }),
      el('span', { class: 'toggle-slider' }));
    const copyBtn = el('button', { class: 'btn btn-outline btn-sm', text: 'Copy link' });
    copyBtn.addEventListener('click', () => copyText(link, copyBtn));
    const back = (typeof allSubmissions !== 'undefined' ? allSubmissions : []).filter(r => r.session_id === s.id && r.followup).length;
    const fuToggle = el('label', { class: 'check-label', title: 'Opens follow.html for this quiz (about 30 days after the training)' },
      el('input', { type: 'checkbox', checked: !!s.followup_open, onchange: e => setSessionFollowup(s, e.target.checked, e.target) }),
      ' 30-day follow-up');
    const fuCopy = el('button', { class: 'btn btn-outline btn-sm', text: 'Copy follow-up link' });
    fuCopy.addEventListener('click', () => copyText(followLink(s), fuCopy));

    return el('div', { class: 'item-card' + (s.active ? '' : ' archived') },
      el('div', { class: 'item-main' },
        el('div', { class: 'item-meta' },
          s.is_default ? el('span', { class: 'badge badge-topic', text: 'Default link' }) : null,
          el('span', { class: 'badge ' + (s.active ? 'badge-green' : 'badge-red'), text: s.active ? 'Open' : 'Closed' }),
          s.session_date ? el('span', { class: 'item-sub', text: new Date(s.session_date).toLocaleDateString('en-GB') }) : null),
        el('div', { class: 'item-title', text: s.name }),
        el('div', { class: 'item-sub', text: n + ' questions · ' + takers + ' submissions' + (s.followup_open || back ? ' · ' + back + ' back at 30 days' : '') }),
        el('a', { class: 'item-link', href: link, target: '_blank', rel: 'noopener', text: link })),
      el('div', { class: 'item-actions' },
        activeToggle,
        copyBtn,
        el('a', { class: 'btn btn-outline btn-sm', target: '_blank', rel: 'noopener',
          href: 'qr.html?' + (s.is_default ? '' : 's=' + encodeURIComponent(s.slug) + '&') + 'name=' + encodeURIComponent(s.name), text: 'QR' }),
        el('button', { class: 'btn btn-outline btn-sm', text: '🏆 Top 3', onclick: () => openTop3(s) }),
        el('button', { class: 'btn btn-outline btn-sm', text: '▶ Live game', onclick: () => openLiveStart(s) }),
        el('button', { class: 'btn btn-outline btn-sm', text: 'Edit', onclick: () => openSessionEditor(s) })),
      el('div', { class: 'item-actions item-followup' },
        fuToggle,
        s.followup_open ? fuCopy : null,
        s.followup_open ? el('a', { class: 'btn btn-outline btn-sm', target: '_blank', rel: 'noopener',
          href: 'qr.html?page=follow&' + (s.is_default ? '' : 's=' + encodeURIComponent(s.slug) + '&') + 'name=' + encodeURIComponent(s.name + ' · 30 days later'), text: 'Follow-up QR' }) : null));
  }));
}

// ── Top 3 card (shown on the projector at the workshop) ──
// Ranking: highest %, then more correct answers, then whoever submitted first.
function topThree(sessionId) {
  return (typeof allSubmissions !== 'undefined' ? allSubmissions : [])
    .filter(r => r.session_id === sessionId)
    .slice()
    .sort((a, b) => (b.score_pct - a.score_pct) || (b.score - a.score) ||
      (new Date(a.created_at) - new Date(b.created_at)))
    .slice(0, 3);
}

function openTop3(s) {
  closeTop3();
  const top = topThree(s.id);
  const medals = ['🥇', '🥈', '🥉'];
  const place = (r, i) => el('div', { class: 'podium-place podium-' + (i + 1) },
    el('div', { class: 'podium-medal', text: medals[i] }),
    el('div', { class: 'podium-name', dir: 'auto', text: r.name }),
    el('div', { class: 'podium-score', text: r.score_pct + '%' }),
    el('div', { class: 'podium-detail', text: r.score + ' / ' + rowTotal(r) }),
    el('div', { class: 'podium-block', text: String(i + 1) }));
  // Visual order on the stage: 2nd, 1st, 3rd
  const stage = top.length
    ? el('div', { class: 'podium' }, ...[1, 0, 2].filter(i => top[i]).map(i => place(top[i], i)))
    : el('div', { class: 'podium-empty', text: 'No submissions yet for this session · لا توجد مشاركات بعد' });

  const fsBtn = el('button', { class: 'btn btn-outline btn-sm', text: 'Full screen' });
  fsBtn.addEventListener('click', () => {
    const box = document.getElementById('top3Overlay');
    if (document.fullscreenElement) document.exitFullscreen();
    else if (box && box.requestFullscreen) box.requestFullscreen();
  });

  const overlay = el('div', { class: 'top3-overlay', id: 'top3Overlay' },
    el('div', { class: 'top3-bar' }, fsBtn,
      el('button', { class: 'btn btn-outline btn-sm', text: 'Close ✕', onclick: closeTop3 })),
    el('div', { class: 'top3-card' },
      el('div', { class: 'top3-kicker', text: 'Top 3 · الأوائل الثلاثة' }),
      el('h2', { class: 'top3-title', dir: 'auto', text: s.name }),
      stage,
      el('div', { class: 'top3-foot', text: 'Congratulations · تهانينا' })));
  document.body.append(overlay);
  document.addEventListener('keydown', top3Keys);
}

function top3Keys(e) { if (e.key === 'Escape' && !document.fullscreenElement) closeTop3(); }

function closeTop3() {
  document.removeEventListener('keydown', top3Keys);
  if (document.fullscreenElement) document.exitFullscreen();
  const o = document.getElementById('top3Overlay');
  if (o) o.remove();
}

function copyText(text, btn) {
  const done = () => { const t = btn.textContent; btn.textContent = 'Copied ✓'; setTimeout(() => { btn.textContent = t; }, 1500); };
  navigator.clipboard.writeText(text).then(done).catch(() => {
    const ta = el('textarea', { style: 'position:fixed;opacity:0' }); ta.value = text;
    document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); done();
  });
}

async function setSessionFollowup(s, open, input) {
  const { error } = await db.from('pta_sessions').update({ followup_open: open }).eq('id', s.id);
  if (error) { input.checked = !open; return showBankError(error.message); }
  s.followup_open = open;
  renderSessions();
}

async function setSessionActive(s, active, input) {
  const { error } = await db.from('pta_sessions').update({ active }).eq('id', s.id);
  if (error) { input.checked = !active; return showBankError(error.message); }
  s.active = active;
  renderSessions();
}

function slugify(name) {
  const base = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
  return base.length >= 2 ? base : 'session-' + Math.random().toString(36).slice(2, 6);
}

// ── Session editor ────────────────────────────────
function openSessionEditor(s) {
  let selected = s ? [...(s.question_ids || [])] : [];
  let editingIndex = -1;   // question row open for editing inside this quiz
  const nameIn = el('input', { type: 'text', value: s ? s.name : '', placeholder: 'e.g. Objection Handling — Baghdad, Jan 2027' });
  const dateIn = el('input', { type: 'date', value: s && s.session_date ? s.session_date : '' });
  const slugIn = el('input', { type: 'text', value: s ? s.slug : '', placeholder: 'auto from name', dir: 'ltr' });
  const activeIn = el('input', { type: 'checkbox', checked: s ? s.active : false });   // new quiz starts closed: open it at the end of training
  // Up to 3 open questions for this session; all blank = the default three
  const openNow = s && Array.isArray(s.open_questions) ? s.open_questions : [];
  const openIns = [0, 1, 2].map(i => ({
    en: el('input', { type: 'text', value: (openNow[i] || {}).en || '', placeholder: 'Question ' + (i + 1) + ' (English)' }),
    ar: el('input', { type: 'text', value: (openNow[i] || {}).ar || '', placeholder: 'السؤال ' + (i + 1) + ' (عربي)', dir: 'rtl' })
  }));
  let slugTouched = !!s;
  slugIn.addEventListener('input', () => { slugTouched = true; });
  nameIn.addEventListener('input', () => { if (!slugTouched) slugIn.value = slugify(nameIn.value); });

  const selectedBox = el('div', { class: 'pick-list' });
  const topicSel = el('select', {}, el('option', { value: 'all', text: 'All topics' }), topics().map(t => el('option', { value: t, text: t })));
  const availBox = el('div', { class: 'pick-list' });
  const countLabel = el('label');

  function renderPicker() {
    document.getElementById('editError').classList.remove('visible');
    countLabel.textContent = 'Questions in this quiz (' + selected.length + '), in order';
    selectedBox.replaceChildren(...(selected.length ? selected.map((id, i) => {
      const q = BANK.find(x => x.id === id);
      const gone = !q || q.archived;
      if (i === editingIndex && q) return inlineEditor(q, i);
      const correct = q ? (q.options || []).find(o => o.key === q.correct) : null;
      return el('div', { class: 'pick-row' + (gone ? ' archived' : '') },
        el('span', { class: 'pick-num', text: String(i + 1) }),
        el('span', { class: 'pick-text', text: q ? q.en : '(deleted question)' },
          el('small', { text: q ? ' · ' + q.topic + (gone ? ' · removed, not shown in quiz' : '') : '' }),
          correct ? el('small', { class: 'pick-answer', text: '✓ ' + correct.key.toUpperCase() + ') ' + correct.en }) : null),
        q && !gone ? el('button', { class: 'pick-btn', title: 'Edit question and answers', text: '✎',
          onclick: () => { editingIndex = i; renderPicker(); } }) : null,
        el('button', { class: 'pick-btn', title: 'Move up', text: '↑', disabled: i === 0,
          onclick: () => { [selected[i - 1], selected[i]] = [selected[i], selected[i - 1]]; editingIndex = -1; renderPicker(); } }),
        el('button', { class: 'pick-btn', title: 'Move down', text: '↓', disabled: i === selected.length - 1,
          onclick: () => { [selected[i + 1], selected[i]] = [selected[i], selected[i + 1]]; editingIndex = -1; renderPicker(); } }),
        el('button', { class: 'pick-btn', title: 'Take out', text: '✕',
          onclick: () => { selected.splice(i, 1); editingIndex = -1; renderPicker(); } }));
    }) : [el('div', { class: 'empty-note', text: 'No questions yet — add from the bank below.' })]));

    const topic = topicSel.value;
    const avail = BANK.filter(q => !q.archived && !selected.includes(q.id) && (topic === 'all' || q.topic === topic));
    availBox.replaceChildren(...(avail.length ? avail.map(q =>
      el('div', { class: 'pick-row' },
        el('span', { class: 'pick-text', text: q.en }, el('small', { text: ' · ' + q.topic })),
        el('button', { class: 'pick-btn pick-add', text: '+ Add', onclick: () => { selected.push(q.id); renderPicker(); } })))
      : [el('div', { class: 'empty-note', text: 'Nothing left to add for this topic.' })]));
    addAllBtn.disabled = !avail.length;
    addAllBtn._avail = avail;
  }
  function inlineEditor(q, i) {
    const form = buildQuestionForm(q);
    const others = sessionsUsing(q.id).filter(x => !s || x.id !== s.id);
    const scopeName = 'scope' + i;
    const thisIn = el('input', { type: 'radio', name: scopeName, value: 'this', checked: true });
    const allIn = el('input', { type: 'radio', name: scopeName, value: 'all' });
    const err = el('div', { class: 'error-msg' });
    const saveBtn = el('button', { class: 'btn btn-primary btn-sm', text: 'Save question' });
    saveBtn.addEventListener('click', async () => {
      err.classList.remove('visible');
      const { error, record } = form.read();
      if (error) { err.textContent = error; err.classList.add('visible'); return; }
      saveBtn.disabled = true;
      const scope = others.length && thisIn.checked ? 'this' : 'all';
      const res = await saveQuestionInQuiz(q, record, scope, selected, i, s);
      saveBtn.disabled = false;
      if (res.error) { err.textContent = 'Save failed: ' + res.error; err.classList.add('visible'); return; }
      selected = res.selected;
      editingIndex = -1;
      fillTopicFilter();
      renderQuestions();
      renderSessions();
      renderPicker();
    });
    return el('div', { class: 'pick-edit' },
      el('div', { class: 'pick-edit-head', text: 'Question ' + (i + 1) }),
      form.node,
      others.length ? el('div', { class: 'form-group' },
        el('label', { text: 'This question is also in: ' + others.map(x => x.name).join(', ') }),
        el('label', { class: 'check-label' }, thisIn, ' Change it only in this quiz (saves a copy)'),
        el('label', { class: 'check-label' }, allIn, ' Change it in every quiz')) : null,
      el('p', { class: 'field-hint', text: 'Saved straight away. Past results keep the old wording.' }),
      err,
      el('div', { class: 'pick-toolbar' }, saveBtn,
        el('button', { class: 'btn btn-outline btn-sm', text: 'Cancel', onclick: () => { editingIndex = -1; renderPicker(); } })));
  }
  const addAllBtn = el('button', { class: 'btn btn-outline btn-sm', text: 'Add all shown' });
  addAllBtn.addEventListener('click', () => { selected.push(...addAllBtn._avail.map(q => q.id)); renderPicker(); });
  topicSel.addEventListener('change', renderPicker);

  const body = el('div', {},
    field('Quiz name', nameIn, 'Shown to participants at the top of the quiz.'),
    field('Date', dateIn),
    field('Link code', slugIn, s && s.is_default
      ? 'Default quiz: also opens from the plain link without a code.'
      : 'Letters, numbers and dashes. Changing it breaks links/QR codes already shared.'),
    el('label', { class: 'check-label' }, activeIn, ' Open: participants can send answers (open it at the end of training)'),
    el('div', { class: 'form-group mt-16' },
      el('label', { text: 'Written questions for this quiz (optional)' }),
      el('small', { class: 'text-muted', text: 'Leave all blank to use the default three questions.' }),
      ...openIns.map(o => el('div', { class: 'open-q-pair' }, o.en, o.ar))),
    el('div', { class: 'form-group mt-16' }, countLabel, selectedBox),
    el('div', { class: 'form-group' },
      el('label', { text: 'Add from question bank' }),
      el('div', { class: 'pick-toolbar' }, topicSel, addAllBtn),
      availBox));
  renderPicker();

  openEditor(s ? 'Edit quiz' : 'New quiz', body, async () => {
    const record = {
      name: nameIn.value.trim(),
      session_date: dateIn.value || null,
      slug: (slugIn.value.trim() || slugify(nameIn.value)).toLowerCase(),
      active: activeIn.checked,
      question_ids: selected,
      open_questions: (() => {
        const list = openIns.map(o => ({ en: o.en.value.trim(), ar: o.ar.value.trim() })).filter(o => o.en || o.ar);
        return list.length ? list : null;
      })()
    };
    if (!record.name) return 'Please give the session a name.';
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(record.slug)) return 'Link code: 2–40 characters, lowercase letters, numbers and dashes only.';
    if (!selected.some(id => BANK.some(q => q.id === id && !q.archived))) return 'Add at least one question.';

    const res = s
      ? await db.from('pta_sessions').update(record).eq('id', s.id).select().single()
      : await db.from('pta_sessions').insert(record).select().single();
    if (res.error) {
      return res.error.code === '23505' ? 'That link code is already used by another session — pick another.' : res.error.message;
    }
    if (s) Object.assign(s, res.data); else SESSIONS.unshift(res.data);
    fillSessionFilter();
    renderSessions();
    renderQuestions();
    if (typeof applyFilters === 'function') applyFilters();
    return null;
  });
}
