// ── State ─────────────────────────────────────────
let lang = localStorage.getItem('lang') || 'en';
let currentQ = 0;
const answers = {};
const confidence = {}; // {qid: 'sure' | 'think' | 'guess'}
const ratings = {};    // {relevance: 1-5, apply: 1-5}
let lastResult = null; // {score, score_pct}, kept so the results screen can switch language
let participantName = '';
let participantCompany = '';
let participantMobile = '';
let participantEmail = '';
let SESSION = null; // { id, slug, name, session_date }
let QUIZ = [];      // questions of this session, loaded from the database

// ── Language ──────────────────────────────────────
function toggleLang() {
  lang = lang === 'en' ? 'ar' : 'en';
  localStorage.setItem('lang', lang);
  applyLang();
}

function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.getElementById('langBtn').textContent = t('langToggle', lang);
  document.getElementById('headerTitle').textContent = SESSION ? SESSION.name : t('headerTitle', lang);
  document.getElementById('headerSubtitle').textContent = t('headerSubtitle', lang);
  document.getElementById('regTitle').textContent = t('regTitle', lang);
  document.getElementById('regSubtitle').textContent = t('regSubtitle', lang);
  document.getElementById('nameLabel').textContent = t('namePlaceholder', lang);
  document.getElementById('nameInput').placeholder = t('namePlaceholder', lang);
  document.getElementById('companyLabel').textContent = t('companyLabel', lang);
  document.getElementById('companyInput').placeholder = t('companyPlaceholder', lang);
  document.getElementById('mobileLabel').textContent = t('mobilePlaceholder', lang);
  document.getElementById('mobileInput').placeholder = t('mobilePlaceholder', lang);
  document.getElementById('emailLabel').textContent = t('emailPlaceholder', lang);
  document.getElementById('emailInput').placeholder = t('emailPlaceholder', lang);
  document.getElementById('contactHint').textContent = t('contactHint', lang);
  document.getElementById('orText').textContent = t('orText', lang);
  document.getElementById('startBtn').textContent = t('startBtn', lang);
  document.getElementById('openTitle').textContent = t('openTitle', lang);
  ['journalTitle', 'journalIntro', 'jGoalLabel', 'jGoalHint', 'jSkillsLabel', 'jSkillsHint',
   'jActivitiesLabel', 'jActivitiesHint', 'journalRequired'].forEach(id => {
    const e = document.getElementById(id === 'journalRequired' ? 'journalError' : id);
    if (id !== 'journalRequired' || e.classList.contains('visible')) e.textContent = t(id, lang);
  });
  document.getElementById('jQuarterLabel').textContent = t('jQuarter', lang);
  document.getElementById('jMonthLabel').textContent = t('jMonth', lang);
  document.getElementById('jWeekLabel').textContent = t('jWeek', lang);
  document.getElementById('journalNextBtn').textContent = t('journalNext', lang);
  renderOpenQuestions();
  ['aboutTitle', 'roleLabel', 'yearsLabel', 'regionLabel', 'confLabel', 'commitLabel'].forEach(id => {
    document.getElementById(id).textContent = t(id, lang);
  });
  document.getElementById('rateRelevanceLabel').textContent = t('rateRelevance', lang);
  document.getElementById('rateApplyLabel').textContent = t('rateApply', lang);
  document.querySelectorAll('.scale-low').forEach(e => { e.textContent = '1 = ' + t('scaleLow', lang); });
  document.querySelectorAll('.scale-high').forEach(e => { e.textContent = '5 = ' + t('scaleHigh', lang); });
  fillProfileSelects();
  fillCommitSelect();
  renderRatings();
  document.getElementById('submitBtn').textContent = t('submitBtn', lang);
  document.getElementById('prevBtn').textContent = t('prevBtn', lang);
  document.getElementById('homeBtn').textContent = t('homeBtn', lang);
  document.getElementById('journalBackBtn').textContent = t('prevBtn', lang);
  document.getElementById('openBackBtn').textContent = t('prevBtn', lang);
  renderStepLine();
  document.getElementById('nextBtn').textContent = t('nextBtn', lang);
  document.getElementById('resultsTitle').textContent = t('resultsTitle', lang);
  document.getElementById('thankYouTitle').textContent = t('thankYouTitle', lang);
  document.getElementById('thankYouMsg').textContent = t('thankYouMsg', lang);
  document.getElementById('closedTitle').textContent = t('closedTitle', lang);
  document.getElementById('closedMsg').textContent = t('closedMsg', lang);
  if (QUIZ.length) document.getElementById('scoreOut').textContent = t('outOf', lang, { total: QUIZ.length });
  if (lastResult && document.getElementById('screenResults').classList.contains('active')) {
    showResults(lastResult.score, lastResult.score_pct);
  }
  // Re-render current question if on MCQ screen
  if (document.getElementById('screenMCQ').classList.contains('active')) {
    renderQuestion(currentQ);
  }
}

