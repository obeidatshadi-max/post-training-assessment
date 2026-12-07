// Live warm-up game — projector screen inside admin.
// The server holds the game; this screen polls pta_live_host_state every second and moves the game on.
// Uses el() from admin-bank.js and helpers from live-common.js.

let LIVE = null;   // {gameId, timer, key, autoSentFor, state, busy}

// ── Start dialog ──
function openLiveStart(s) {
  closeLive();
  const total = liveCount(s);
  const scored = (typeof allSubmissions !== 'undefined' ? allSubmissions : []).filter(r => r.session_id === s.id).length;
  const count = el('input', { type: 'number', min: 1, max: total, value: total, class: 'live-num' });
  const seconds = el('select', {}, ...[10, 20, 30].map(n => el('option', { value: n, text: n + ' seconds', selected: n === 20 })));
  const warnings = [];
  if (scored) warnings.push('This quiz has ' + scored + ' scored result' + (scored === 1 ? '' : 's') + '.');
  if (s.active) warnings.push('This quiz is open for scored answers.');
  if (warnings.length) warnings.push('The correct answers will be shown on the projector.');
  const err = el('div', { class: 'live-start-error' });
  const start = el('button', { class: 'btn btn-primary', text: warnings.length ? 'Start anyway' : 'Start' });
  start.addEventListener('click', async () => {
    const n = Math.max(1, Math.min(total, parseInt(count.value, 10) || total));
    start.disabled = true;
    const { data, error } = await db.rpc('pta_live_create', { p_session_id: s.id, p_seconds: Number(seconds.value), p_count: n });
    if (error) {
      start.disabled = false;
      err.textContent = error.code === 'PGRST202' ? 'Run sql/2026-12-10-live-game.sql in Supabase first.' : 'Could not start: ' + error.message;
      return;
    }
    runLiveHost(data.game_id);
  });

  document.body.append(el('div', { class: 'top3-overlay live-overlay', id: 'liveOverlay' },
    el('div', { class: 'top3-bar' }, el('button', { class: 'btn btn-outline btn-sm', text: 'Close ✕', onclick: closeLive })),
    el('div', { class: 'live-start' },
      el('div', { class: 'top3-kicker', text: 'Live quiz · مسابقة مباشرة' }),
      el('h2', { class: 'live-start-title', dir: 'auto', text: s.name }),
      el('label', { class: 'live-field' }, el('span', { text: 'Questions (1–' + total + ')' }), count),
      el('label', { class: 'live-field' }, el('span', { text: 'Time per question' }), seconds),
      warnings.length ? el('div', { class: 'live-warn' }, ...warnings.map(w => el('div', { text: '⚠ ' + w }))) : null,
      start, err)));
  document.addEventListener('keydown', liveKeys);
}

// ── Host loop ──
function runLiveHost(gameId) {
  if (LIVE && LIVE.timer) clearTimeout(LIVE.timer);
  LIVE = { gameId, timer: null, key: '', autoSentFor: -1, state: null, busy: false };
  hostPoll();
}

async function hostPoll() {
  if (!LIVE) return;
  const game = LIVE;
  const { data, error } = await db.rpc('pta_live_host_state', { p_game_id: game.gameId });
  if (LIVE !== game) return;
  if (!error && data && data.error === 'no_game') {   // quiz or game deleted: stop asking
    game.timer = null;
    return drawHostGone();
  }
  if (!error && data && !data.error && !isOlderHostState(data, game.state)) {
    game.state = data;
    drawHost(data);
    if (shouldAutoReveal(data) && game.autoSentFor !== data.q_index) {
      game.autoSentFor = data.q_index;          // once per question, even if the call is slow
      hostAdvance(data);
    }
  }
  if (!data || data.state !== 'ended') game.timer = setTimeout(hostPoll, error ? 3000 : 1000);
}

async function hostAdvance(from) {
  if (!LIVE || LIVE.busy || !from) return;
  LIVE.busy = true;
  const game = LIVE;
  const { data, error } = await db.rpc('pta_live_advance', { p_game_id: game.gameId, p_from_index: from.q_index, p_from_state: from.state });
  game.busy = false;
  if (LIVE !== game) return;
  if (error) { game.autoSentFor = -1; return; }   // let the next poll try the auto-reveal again
  if (data && !data.error && !isOlderHostState(data, game.state)) { game.state = data; drawHost(data); }
}

