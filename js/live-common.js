// Live warm-up game: helpers shared by the phone page (live.js) and the projector (admin-live.js).

const LIVE_SITE = 'https://post-training-assessment.netlify.app/';

// How long to wait before the next poll: 1 s normally, 2 s in a hidden tab, 3 s after errors
function pollDelay(hidden, errors) {
  if (errors > 0) return 3000;
  return hidden ? 2000 : 1000;
}

// Phone: during "get ready", poll the moment it ends (+50 ms) instead of up to a second later
function phonePollDelay(state, hidden, errors) {
  const base = pollDelay(hidden, errors);
  if (errors > 0 || !state || state.state !== 'ready' || typeof state.ready_left !== 'number') return base;
  return Math.min(base, Math.max(0, Math.round(state.ready_left * 1000)) + 50);
}

// Projector: true when `a` is an earlier screen than `b` (a slow poll answering after a newer one)
const PHASE_RANK = { lobby: 0, ready: 1, question: 2, reveal: 3 };
function isOlderHostState(a, b) {
  if (!a || !b) return false;
  if (b.state === 'ended') return a.state !== 'ended';
  if (a.state === 'ended') return false;
  if (a.q_index !== b.q_index) return a.q_index < b.q_index;
  return (PHASE_RANK[a.phase] ?? 0) < (PHASE_RANK[b.phase] ?? 0);
}

// Player name: no invisible characters (zero-width, direction marks, BOM), single spaces
function cleanPlayerName(raw) {
  return String(raw || '').replace(/[​-‏‪-‮⁠-⁤﻿]/g, '').replace(/\s+/g, ' ').trim();
}

// Projector reveals the answer by itself when time is up or everyone has answered
function shouldAutoReveal(hs) {
  if (!hs || hs.state !== 'question' || hs.phase !== 'question') return false;
  return hs.seconds_left <= 0 || (hs.player_count > 0 && hs.answered >= hs.player_count);
}

function joinUrl(code) {
  return LIVE_SITE + 'live.html?c=' + code;
}

// Colour + shape per answer, so colour-blind players can match phone to projector
const OPTION_STYLE = {
  a: { color: '#E11D48', shape: '▲' },
  b: { color: '#2563EB', shape: '◆' },
  c: { color: '#D97706', shape: '●' },
  d: { color: '#16A34A', shape: '■' }
};

if (typeof module !== 'undefined') {
  module.exports = { pollDelay, phonePollDelay, isOlderHostState, cleanPlayerName, shouldAutoReveal, joinUrl, OPTION_STYLE };
}