// ── Small builders ────────────────────────────────
// A row of tap targets that behaves like radio buttons.
function renderChips(container, values, labelOf, selected, onPick) {
  container.replaceChildren(...values.map(v => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (selected === v ? ' selected' : '');
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', selected === v ? 'true' : 'false');
    b.textContent = labelOf(v);
    b.addEventListener('click', () => onPick(v));
    return b;
  }));
}

// Refill a <select>, keeping what the person already picked.
function fillSelect(id, items) {
  const sel = document.getElementById(id);
  const keep = sel.value;
  sel.replaceChildren(...[['', t('selectOne', lang)], ...items].map(([value, text]) => {
    const o = document.createElement('option');
    o.value = value; o.textContent = text;
    return o;
  }));
  if (keep && items.some(([v]) => v === keep)) sel.value = keep;
}

function fillProfileSelects() {
  fillSelect('roleInput', ROLES.map(r => [r, t('role_' + r, lang)]));
  fillSelect('yearsInput', YEARS.map(y => [y, t('years_' + y, lang)]));
  fillSelect('regionInput', REGIONS.map(([code, en, ar]) => [code, lang === 'ar' ? ar : en]));
}

// Commitment choices = the topics of this quiz (value stays the English topic, so results group together).
function fillCommitSelect() {
  const topics = [...new Set(QUIZ.map(q => q.topic).filter(Boolean))];
  fillSelect('commitInput', [...topics.map(tp => [tp, topicLabel(tp, lang)]), ['other', t('commitOther', lang)]]);
}

function renderRatings() {
  [['rateRelevance', 'relevance'], ['rateApply', 'apply']].forEach(([id, key]) => {
    renderChips(document.getElementById(id), [1, 2, 3, 4, 5], String, ratings[key], v => {
      ratings[key] = v;
      document.getElementById('submitError').classList.remove('visible');
      renderRatings();
    });
  });
}

// The session can set its own open questions; otherwise the three default ones are used.
function sessionOpenQuestions() {
  const list = SESSION && Array.isArray(SESSION.open_questions)
    ? SESSION.open_questions.filter(q => q && (q.en || q.ar)).slice(0, 3) : [];
  return list.length ? list : null;
}

function renderOpenQuestions() {
  const custom = sessionOpenQuestions();
  [1, 2, 3].forEach(n => {
    const group = document.getElementById('openQ' + n + 'Group');
    const q = custom ? custom[n - 1] : null;
    group.style.display = custom && !q ? 'none' : '';
    document.getElementById('openQ' + n + 'Label').textContent = q ? (q[lang] || q.en || q.ar) : t('openQ' + n, lang);
    document.getElementById('openQ' + n).placeholder = t('openPlaceholder', lang);
  });
}

// ── Screens ───────────────────────────────────────
// Which step each screen is (shown as "Step 2 of 4: Your learning journal")
const STEPS = { screenReg: 1, screenJournal: 2, screenMCQ: 3, screenOpen: 4 };

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  renderStepLine();
  window.scrollTo(0, 0);
}

function renderStepLine() {
  const active = document.querySelector('.screen.active');
  const n = active && STEPS[active.id];
  const line = document.getElementById('stepLine');
  line.hidden = !n;
  if (n) line.textContent = t('stepOf', lang, { n, total: 4 }) + ' ' + t('step' + n, lang);
}

