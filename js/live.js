// Live warm-up game — phone page. Polls pta_live_state about once a second and draws the current phase.
// All participant text goes through textContent.

let lang = localStorage.getItem('lang') || 'en';
let me = null;            // {code, player_id, token, name}
let last = null;          // last state from the server
let errors = 0;
let pollTimer = null;
let tickTimer = null;
let deadline = 0;         // local time when the current countdown hits 0
let sending = false;

const $ = id => document.getElementById(id);
const STORE = 'pta_live';

function L(key, vars) { return t(key, lang, vars); }

function toggleLiveLang() {
  lang = lang === 'en' ? 'ar' : 'en';
  localStorage.setItem('lang', lang);
  applyLiveLang();
  if (last) {                       // redraw in the new language; keep the running countdown
    const keep = last, left = (deadline - Date.now()) / 1000;
    last = null;
    render(keep);
    if (keep.state === 'question' || keep.state === 'ready') startCountdown(Math.max(0, left));
  }
}

function applyLiveLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $('langBtn').textContent = t('langToggle', lang);
  $('liveHeader').textContent = L('liveTitle');
  document.title = L('liveTitle');
  $('liveCodeLabel').textContent = L('liveCodeLabel');
  $('liveNameLabel').textContent = L('liveNameLabel');
  $('liveJoinBtn').textContent = L('liveJoin');
  $('liveConn').textContent = L('liveConnection');
  $('liveLeaveBtn').textContent = L('liveLeave');
}

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
}

function joinError(key) {
  const e = $('liveJoinError');
  e.textContent = key ? L(key) : '';
  e.classList.toggle('visible', !!key);
}

// ── Join ──
async function handleJoin() {
  const code = $('liveCode').value.replace(/\D/g, '');
  const name = cleanPlayerName($('liveName').value);
  if (code.length !== 6 || !name) return joinError('liveInvalid');
  joinError('');
  $('liveJoinBtn').disabled = true;
  const { data, error } = await db.rpc('pta_live_join', { p_code: code, p_name: name });
  $('liveJoinBtn').disabled = false;
  if (error) { console.error('join failed:', error.message); return joinError('liveConnection'); }
  if (data.error) {
    const map = { name_taken: 'liveNameTaken', no_game: 'liveNoGame', ended: 'liveEnded', full: 'liveFull', invalid: 'liveInvalid' };
    return joinError(map[data.error] || 'liveInvalid');
  }
  me = { code, player_id: data.player_id, token: data.token, name };
  localStorage.setItem(STORE, JSON.stringify(me));
  $('liveSub').textContent = name;
  show('livePlay');
  poll();
}

function leave(errorKey) {
  localStorage.removeItem(STORE);
  me = null; last = null;
  clearTimeout(pollTimer); clearInterval(tickTimer);
  $('liveSub').textContent = '';
  show('liveJoin');
  joinError(errorKey || '');
}

// ── Polling ──
async function poll() {
  clearTimeout(pollTimer);
  if (!me) return;
  try {
    const { data, error } = await db.rpc('pta_live_state', { p_code: me.code, p_player_id: me.player_id, p_token: me.token });
    if (error) throw error;
    errors = 0;
    $('liveConn').hidden = true;
    if (data.state === 'kicked') return leave('liveNoGame');
    render(data);
    if (data.state === 'ended') {           // final screen stays; no more polling
      localStorage.removeItem(STORE);       // next visit starts at the join screen, not this old game
      return;
    }
  } catch (e) {
    errors++;
    if (errors >= 2) $('liveConn').hidden = false;
  }
  pollTimer = setTimeout(poll, phonePollDelay(errors ? null : last, document.hidden, errors));
}

document.addEventListener('visibilitychange', () => { if (!document.hidden && me && (!last || last.state !== 'ended')) poll(); });

// ── Countdown shown on the phone ──
function startCountdown(seconds) {
  deadline = Date.now() + seconds * 1000;
  clearInterval(tickTimer);
  const tick = () => {
    const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    $('liveBig').textContent = left;
  };
  tick();
  tickTimer = setInterval(tick, 250);
}

// ── Drawing ──
function clear() {
  clearInterval(tickTimer);
  $('liveBig').textContent = '';
  $('liveGrid').replaceChildren();
  $('liveMsg').textContent = '';
  $('liveMsg').className = 'live-msg';
  $('livePodium').replaceChildren();
}

function questionLine(s) {
  return L('liveQuestionOf', { n: s.q_index + 1, total: s.total });
}