function drawHostGone() {
  const stage = document.querySelector('#liveOverlay .live-stage') || document.getElementById('liveOverlay');
  if (stage) stage.replaceChildren(el('div', { class: 'podium-empty', text: 'This game no longer exists (its quiz was deleted). Close and start a new one.' }));
}

async function kickPlayer(id) {
  if (!LIVE) return;
  const game = LIVE;
  const { data, error } = await db.rpc('pta_live_kick', { p_game_id: game.gameId, p_player_id: id });
  if (LIVE === game && !error && data && !data.error) { game.state = data; updateHost(data); }
}

async function endLive() {
  if (!LIVE) return closeLive();
  await db.rpc('pta_live_end', { p_game_id: LIVE.gameId });
  closeLive();
}

function closeLive() {
  if (LIVE && LIVE.timer) clearTimeout(LIVE.timer);
  LIVE = null;
  document.removeEventListener('keydown', liveKeys);
  if (document.fullscreenElement) document.exitFullscreen();
  const o = document.getElementById('liveOverlay');
  if (o) o.remove();
}

// Space / → = the main button; Esc closes only before a game starts
function liveKeys(e) {
  if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'Escape' && !LIVE && !document.fullscreenElement) closeLive();
  if ((e.key === ' ' || e.key === 'ArrowRight') && LIVE) {
    e.preventDefault();
    const b = document.getElementById('livePrimary');
    if (b && !b.disabled) b.click();
  }
}

// ── Drawing ──
function drawHost(hs) {
  let box = document.getElementById('liveOverlay');
  if (!box) return;
  const key = hs.state + ':' + hs.phase + ':' + hs.q_index;
  if (LIVE.key === key && box.querySelector('.live-stage')) return updateHost(hs);
  LIVE.key = key;

  const fsBtn = el('button', { class: 'btn btn-outline btn-sm', text: 'Full screen' });
  fsBtn.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen(); else if (box.requestFullscreen) box.requestFullscreen();
  });
  const bar = el('div', { class: 'top3-bar' }, fsBtn,
    hs.state === 'ended'
      ? el('button', { class: 'btn btn-outline btn-sm', text: 'Close ✕', onclick: closeLive })
      : el('button', { class: 'btn btn-outline btn-sm', text: 'End game', onclick: endLive }));

  let stage;
  if (hs.state === 'lobby') stage = lobbyView(hs);
  else if (hs.state === 'question') stage = questionView(hs, false);
  else if (hs.state === 'reveal') stage = questionView(hs, true);
  else stage = finalView(hs);
  box.replaceChildren(bar, stage);
  updateHost(hs);
}

function primary(text, onclick) {
  return el('button', { class: 'btn btn-primary live-primary', id: 'livePrimary', text, onclick });
}

