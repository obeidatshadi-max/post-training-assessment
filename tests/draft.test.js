// Unfinished-answers draft (js/draft.js). Run: node --test "tests/*.test.*"
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { draftKey, buildDraft, readDraft } = require('../js/draft.js');

const state = { fields: { nameInput: 'Sara', jGoal: 'grow', evil: 'x' }, answers: { q1: 'a', q9: 'b' },
  confidence: { q1: 'sure' }, ratings: { relevance: 4, apply: 9 } };

test('round trip keeps fields and answers of this quiz only', () => {
  const d = readDraft(buildDraft(state, 1000), 2000, ['q1', 'q2']);
  assert.deepEqual(d.fields, { jGoal: 'grow' });   // name/contact never kept (shared phones)
  assert.deepEqual(d.answers, { q1: 'a' });
  assert.deepEqual(d.confidence, { q1: 'sure' });
  assert.deepEqual(d.ratings, { relevance: 4 });
});

test('older than 6 hours, broken or missing → null', () => {
  assert.equal(readDraft(buildDraft(state, 0), 6 * 3600 * 1000 + 1, ['q1']), null);
  assert.equal(readDraft('{not json', 0, []), null);
  assert.equal(readDraft(null, 0, []), null);
});

test('one draft per quiz link', () => {
  assert.equal(draftKey(null), 'pta_draft_default');
  assert.equal(draftKey('bpc-1'), 'pta_draft_bpc-1');
});