// Home = the start page. After sending answers it starts a fresh form (e.g. the next person on a shared phone).
function goHome() {
  if (document.getElementById('screenResults').classList.contains('active')) return location.reload();
  if (document.getElementById('screenClosed').classList.contains('active')) return;
  showScreen('screenReg');
}

// ── Validation ────────────────────────────────────
function validateMobile(m) {
  return /^07\d{9}$/.test(m);
}

function validateEmail(e) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}

// Arabic-Indic (٠-٩) and Persian (۰-۹) digits → 0-9
function toLatinDigits(s) {
  return s
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06F0));
}

// Accept the ways people really type an Iraqi number and store one form: 07XXXXXXXXX.
// "+964 770 123 4567", "00964770...", "964770...", "770 123 4567", "٠٧٧٠١٢٣٤٥٦٧" all become "07701234567".
function normalizeMobile(raw) {
  let m = toLatinDigits(raw).replace(/[^\d+]/g, '');
  m = m.replace(/^\+/, '');
  if (m.startsWith('00964')) m = m.slice(5);
  else if (m.startsWith('964')) m = m.slice(3);
  if (/^7\d{9}$/.test(m)) m = '0' + m;
  return m;
}

// Remove stray spaces (common when pasting) and lowercase.
function normalizeEmail(raw) {
  return toLatinDigits(raw).replace(/\s+/g, '').toLowerCase();
}

// ── Registration ──────────────────────────────────
async function handleStart() {
  const nameVal = document.getElementById('nameInput').value.trim();
  const companyVal = document.getElementById('companyInput').value.trim().replace(/\s+/g, ' ');
  const companyErr = document.getElementById('companyError');
  const mobileRaw = document.getElementById('mobileInput').value.trim();
  const mobileVal = mobileRaw ? (normalizeMobile(mobileRaw) || mobileRaw) : '';
  const emailVal = normalizeEmail(document.getElementById('emailInput').value);
  const nameErr = document.getElementById('nameError');
  const mobileErr = document.getElementById('mobileError');
  const emailErr = document.getElementById('emailError');
  const globalErr = document.getElementById('regGlobalError');

  // Clear previous errors
  nameErr.textContent = ''; nameErr.classList.remove('visible');
  companyErr.textContent = ''; companyErr.classList.remove('visible');
  mobileErr.textContent = ''; mobileErr.classList.remove('visible');
  emailErr.textContent = ''; emailErr.classList.remove('visible');
  globalErr.textContent = ''; globalErr.classList.remove('visible');

  let valid = true;

  if (!nameVal) {
    nameErr.textContent = t('nameRequired', lang);
    nameErr.classList.add('visible');
    valid = false;
  }

  if (!companyVal) {
    companyErr.textContent = t('companyRequired', lang);
    companyErr.classList.add('visible');
    valid = false;
  }

  // Require at least one contact
  if (!mobileVal && !emailVal) {
    mobileErr.textContent = t('contactRequired', lang);
    mobileErr.classList.add('visible');
    valid = false;
  } else {
    // Validate whichever fields are filled
    if (mobileVal && !validateMobile(mobileVal)) {
      mobileErr.textContent = t('mobileInvalid', lang);
      mobileErr.classList.add('visible');
      valid = false;
    }
    if (emailVal && !validateEmail(emailVal)) {
      emailErr.textContent = t('emailInvalid', lang);
      emailErr.classList.add('visible');
      valid = false;
    }
  }

  if (!valid) return;

  const btn = document.getElementById('startBtn');
  btn.disabled = true;
  btn.textContent = t('checking', lang);

  try {
    const { data: exists, error } = await db.rpc('check_contact_exists_in_session', {
      p_mobile: mobileVal || null,
      p_email: emailVal || null,
      p_session_id: SESSION.id
    });
    if (error) throw error;
    if (exists) {
      globalErr.textContent = t('contactExists', lang);
      globalErr.classList.add('visible');
      btn.disabled = false;
      btn.textContent = t('startBtn', lang);
      return;
    }
  } catch (e) {
    globalErr.textContent = t('submitError', lang);
    globalErr.classList.add('visible');
    btn.disabled = false;
    btn.textContent = t('startBtn', lang);
    return;
  }

  participantName = nameVal;
  participantCompany = companyVal;
  participantMobile = mobileVal;
  participantEmail = emailVal;
  btn.disabled = false;
  btn.textContent = t('startBtn', lang);
  currentQ = 0;
  showScreen('screenJournal');
}

