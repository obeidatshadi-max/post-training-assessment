// Editing a question from inside a quiz (js/admin-bank.js). Run: node --test "tests/*.test.*"
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Fake supabase query builder that records calls.
function fakeDb(calls, newId = 'q-copy') {
  return {
    from(table) {
      const op = { table };
      const b = {
        update(rec) { op.kind = 'update'; op.rec = rec; return b; },
        insert(rec) { op.kind = 'insert'; op.rec = rec; return b; },
        eq(col, val) { op.eq = [col, val]; return b; },
        select() { return b; },
        async single() {
          calls.push(op);
          const data = op.kind === 'insert' ? { id: newId, ...op.rec } : { id: op.eq[1], ...op.rec };
          return { data, error: null };
        }
      };
      return b;
    }
  };
}

function load(db) {
  const ctx = { console, Math, Date, db, document: { getElementById: () => null } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'admin-bank.js'), 'utf8'), ctx);
  return ctx;
}

const rec = { topic: 'T', en: 'New?', ar: '', options: [{ key: 'a', en: '1' }, { key: 'b', en: '2' }, { key: 'c', en: '3' }, { key: 'd', en: '4' }], correct: 'b' };

test('scope all: updates the bank question in place, quiz order unchanged', async () => {
  const calls = [];
  const ctx = load(fakeDb(calls));
  const q = { id: 'q1', en: 'Old?' };
  const res = await ctx.saveQuestionInQuiz(q, rec, 'all', ['q0', 'q1', 'q2'], 1, null);
  assert.deepEqual([...res.selected], ['q0', 'q1', 'q2']);
  assert.equal(q.en, 'New?');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].kind, 'update');
  assert.deepEqual(calls[0].eq, ['id', 'q1']);
});

test('scope this: saves a copy at the same place and saves the saved quiz at once', async () => {
  const calls = [];
  const ctx = load(fakeDb(calls));
  const q = { id: 'q1', en: 'Old?' };
  const session = { id: 's1', question_ids: ['q0', 'q1', 'q2'] };
  // unsaved picker order differs from the saved quiz
  const res = await ctx.saveQuestionInQuiz(q, rec, 'this', ['q2', 'q1', 'q0', 'q9'], 1, session);
  assert.deepEqual([...res.selected], ['q2', 'q-copy', 'q0', 'q9']);
  assert.equal(q.en, 'Old?', 'original question untouched');
  assert.equal(calls[0].kind, 'insert');
  assert.equal(calls[1].table, 'pta_sessions');
  assert.deepEqual([...calls[1].rec.question_ids], ['q0', 'q-copy', 'q2'], 'only the saved list is swapped');
  assert.deepEqual([...session.question_ids], ['q0', 'q-copy', 'q2']);
});

test('scope this on a new (unsaved) quiz: no session write', async () => {
  const calls = [];
  const ctx = load(fakeDb(calls));
  const res = await ctx.saveQuestionInQuiz({ id: 'q1' }, rec, 'this', ['q1'], 0, null);
  assert.deepEqual([...res.selected], ['q-copy']);
  assert.equal(calls.length, 1);
});

test('form check: needs English question, 4 answers and a correct one', () => {
  const ctx = load(fakeDb([]));
  assert.ok(ctx.checkQuestionRecord({ ...rec, en: '' }).error);
  assert.ok(ctx.checkQuestionRecord({ ...rec, options: [...rec.options.slice(0, 3), { key: 'd', en: '' }] }).error);
  assert.ok(ctx.checkQuestionRecord({ ...rec, correct: null }).error);
  assert.equal(ctx.checkQuestionRecord(rec).record.en, 'New?');
});
