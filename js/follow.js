// 30-day follow-up page: find → remember → plan → quiz → result. Data via pta_followup_find / pta_followup_submit.
const F_SLUG = new URLSearchParams(location.search).get('s') || '';
const F_DRAFT_KEY = 'pta_fdraft_' + (F_SLUG || 'default');
const F_DRAFT_MS = 6 * 60 * 60 * 1000;   // same as day 1: shared phones at workshops
let lang = localStorage.getItem('pta_lang') === 'ar' ? 'ar' : 'en';
// person = what find returned; contact/first are kept in memory only (never in the phone draft)
const F = { step: 1, contact: '', first: '', person: null, skills: ['', '', ''], acts: {}, note: '', answers: {}, confidence: {}, q: 0, result: null };

function fe(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  Object.entries(attrs || {}).forEach(([k, v]) => {
    if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  });
  kids.flat().forEach(c => c != null && n.append(c));
  return n;
}
const T = (k, v) => t(k, lang, v);

function saveFollowDraft() {
  if (!F.person) return;
  const d = { v: 1, at: Date.now(), who: draftOwner(F.contact, F.first), step: F.step, skills: F.skills, acts: F.acts, note: F.note, answers: F.answers, confidence: F.confidence, q: F.q };
  try { localStorage.setItem(F_DRAFT_KEY, JSON.stringify(d)); } catch (e) { /* storage blocked */ }
}
function restoreFollowDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(F_DRAFT_KEY) || 'null');
    if (!d || d.v !== 1 || Date.now() - d.at > F_DRAFT_MS) return;
    if (d.who !== draftOwner(F.contact, F.first)) { localStorage.removeItem(F_DRAFT_KEY); return; }   // someone else's draft on a shared phone
    const ids = new Set(F.person.questions.map(q => q.id));
    if (Array.isArray(d.skills)) F.skills = [0, 1, 2].map(i => String(d.skills[i] || '').slice(0, 200));
    ['week', 'month', 'quarter'].forEach(k => { if (['done', 'partly', 'not'].includes((d.acts || {})[k])) F.acts[k] = d.acts[k]; });
    F.note = String(d.note || '').slice(0, 500);
    Object.entries(d.answers || {}).forEach(([k, v]) => { if (ids.has(k)) F.answers[k] = v; });
    Object.entries(d.confidence || {}).forEach(([k, v]) => { if (ids.has(k)) F.confidence[k] = v; });
    if ([2, 3, 4].includes(d.step)) F.step = d.step;
    if (Number.isInteger(d.q) && d.q >= 0 && d.q < F.person.questions.length) F.q = d.q;
  } catch (e) { /* bad draft: ignore */ }
}

function toggleFollowLang() {
  lang = lang === 'ar' ? 'en' : 'ar';
  localStorage.setItem('pta_lang', lang);
  render();
}

function stepLine() {
  const line = document.getElementById('stepLine');
  const names = ['fStep1', 'fStep2', 'fStep3', 'fStep4'];
  line.hidden = F.step > 4;
  if (F.step <= 4) line.textContent = T('stepOf', { n: F.step, total: 4 }) + ' ' + T(names[F.step - 1]);
}

function msg(text) { return fe('div', { class: 'error-msg', id: 'fMsg', text: text || '' }); }
function navRow(back, next, nextLabel) {
  return fe('div', { class: 'nav-row', style: 'display:flex;gap:10px;margin-top:16px' },
    back ? fe('button', { class: 'btn btn-outline', text: T('prevBtn'), onclick: back }) : null,
    fe('button', { class: 'btn btn-primary', id: 'fNext', text: nextLabel || T('nextBtn'), onclick: next }));
}
function chips(values, labelOf, selected, onPick) {
  return fe('div', { class: 'chip-row', role: 'radiogroup' }, values.map(v =>
    fe('button', { type: 'button', class: 'chip' + (selected === v ? ' selected' : ''), role: 'radio',
      'aria-checked': selected === v ? 'true' : 'false', text: labelOf(v), onclick: () => onPick(v) })));
}

