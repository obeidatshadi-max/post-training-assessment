// Live game helpers (js/live-common.js). Run: node --test "tests/*.test.*"
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pollDelay, shouldAutoReveal, joinUrl, OPTION_STYLE } = require('../js/live-common.js');

test('pollDelay', () => {
  assert.equal(pollDelay(false, 0), 1000);
  assert.equal(pollDelay(true, 0), 2000);
  assert.equal(pollDelay(false, 2), 3000);
});

test('shouldAutoReveal', () => {
  const q = { state: 'question', phase: 'question', seconds_left: 5, player_count: 3, answered: 1 };
  assert.equal(shouldAutoReveal({ ...q, seconds_left: 0 }), true);
  assert.equal(shouldAutoReveal({ ...q, answered: 3 }), true);
  assert.equal(shouldAutoReveal({ ...q, player_count: 0, answered: 0 }), false);
  assert.equal(shouldAutoReveal({ ...q, phase: 'ready', seconds_left: 20, answered: 3 }), false);
  assert.equal(shouldAutoReveal({ ...q, state: 'reveal', phase: 'reveal', seconds_left: null }), false);
  assert.equal(shouldAutoReveal(q), false);
});

test('joinUrl + option styles', () => {
  assert.equal(joinUrl('123456'), 'https://post-training-assessment.netlify.app/live.html?c=123456');
  assert.deepEqual(Object.keys(OPTION_STYLE), ['a', 'b', 'c', 'd']);
});

test('phonePollDelay: polls right when "get ready" ends so the buttons show at once', () => {
  const { phonePollDelay } = require('../js/live-common.js');
  assert.equal(phonePollDelay({ state: 'ready', ready_left: 0.4 }, false, 0), 450);
  assert.equal(phonePollDelay({ state: 'ready', ready_left: 3 }, false, 0), 1000);
  assert.equal(phonePollDelay({ state: 'question' }, false, 0), 1000);
  assert.equal(phonePollDelay({ state: 'ready', ready_left: 0.4 }, false, 2), 3000);
  assert.equal(phonePollDelay(null, true, 0), 2000);
});

test('isOlderHostState: a slow poll never draws over a newer screen', () => {
  const { isOlderHostState } = require('../js/live-common.js');
  const s = (q_index, phase, state) => ({ q_index, phase, state: state || (phase === 'ready' ? 'question' : phase) });
  assert.equal(isOlderHostState(s(0, 'question'), s(0, 'reveal')), true);
  assert.equal(isOlderHostState(s(0, 'reveal'), s(1, 'ready')), true);
  assert.equal(isOlderHostState(s(1, 'question'), s(1, 'ready')), false);
  assert.equal(isOlderHostState(s(2, 'reveal'), s(2, 'ended')), true);
  assert.equal(isOlderHostState(s(0, 'lobby'), null), false);
  assert.equal(isOlderHostState(s(0, 'question'), s(0, 'question')), false);
});

test('cleanPlayerName: invisible characters and extra spaces removed', () => {
  const { cleanPlayerName } = require('../js/live-common.js');
  assert.equal(cleanPlayerName('​‌⁠﻿'), '');
  assert.equal(cleanPlayerName('  Sara ​  Ali '), 'Sara Ali');
  assert.equal(cleanPlayerName('علي‏'), 'علي');
});