function lobbyView(hs) {
  const url = joinUrl(hs.code);
  return el('div', { class: 'live-stage live-lobby' },
    el('div', { class: 'top3-kicker', text: 'Join on your phone · انضم من هاتفك' }),
    el('div', { class: 'live-lobby-row' },
      el('img', { class: 'live-qr', alt: 'QR code', src: 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&data=' + encodeURIComponent(url) }),
      el('div', {},
        el('div', { class: 'live-code', text: hs.code }),
        el('div', { class: 'live-url', text: url.replace('https://', '') }),
        el('div', { class: 'live-count', id: 'liveCount' }))),
    el('div', { class: 'live-names', id: 'liveNames' }),
    el('div', { class: 'live-hint', text: 'Click a name to remove it' }),
    primary('Start ▶', () => hostAdvance(LIVE.state)));
}

function questionView(hs, reveal) {
  const q = hs.question || {};
  const opts = q.options || [];
  const max = Math.max(1, ...opts.map(o => (hs.counts && hs.counts[o.key]) || 0));
  return el('div', { class: 'live-stage' + (reveal ? ' live-reveal' : '') },
    el('div', { class: 'live-q-head' },
      el('span', { text: 'Question ' + (hs.q_index + 1) + ' / ' + hs.total }),
      el('span', { class: 'live-timer', id: 'liveTimer' })),
    el('div', { class: 'live-q', dir: 'ltr', text: q.en || '' }),
    q.ar ? el('div', { class: 'live-q live-q-ar', dir: 'rtl', text: q.ar }) : null,
    el('div', { class: 'live-host-grid' }, ...opts.map(o => {
      const st = OPTION_STYLE[o.key] || {};
      const right = reveal && o.key === q.correct;
      const n = (hs.counts && hs.counts[o.key]) || 0;
      return el('div', { class: 'live-host-opt' + (reveal ? (right ? ' is-right' : ' is-dim') : ''), style: 'background:' + st.color },
        el('span', { class: 'live-shape', text: (right ? '✓ ' : '') + (st.shape || '') }),
        el('div', {}, el('div', { dir: 'ltr', text: o.en || '' }), o.ar ? el('div', { dir: 'rtl', class: 'live-opt-ar', text: o.ar }) : null),
        reveal ? el('div', { class: 'live-bar' }, el('div', { class: 'live-bar-fill', style: 'width:' + Math.round(n * 100 / max) + '%' }), el('b', { text: String(n) })) : null);
    })),
    reveal ? leaderboard(hs.top, 'Top 5') : el('div', { class: 'live-answered', id: 'liveAnswered' }),
    reveal
      ? primary(hs.q_index + 1 < hs.total ? 'Next ▶' : 'Final results 🏆', () => hostAdvance(LIVE.state))
      : primary('Skip timer ⏭', () => hostAdvance(LIVE.state)));
}

function leaderboard(top, title) {
  return el('div', { class: 'live-board' },
    el('div', { class: 'live-board-title', text: title }),
    ...(top || []).map((p, i) => el('div', { class: 'live-board-row' },
      el('span', { text: (i + 1) + '.' }), el('bdi', { text: p.name }), el('b', { text: String(p.total) }))));
}

function finalView(hs) {
  const top = hs.top || [];
  const medals = ['🥇', '🥈', '🥉'];
  const place = (p, i) => el('div', { class: 'podium-place podium-' + (i + 1) },
    el('div', { class: 'podium-medal', text: medals[i] }),
    el('div', { class: 'podium-name', dir: 'auto', text: p.name }),
    el('div', { class: 'podium-score', text: String(p.total) }),
    el('div', { class: 'podium-block', text: String(i + 1) }));
  return el('div', { class: 'live-stage top3-card' },
    el('div', { class: 'top3-kicker', text: 'Live quiz · مسابقة مباشرة' }),
    el('h2', { class: 'top3-title', dir: 'auto', text: hs.session_name || '' }),
    top.length ? el('div', { class: 'podium' }, ...[1, 0, 2].filter(i => top[i]).map(i => place(top[i], i)))
      : el('div', { class: 'podium-empty', text: 'No players · لا يوجد مشاركون' }),
    el('div', { class: 'top3-foot', text: 'Congratulations · تهانينا' }));
}

// Parts that change every second without redrawing the whole screen
function updateHost(hs) {
  const set = (id, text) => { const n = document.getElementById(id); if (n) n.textContent = text; };
  set('liveCount', hs.player_count + (hs.player_count === 1 ? ' player' : ' players'));
  const names = document.getElementById('liveNames');
  const ids = (hs.players || []).map(p => p.id).join(',');
  if (names && names.dataset.ids !== ids) {
    names.dataset.ids = ids;
    names.replaceChildren(...(hs.players || []).map(p => el('button', { class: 'live-name', title: 'Remove', dir: 'auto',
      onclick: () => kickPlayer(p.id) }, el('bdi', { text: p.name }), el('span', { class: 'live-x', text: ' ✕' }))));
  }
  const p = document.getElementById('livePrimary');
  if (p && hs.state === 'lobby') p.disabled = !hs.player_count;
  if (hs.state === 'question') {
    set('liveTimer', hs.phase === 'ready' ? 'Get ready · استعد ' + Math.ceil(hs.ready_left || 0) : Math.ceil(hs.seconds_left || 0) + 's');
    set('liveAnswered', hs.answered + ' / ' + hs.player_count + ' answered');
  }
}
