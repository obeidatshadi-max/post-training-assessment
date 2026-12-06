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