function render(s) {
  const sameQuestion = last && last.state === s.state && last.q_index === s.q_index;
  last = s;
  if (s.state === 'question' && sameQuestion && $('liveGrid').childElementCount) {
    // keep the buttons; only re-sync the countdown if it drifted
    if (Math.abs((deadline - Date.now()) / 1000 - s.seconds_left) > 1.5) startCountdown(s.seconds_left);
    if (s.my_choice) lockButtons(s.my_choice);
    return;
  }
  clear();
  const status = $('liveStatus');

  if (s.state === 'lobby') {
    status.textContent = L('livePlayers', { n: s.players });
    $('liveMsg').textContent = L('liveWaiting');
  } else if (s.state === 'ready') {
    status.textContent = questionLine(s);
    $('liveMsg').textContent = L('liveGetReady');
    startCountdown(s.ready_left);
  } else if (s.state === 'question') {
    status.textContent = questionLine(s);
    startCountdown(s.seconds_left);
    drawButtons(s);
    if (s.my_choice) lockButtons(s.my_choice);
  } else if (s.state === 'reveal') {
    status.textContent = questionLine(s);
    const msg = $('liveMsg');
    if (!s.my_choice) { msg.textContent = L('liveNoAnswer'); msg.classList.add('live-none'); }
    else if (s.my_choice === s.correct) { msg.textContent = '✓ ' + L('liveCorrect'); msg.classList.add('live-right'); }
    else { msg.textContent = '✗ ' + L('liveWrong'); msg.classList.add('live-wrong'); }
    $('liveBig').textContent = s.my_points ? L('livePoints', { n: s.my_points }) : '';
    $('livePodium').append(
      el('div', { text: L('liveTotal', { n: s.my_total }) }),
      el('div', { text: L('liveRank', { r: s.my_rank, n: s.players }) }));
  } else if (s.state === 'ended') {
    status.textContent = L('liveFinal');
    $('liveMsg').textContent = L('liveThanks');
    $('liveBig').textContent = L('liveRank', { r: s.my_rank, n: s.players });
    const medals = ['🥇', '🥈', '🥉'];
    $('livePodium').append(
      el('div', { text: L('liveTotal', { n: s.my_total }) }),
      ...(s.top3 || []).map((p, i) => el('div', { class: 'live-top' },
        el('span', { text: medals[i] + ' ' }), el('bdi', { text: p.name }), el('span', { text: ' · ' + p.total }))));
  }
}

function drawButtons(s) {
  const opts = (s.question && s.question.options) || [];
  $('liveGrid').append(...opts.map(o => {
    const st = OPTION_STYLE[o.key] || {};
    const text = (lang === 'ar' ? o.ar : o.en) || o.en || o.ar || '';
    const b = el('button', { class: 'live-opt', 'data-key': o.key, style: 'background:' + st.color, dir: 'auto' },
      el('span', { class: 'live-shape', text: st.shape || '' }), el('span', { text }));
    b.addEventListener('click', () => answer(s.q_index, o.key));
    return b;
  }));
}

function lockButtons(choice) {
  document.querySelectorAll('.live-opt').forEach(b => {
    b.disabled = true;
    b.classList.toggle('live-picked', b.dataset.key === choice);
  });
  $('liveMsg').textContent = L('liveLocked');
}

async function answer(qIndex, key) {
  if (sending || !me) return;
  sending = true;
  lockButtons(key);
  try {
    const { data, error } = await db.rpc('pta_live_answer', { p_player_id: me.player_id, p_token: me.token, p_q_index: qIndex, p_choice: key });
    if (error) throw error;
    if (data.error === 'closed') $('liveMsg').textContent = L('liveTooLate');
    if (data.error === 'invalid') return leave('liveNoGame');
    // 'already': an earlier tap counted; the next poll shows it
  } catch (e) {
    // network: let them try again
    document.querySelectorAll('.live-opt').forEach(b => { b.disabled = false; b.classList.remove('live-picked'); });
    $('liveMsg').textContent = L('liveConnection');
  } finally {
    sending = false;
  }
}

// Small element helper (the admin one lives in admin-bank.js, not loaded here)
function el(tag, props = {}, ...children) {
  const n = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => {
    if (k === 'text') n.textContent = v;
    else if (k === 'class') n.className = v;
    else n.setAttribute(k, v);
  });
  n.append(...children);
  return n;
}

// ── Start ──
(function init() {
  applyLiveLang();
  const code = (new URLSearchParams(location.search).get('c') || '').replace(/\D/g, '').slice(0, 6);
  $('liveCode').value = code;
  try { me = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { me = null; }
  if (me && (!code || me.code === code)) {
    $('liveSub').textContent = me.name;
    show('livePlay');
    poll();
  } else {
    me = null;
    (code ? $('liveName') : $('liveCode')).focus();
  }
})();
