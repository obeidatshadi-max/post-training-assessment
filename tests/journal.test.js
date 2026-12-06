// Recall scoring for the learning journal (js/journal.js). Run: node --test "tests/*.test.*"
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { journalSkills, rowTopics, recallScore, skillRecallCounts, untaggedCount } = require('../js/journal.js');

const row = (skills, tags, topics = ['A', 'B', 'C']) => ({
  journal: skills ? { goal: 'g', skills, quarter: 'q', month: 'm', week: 'w' } : {},
  journal_tags: tags || {},
  questions_snapshot: topics.map((t, i) => ({ id: 'q' + i, topic: t }))
});

test('no journal → skills [] and recall null', () => {
  const r = { journal: {}, journal_tags: {} };
  assert.deepEqual(journalSkills(r), []);
  assert.equal(recallScore(r), null);
  assert.deepEqual(journalSkills({}), []);
  assert.equal(recallScore({}), null);
});

test('all tagged → distinct topics', () => {
  assert.equal(recallScore(row(['x', 'y', 'z'], { 0: 'A', 1: 'A', 2: 'B' })), 2);
});

test('none counts 0', () => {
  assert.equal(recallScore(row(['x'], { 0: 'none' })), 0);
});

test('partly tagged → null', () => {
  assert.equal(recallScore(row(['x', 'y'], { 0: 'A' })), null);
});

test('counts tags not in topic list', () => {
  assert.equal(recallScore(row(['x'], { 0: 'Old topic' }, ['A'])), 1);
});

test('rowTopics: distinct, in order', () => {
  assert.deepEqual(rowTopics(row([], {}, ['B', 'A', 'B'])), ['B', 'A']);
  assert.deepEqual(rowTopics({}), []);
});

test('skillRecallCounts orders by count', () => {
  const rows = [row(['x', 'y'], { 0: 'A', 1: 'B' }), row(['x'], { 0: 'B' }), row(['x'], { 0: 'none' }), row(['x'], {})];
  assert.deepEqual(skillRecallCounts(rows), [['B', 2], ['A', 1]]);
});

test('untaggedCount', () => {
  const rows = [row(['x'], { 0: 'A' }), row(['x', 'y'], { 0: 'A' }), row(null), row(['x'], {})];
  assert.equal(untaggedCount(rows), 2);
});

// ── Final-review fixes ──
const { queueTagSave, recallLabel, taggedJournalCount } = require('../js/journal.js');

test('quick tag saves on one row keep both tags', async () => {
  const r = row(['x', 'y'], {});
  const writes = [];
  const update = (id, tags) => new Promise(res => setTimeout(() => { writes.push(tags); res(); }, 5));
  queueTagSave(r, 0, 'A', update);
  await queueTagSave(r, 1, 'B', update);
  assert.deepEqual(writes.at(-1), { 0: 'A', 1: 'B' });
  assert.deepEqual(r.journal_tags, { 0: 'A', 1: 'B' });
});

test('tag save stays on its own row; failed save leaves tags unchanged', async () => {
  const a = row(['x'], {}), b = row(['y'], { 0: 'C' });
  await queueTagSave(a, 0, 'A', async () => {});
  assert.deepEqual(b.journal_tags, { 0: 'C' });
  await assert.rejects(queueTagSave(a, 0, 'B', async () => { throw new Error('denied'); }));
  assert.deepEqual(a.journal_tags, { 0: 'A' });
  await queueTagSave(a, 0, '', async () => {});   // a later save still runs after a failure
  assert.deepEqual(a.journal_tags, {});
});

test('recallLabel counts topics, not skills', () => {
  assert.equal(recallLabel(row(['x', 'y', 'z'], { 0: 'A', 1: 'A', 2: 'A' })), '1 topic');
  assert.equal(recallLabel(row(['x', 'y'], { 0: 'A', 1: 'B' })), '2 topics');
  assert.equal(recallLabel(row(['x'], { 0: 'none' })), '0 topics');
  assert.equal(recallLabel(row(['x'], {})), '—');
});

test('taggedJournalCount = people with every skill matched', () => {
  assert.equal(taggedJournalCount([row(['x'], { 0: 'A' }), row(['x'], { 0: 'none' }), row(['x', 'y'], { 0: 'A' }), row(null)]), 2);
});