// ── Learning journal (before the quiz) ────────────
function readJournal() {
  const v = id => document.getElementById(id).value.trim();
  return {
    goal: v('jGoal'),
    skills: ['jSkill1', 'jSkill2', 'jSkill3'].map(v).filter(Boolean),
    quarter: v('jQuarter'),
    month: v('jMonth'),
    week: v('jWeek')
  };
}

function handleJournalNext() {
  const j = readJournal();
  const errEl = document.getElementById('journalError');
  const empty = [!j.goal && 'jGoal', !j.skills.length && 'jSkill1', !j.quarter && 'jQuarter',
    !j.month && 'jMonth', !j.week && 'jWeek'].filter(Boolean);
  if (empty.length) {
    errEl.textContent = t('journalRequired', lang);
    errEl.classList.add('visible');
    const first = document.getElementById(empty[0]);
    flash(first);
    first.focus();
    return;
  }
  errEl.textContent = ''; errEl.classList.remove('visible');
  showScreen('screenMCQ');
  renderQuestion(currentQ);
}

// ── MCQ ───────────────────────────────────────────
function renderQuestion(index) {
  const q = QUIZ[index];
  const total = QUIZ.length;
  const pct = Math.round(((index + 1) / total) * 100);

  document.getElementById('progressLabel').textContent = t('questionOf', lang, { n: index + 1, total });
  document.getElementById('progressFill').style.width = pct + '%';
  document.getElementById('questionText').textContent = q[lang] || q.en;

  const list = document.getElementById('optionsList');
  list.innerHTML = '';
  q.options.forEach(opt => {
    const li = document.createElement('li');
    li.className = 'option-item';
    const isChecked = answers[q.id] === opt.key;

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = `mcq_${q.id}`;
    radio.id = `opt_${q.id}_${opt.key}`;
    radio.value = opt.key;
    if (isChecked) radio.checked = true;
    radio.addEventListener('change', () => {
      answers[q.id] = opt.key;
    });

    const keySpan = document.createElement('span');
    keySpan.className = 'option-key';
    keySpan.textContent = opt.key.toUpperCase();

    const labelEl = document.createElement('label');
    labelEl.htmlFor = `opt_${q.id}_${opt.key}`;
    labelEl.appendChild(keySpan);
    labelEl.appendChild(document.createTextNode(' ' + (opt[lang] || opt.en)));

    li.appendChild(radio);
    li.appendChild(labelEl);
    list.appendChild(li);
  });

  renderConfidence(q);

  // Hide prev on first question
  document.getElementById('prevBtn').style.display = '';   // on question 1, Back returns to the journal
  // Last question next button still says "Next" — navigates to open questions
  document.getElementById('nextBtn').textContent = t('nextBtn', lang);
}

function renderConfidence(q) {
  renderChips(document.getElementById('confChips'), ['sure', 'think', 'guess'], v => t('conf_' + v, lang), confidence[q.id], v => {
    confidence[q.id] = v;
    renderConfidence(q);
  });
}

function flash(el) {
  el.style.outline = '2px solid var(--danger)';
  el.style.borderRadius = '8px';
  setTimeout(() => { el.style.outline = ''; el.style.borderRadius = ''; }, 800);
}

function prevQuestion() {
  if (currentQ === 0) return showScreen('screenJournal');
  if (currentQ > 0) {
    currentQ--;
    renderQuestion(currentQ);
    window.scrollTo(0, 0);
  }
}

function nextQuestion() {
  const q = QUIZ[currentQ];
  // Both an answer and "how sure" are needed before moving on
  if (!answers[q.id]) return flash(document.getElementById('optionsList'));
  if (!confidence[q.id]) return flash(document.getElementById('confBox'));
  if (currentQ < QUIZ.length - 1) {
    currentQ++;
    renderQuestion(currentQ);
    window.scrollTo(0, 0);
  } else {
    // All MCQ answered — go to open questions
    showScreen('screenOpen');
  }
}

