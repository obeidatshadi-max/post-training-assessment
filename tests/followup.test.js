// 30-day follow-up helpers (js/contact.js, js/followup.js). Run: node --test "tests/*.test.*"
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.recallScore = require('../js/journal.js').recallScore;
const { contactKey } = require('../js/contact.js');
const { followupRecall, changeLabel, compareRows } = require('../js/followup.js');

const snap = [{ id: 'q1', topic: 'A' }, { id: 'q2', topic: 'B' }];
const row = (pct, journalTags, fu) => ({ score_pct: pct, questions_snapshot: snap,
  journal: { skills: ['x', 'y'] }, journal_tags: journalTags, followup: fu || null });

test('contactKey: same form as day 1 for mobile and email', () => {
  assert.equal(contactKey('+964 770 123 4567'), '07701234567');
  assert.equal(contactKey('٠٧٧٠١٢٣٤٥٦٧'), '07701234567');
  assert.equal(contactKey(' Omar@X.com '), 'omar@x.com');
});

test('followupRecall and changeLabel', () => {
  const r = row(60, { 0: 'A', 1: 'B' }, { score_pct: 75, skills: ['a'], skill_tags: { 0: 'A' }, activities: {} });
  assert.equal(followupRecall(r), 1);
  assert.equal(changeLabel(r), '+15');
  assert.equal(changeLabel(row(60, {}, { score_pct: 50, skills: [], skill_tags: {} })), '−10');
  assert.equal(changeLabel(row(60, {}, { score_pct: 60, skills: [], skill_tags: {} })), '0');
  assert.equal(changeLabel(row(60, {})), '—');
  assert.equal(followupRecall(row(60, {})), null);
});

test('compareRows: same people only, activity counts', () => {
  const rows = [
    row(60, { 0: 'A', 1: 'B' }, { score_pct: 80, skills: ['a'], skill_tags: { 0: 'A' }, activities: { week: 'done', month: 'partly' } }),
    row(40, { 0: 'A', 1: 'none' }, { score_pct: 50, skills: ['a', 'b'], skill_tags: {}, activities: { week: 'not', month: 'done', quarter: 'not' } }),
    row(90, { 0: 'A' }) ];
  const c = compareRows(rows);
  assert.equal(c.people, 3); assert.equal(c.back, 2);
  assert.equal(c.day1Avg, 50); assert.equal(c.day30Avg, 65);
  assert.equal(c.recall1Avg, 2); assert.equal(c.recall30Avg, 1);   // only people matched on both days (row 1)
  assert.deepEqual(c.activities.week, { done: 1, partly: 0, not: 1 });
  assert.deepEqual(c.activities.month, { done: 1, partly: 1, not: 0 });
  assert.deepEqual(c.activities.quarter, { done: 0, partly: 0, not: 1 });
});

test('draftOwner: same person → same key; another person on the same phone → different', () => {
  const { draftOwner } = require('../js/contact.js');
  assert.equal(draftOwner('07701234567', 'Sara'), draftOwner('07701234567', ' sara '));
  assert.notEqual(draftOwner('07701234567', 'Sara'), draftOwner('07709999999', 'Sara'));
  assert.notEqual(draftOwner('07701234567', 'Sara'), draftOwner('07701234567', 'Mona'));
  assert.ok(!draftOwner('07701234567', 'Sara').includes('0770'));
});
