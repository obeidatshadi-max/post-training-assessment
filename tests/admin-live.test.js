// Host loop in js/admin-live.js: auto-reveal retries after a failed call. Run: node --test "tests/*.test.*"
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load(rpc) {
  const timers = [];
  const ctx = {
    Math, Number, parseInt, encodeURIComponent, console,
    document: { getElementById: () => null, addEventListener() {}, removeEventListener() {}, fullscreenElement: null },
    setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout() {},
    db: { rpc }, allSubmissions: [], el: () => ({}), liveCount: () => 12
  };
  vm.createContext(ctx);
  for (const f of ['live-common.js', 'admin-live.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx);
  return { ctx, timers };
}

const timeUp = { state: 'question', phase: 'question', q_index: 0, seconds_left: 0, player_count: 2, answered: 1 };

test('auto-reveal is sent once per question, and again after it failed', async () => {
  const calls = [];
  let fail = true;
  const { ctx } = load(async (name, args) => {
    calls.push(name);
    if (name === 'pta_live_host_state') return { data: timeUp, error: null };
    if (name === 'pta_live_advance') return fail ? { data: null, error: { message: 'offline' } } : { data: { ...timeUp, state: 'reveal' }, error: null };
  });
  ctx.runLiveHost('g1');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(calls.filter(c => c === 'pta_live_advance').length, 1);
  await ctx.hostPoll(); await new Promise(r => setTimeout(r, 10));
  assert.equal(calls.filter(c => c === 'pta_live_advance').length, 2, 'retried after failure');
  fail = false;
  await ctx.hostPoll(); await new Promise(r => setTimeout(r, 10));
  await ctx.hostPoll(); await new Promise(r => setTimeout(r, 10));
  assert.equal(calls.filter(c => c === 'pta_live_advance').length, 3, 'no repeat after success');
});