// ── Submit ────────────────────────────────────────
// The server scores the answers and only then returns the answer key,
// so correct answers are never in the page before submitting.
async function handleSubmit() {
  const btn = document.getElementById('submitBtn');
  const errEl = document.getElementById('submitError');
  errEl.classList.remove('visible');

  btn.disabled = true;
  btn.textContent = t('submitting', lang);

  const fail = msgKey => {
    btn.disabled = false;
    btn.textContent = t('submitBtn', lang);
    errEl.textContent = t(msgKey, lang);
    errEl.classList.add('visible');
  };

  if (!ratings.relevance || !ratings.apply) {
    flash(document.getElementById(!ratings.relevance ? 'rateRelevance' : 'rateApply'));
    return fail('ratingsRequired');
  }

  const base = {
    p_session_id: SESSION.id,
    p_name: participantName,
    p_mobile: participantMobile || null,
    p_email: participantEmail || null,
    p_lang: lang,
    p_answers: answers,
    p_open_q1: document.getElementById('openQ1').value.trim(),
    p_open_q2: document.getElementById('openQ2').value.trim(),
    p_open_q3: document.getElementById('openQ3').value.trim()
  };
  const profile = {
    role: document.getElementById('roleInput').value || undefined,
    years: document.getElementById('yearsInput').value || undefined,
    region: document.getElementById('regionInput').value || undefined
  };
  const v2 = {
    ...base,
    p_confidence: confidence,
    p_profile: profile,
    p_ratings: ratings,
    p_commitment: document.getElementById('commitInput').value
  };
  let { data, error } = await db.rpc('pta_submit_v3', { ...v2, p_company: participantCompany, p_journal: readJournal() });
  // Database not upgraded yet: step back to the older submits so nobody loses their answers.
  if (error && error.code === 'PGRST202') ({ data, error } = await db.rpc('pta_submit_v2', { ...v2, p_company: participantCompany }));
  if (error && error.code === 'PGRST202') ({ data, error } = await db.rpc('pta_submit_v2', v2));
  if (error && error.code === 'PGRST202') ({ data, error } = await db.rpc('pta_submit', base));

  if (error || !data) return fail('submitError');
  if (data.error === 'exists') return fail('contactExists');
  if (data.error) return fail('submitError');

  QUIZ.forEach(q => { q.correct = (data.correct || {})[q.id]; });
  clearDraft();
  showResults(data.score, data.score_pct);
}

// ── Results ───────────────────────────────────────
function showResults(score, score_pct) {
  lastResult = { score, score_pct };
  showScreen('screenResults');

  const gradeClass = score_pct >= 70 ? 'green' : score_pct >= 50 ? 'amber' : 'red';
  const circle = document.getElementById('scoreCircle');
  circle.className = 'score-circle ' + gradeClass;

  document.getElementById('scoreNum').textContent = score;
  document.getElementById('scoreOut').textContent = t('outOf', lang, { total: QUIZ.length });
  document.getElementById('scorePct').textContent = score_pct + '%';

  const gradeKey = score_pct >= 70 ? 'gradeExcellent' : score_pct >= 50 ? 'gradeGood' : 'gradeNeedsWork';
  document.getElementById('gradeMsg').textContent = t(gradeKey, lang);

  document.getElementById('resultsTitle').textContent = t('resultsTitle', lang);
  document.getElementById('thankYouTitle').textContent = t('thankYouTitle', lang);
  document.getElementById('thankYouMsg').textContent = t('thankYouMsg', lang);

  const list = document.getElementById('resultsList');
  list.innerHTML = '';
  const note = document.createElement('p');
  note.className = 'text-muted result-note';
  note.textContent = t('reviewNote', lang);
  list.appendChild(note);
  QUIZ.forEach(q => {
    const isCorrect = answers[q.id] === q.correct;
    const yourOpt = q.options.find(o => o.key === answers[q.id]);

    const div = document.createElement('div');
    div.className = 'result-item ' + (isCorrect ? 'correct' : 'wrong');

    const qDiv = document.createElement('div');
    qDiv.className = 'result-q';
    const icon = document.createElement('span');
    icon.className = 'result-icon';
    icon.textContent = isCorrect ? '✓' : '✗';
    qDiv.appendChild(icon);
    qDiv.appendChild(document.createTextNode(q[lang] || q.en));
    div.appendChild(qDiv);

    // Confidence feedback: sure-but-wrong is the one to review first
    const tagKey = !isCorrect && confidence[q.id] === 'sure' ? 'sureWrongTag'
      : isCorrect && confidence[q.id] === 'guess' ? 'guessRightTag' : null;
    if (tagKey) {
      const tag = document.createElement('div');
      tag.className = 'result-tag ' + (isCorrect ? 'tag-guess' : 'tag-sure-wrong');
      tag.textContent = t(tagKey, lang);
      div.appendChild(tag);
    }

    if (!isCorrect) {
      const detail = document.createElement('div');
      detail.className = 'result-detail';
      // The correct option is not shown: others in the room may still be answering. The trainer goes through it.
      const yourText = yourOpt ? (yourOpt[lang] || yourOpt.en) : '—';
      detail.appendChild(document.createTextNode(t('yourAnswerLabel', lang) + ' ' + yourText));
      div.appendChild(detail);
    }

    list.appendChild(div);
  });
}