function render(scroll = true) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.getElementById('fHeader').textContent = T('fTitle');
  document.getElementById('fSub').textContent = T('fSubtitle');
  document.getElementById('homeBtn').textContent = T('homeBtn');
  document.getElementById('langBtn').textContent = lang === 'ar' ? 'EN' : 'عر';
  stepLine();
  const card = document.getElementById('fCard');
  card.replaceChildren(...[null, viewFind, viewRecall, viewPlan, viewQuiz, viewResult][F.step]());
  if (scroll) window.scrollTo(0, 0);   // new step: top; a tap on a choice keeps the page where it is
}

function viewFind() {
  const contact = fe('input', { type: 'text', id: 'fContact', dir: 'ltr', autocomplete: 'tel', value: F.contact });
  const first = fe('input', { type: 'text', id: 'fFirst', dir: 'auto', autocomplete: 'given-name', value: F.first });
  return [
    fe('p', { class: 'text-muted', text: T('fFindIntro') }),
    fe('div', { class: 'form-group' }, fe('label', { for: 'fContact', text: T('fContactLabel') }), contact),
    fe('div', { class: 'form-group' }, fe('label', { for: 'fFirst', text: T('fFirstNameLabel') }), first),
    fe('button', { class: 'btn btn-primary', id: 'fFind', text: T('fFindBtn'), onclick: () => doFind(contact.value, first.value) }),
    msg()];
}

async function doFind(contactRaw, firstRaw) {
  const box = document.getElementById('fMsg');
  F.contact = contactKey(contactRaw); F.first = String(firstRaw || '').trim();
  if (!F.contact || !F.first) { box.textContent = T('fFindRequired'); return; }
  const btn = document.getElementById('fFind'); btn.disabled = true; btn.textContent = T('submitting');
  try {
    const { data, error } = await db.rpc('pta_followup_find', { p_slug: F_SLUG, p_contact: F.contact, p_first_name: F.first });
    if (error) throw error;
    if (data && data.error) {
      box.textContent = T({ not_open: 'fNotOpen', locked: 'fLocked' }[data.error] || 'fNotFound');
    } else if (data.already) {
      box.textContent = T('fAlready');
    } else {
      F.person = data; F.step = 2;
      restoreFollowDraft();
      return render();
    }
  } catch (e) { box.textContent = T('fError'); }
  btn.disabled = false; btn.textContent = T('fFindBtn');
}

function viewRecall() {
  const inputs = F.skills.map((s, i) => fe('input', { type: 'text', dir: 'auto', maxlength: 200, class: 'mb-8',
    placeholder: T('fSkillPh') + ' ' + (i + 1), value: s, oninput: e => { F.skills[i] = e.target.value; saveFollowDraft(); } }));
  return [
    fe('p', { text: T('fHello', { name: F.person.name, days: F.person.days_since }) }),
    fe('p', { class: 'text-muted', text: T('fRecallIntro') }),
    ...inputs, msg(),
    navRow(null, () => {
      if (!F.skills.some(s => s.trim())) return (document.getElementById('fMsg').textContent = T('fRecallRequired'));
      F.step = 3; saveFollowDraft(); render();
    })];
}

const ACT_KEYS = ['week', 'month', 'quarter'];
function planned() { return ACT_KEYS.filter(k => F.person[k]); }

function viewPlan() {
  const p = F.person;
  if (!p.goal && !planned().length) {
    return [fe('p', { class: 'text-muted', text: T('fNoPlan') }),
      navRow(() => { F.step = 2; render(); }, () => { F.step = 4; saveFollowDraft(); render(); })];
  }
  const label = { week: 'fWeek', month: 'fMonth', quarter: 'fQuarter' };
  const note = fe('textarea', { dir: 'auto', maxlength: 500, rows: 3, oninput: e => { F.note = e.target.value; saveFollowDraft(); } });
  note.value = F.note;
  return [
    fe('p', { class: 'text-muted', text: T('fPlanIntro') }),
    p.goal ? fe('div', { class: 'form-group' }, fe('label', { text: T('fGoalLabel') }), fe('p', { dir: 'auto', class: 'journal-text', text: p.goal })) : null,
    ...planned().map(k => fe('div', { class: 'form-group', id: 'fAct_' + k },
      fe('label', { text: T(label[k]) }), fe('p', { dir: 'auto', class: 'journal-text', text: p[k] }),
      chips(['done', 'partly', 'not'], v => T({ done: 'fDone', partly: 'fPartly', not: 'fNot' }[v]), F.acts[k],
        v => { F.acts[k] = v; saveFollowDraft(); render(false); }))),
    fe('div', { class: 'form-group' }, fe('label', { text: T('fNoteLabel') }), note),
    msg(),
    navRow(() => { F.step = 2; render(); }, () => {
      if (planned().some(k => !F.acts[k])) return (document.getElementById('fMsg').textContent = T('fPlanRequired'));
      F.step = 4; saveFollowDraft(); render();
    })];
}

