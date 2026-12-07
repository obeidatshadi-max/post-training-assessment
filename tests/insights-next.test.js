// "What to do next" sentences at the top of Insights (js/insights-next.js). Run: node --test "tests/*.test.*"
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nextSteps } = require('../js/insights-next.js');

const base = {
  topics: [{ name: 'Objections', pctRight: 45 }, { name: 'Closing', pctRight: 80 }],
  hardest: { text: 'What is the first step when a doctor objects?', wrongOption: 'Give a discount', wrongPct: 40 },
  followUp: 3, unmatched: 5, applyAvg: 3.1, people: 12
};

test('weak topic, common wrong answer, follow-up, journals, low confidence', () => {
  const s = nextSteps(base);
  assert.equal(s.length, 5);
  assert.match(s[0], /Objections/); assert.match(s[0], /45%/);
  assert.match(s[1], /Give a discount/); assert.match(s[1], /40%/);
  assert.match(s[2], /3 people/);
  assert.match(s[3], /5 journals/);
  assert.match(s[4], /3\.1/);
});

test('all good → reassuring lines only', () => {
  const s = nextSteps({ ...base, topics: [{ name: 'Closing', pctRight: 85 }], hardest: { ...base.hardest, wrongPct: 10 },
    followUp: 0, unmatched: 0, applyAvg: 4.5 });
  assert.equal(s.length, 2);
  assert.match(s[0], /All topics/);
  assert.match(s[1], /Nobody/);
});

test('one person → singular; no ratings → no confidence line', () => {
  const s = nextSteps({ ...base, followUp: 1, unmatched: 1, applyAvg: null });
  assert.ok(s.some(x => /1 person who was sure/.test(x)));
  assert.ok(s.some(x => /1 journal /.test(x)));
  assert.ok(!s.some(x => /ready to use/.test(x)));
});

test('30-day follow-up lines: few came back, plans mostly not done', () => {
  const base = { topics: [], hardest: null, followUp: 0, unmatched: 0, applyAvg: null, people: 10 };
  assert.ok(nextSteps({ ...base, followup: { open: true, back: 2, notYetPct: 0 } }).some(x => /Only 2 of 10 people .*30-day/.test(x)));
  assert.ok(nextSteps({ ...base, followup: { open: true, back: 8, notYetPct: 60 } }).some(x => /60% of planned activities are "Not yet"/.test(x)));
  assert.ok(!nextSteps({ ...base, followup: { open: false, back: 0, notYetPct: 0 } }).some(x => /30-day/.test(x)));
});
