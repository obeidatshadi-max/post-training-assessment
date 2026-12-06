// Group summary (js/admin-groups.js) averages recall per group. Run: node --test "tests/*.test.*"
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');

const ctx = { Map, Set, Date, Math, String, Object, Intl, Array, sessionName: () => 'S' };
vm.createContext(ctx);
for (const f of ['journal.js', 'admin-groups.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx);
vm.runInContext('this.buildGroups = buildGroups;', ctx);

const row = (company, skills, tags) => ({ company, created_at: '2026-12-06T08:00:00Z', score_pct: 80, session_id: 1,
  journal: skills ? { skills } : {}, journal_tags: tags || {} });

test('group averages tagged recall only', () => {
  const g = ctx.buildGroups([row('X', ['a', 'b'], { 0: 'A', 1: 'B' }), row('X', ['a'], { 0: 'none' }), row('X', ['a'], {})], 'company')[0];
  assert.equal(g.recallAvg, 1);
  assert.equal(g.recallN, 2);
});

test('only untagged or no journal → recallAvg null', () => {
  const g = ctx.buildGroups([row('Y', ['a'], {}), row('Y', null)], 'company')[0];
  assert.equal(g.recallAvg, null);
  assert.equal(g.recallN, 0);
});