// ── Init ──────────────────────────────────────────
// Enter key starts; typing in a field clears its error and the "need one contact" message.
['nameInput', 'companyInput', 'mobileInput', 'emailInput'].forEach(id => {
  const el = document.getElementById(id);
  el.addEventListener('keydown', e => { if (e.key === 'Enter') handleStart(); });
  el.addEventListener('input', () => {
    const toClear = [id.replace('Input', 'Error'), 'regGlobalError'];
    if (id === 'mobileInput' || id === 'emailInput') toClear.push('mobileError'); // holds "enter mobile or email"
    toClear.forEach(eid => {
      const err = document.getElementById(eid);
      err.textContent = ''; err.classList.remove('visible');
    });
  });
});

// Load the session from ?s=<code>; no code = the default session.
async function loadQuiz() {
  const startBtn = document.getElementById('startBtn');
  startBtn.disabled = true;
  const slug = new URLSearchParams(location.search).get('s');
  let data = null;
  try {
    const res = await db.rpc('get_session_quiz', { p_slug: slug || null });
    if (res.error) throw res.error;
    data = res.data;
  } catch (e) {
    console.error('Quiz load failed:', e.message || e);
  }
  if (!data || !Array.isArray(data.questions) || !data.questions.length) {
    showScreen('screenClosed');
    return;
  }
  SESSION = { id: data.id, slug: data.slug, name: data.name, session_date: data.session_date,
              open_questions: data.open_questions || null };
  QUIZ = data.questions;
  document.title = SESSION.name;
  startBtn.disabled = false;
  applyLang();
  restoreDraft();
}

// ── Draft: unfinished answers kept on this phone (js/draft.js) ──
let draftTimer = null;
function saveDraft() {
  if (!SESSION || lastResult) return;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    const fields = {};
    DRAFT_FIELDS.forEach(id => { const n = document.getElementById(id); if (n && n.value) fields[id] = n.value; });
    try { localStorage.setItem(draftKey(SESSION.slug), buildDraft({ fields, answers, confidence, ratings }, Date.now())); } catch (e) { /* storage full or blocked */ }
  }, 300);
}

function restoreDraft() {
  let d = null;
  try { d = readDraft(localStorage.getItem(draftKey(SESSION.slug)), Date.now(), QUIZ.map(q => q.id)); } catch (e) { d = null; }
  if (!d) return;
  Object.entries(d.fields).forEach(([id, v]) => { const n = document.getElementById(id); if (n) n.value = v; });
  Object.assign(answers, d.answers);
  Object.assign(confidence, d.confidence);
  Object.assign(ratings, d.ratings);
  applyLang();   // redraws the rating chips with the restored values
}

function clearDraft() {
  clearTimeout(draftTimer);
  try { if (SESSION) localStorage.removeItem(draftKey(SESSION.slug)); } catch (e) { /* ignore */ }
}

['input', 'change', 'click'].forEach(ev => document.addEventListener(ev, saveDraft));

applyLang();
loadQuiz();