function viewQuiz() {
  const qs = F.person.questions;
  if (!qs.length) { sendFollowup(); return [fe('p', { text: T('submitting') })]; }
  const q = qs[F.q];
  const last = F.q === qs.length - 1;
  return [
    F.q === 0 ? fe('p', { class: 'text-muted', text: T('fQuizIntro') }) : null,
    fe('p', { class: 'text-muted', text: T('questionOf', { n: F.q + 1, total: qs.length }) }),
    fe('h3', { dir: 'auto', text: q[lang] || q.en }),
    fe('ul', { class: 'options-list', id: 'fOptions' }, q.options.map(o => fe('li', { class: 'option-item' },
      fe('input', { type: 'radio', name: 'fq', id: 'fo_' + o.key, value: o.key, checked: F.answers[q.id] === o.key,
        onchange: () => { F.answers[q.id] = o.key; saveFollowDraft(); } }),
      fe('label', { for: 'fo_' + o.key }, fe('span', { class: 'option-key', text: o.key.toUpperCase() }), ' ' + (o[lang] || o.en))))),
    fe('div', { class: 'confidence-box', id: 'fConf' }, fe('p', { class: 'confidence-label', text: T('confLabel') }),
      chips(['sure', 'think', 'guess'], v => T('conf_' + v), F.confidence[q.id], v => { F.confidence[q.id] = v; saveFollowDraft(); render(false); })),
    msg(),
    navRow(() => { if (F.q === 0) F.step = 3; else F.q--; render(); }, () => {
      if (!F.answers[q.id] || !F.confidence[q.id]) return (document.getElementById('fMsg').textContent = T('fAnswerRequired'));
      if (last) return sendFollowup();
      F.q++; saveFollowDraft(); render();
    }, last ? T('fSend') : null)];
}

async function sendFollowup() {
  const btn = document.getElementById('fNext'); if (btn) { btn.disabled = true; btn.textContent = T('submitting'); }
  try {
    const { data, error } = await db.rpc('pta_followup_submit', {
      p_slug: F_SLUG, p_contact: F.contact, p_first_name: F.first,
      p_skills: F.skills.map(s => s.trim()).filter(Boolean), p_activities: F.acts, p_note: F.note.trim(),
      p_answers: F.answers, p_confidence: F.confidence, p_lang: lang });
    if (error) throw error;
    if (data && data.error) {
      const box = document.getElementById('fMsg');
      if (box) box.textContent = T({ already: 'fAlready', not_open: 'fNotOpen', locked: 'fLocked' }[data.error] || 'fNotFound');
      if (btn) { btn.disabled = false; btn.textContent = T('fSend'); }
      return;
    }
    F.result = data; F.step = 5;
    try { localStorage.removeItem(F_DRAFT_KEY); } catch (e) { /* ignore */ }
    render();
  } catch (e) {
    const box = document.getElementById('fMsg'); if (box) box.textContent = T('fError');
    if (btn) { btn.disabled = false; btn.textContent = T('fSend'); }
  }
}

function viewResult() {
  const r = F.result, qs = F.person.questions;
  return [
    fe('h2', { text: T('fResultTitle') }),
    fe('p', { class: 'result-compare', text: T('fCompare', { a: r.day1_pct, b: r.score_pct }) }),
    fe('ul', { class: 'result-list' }, qs.map(q => fe('li', { dir: 'auto' },
      (r.right[q.id] ? '✓ ' : '✗ ') + (q[lang] || q.en)))),
    fe('p', { class: 'result-note', text: T('reviewNote') }),
    fe('p', { text: T('fThanks') })];
}

render();
