// 30-day follow-up: day 1 vs day 30 for Results, Insights and the CSV.
// row.followup = the pta_followups row joined onto a submission, or null.

// Topics named from memory on day 30 (same rule as day 1); null until every skill is matched
function followupRecall(row) {
  const f = row && row.followup;
  if (!f) return null;
  return recallScore({ journal: { skills: f.skills || [] }, journal_tags: f.skill_tags || {}, questions_snapshot: row.questions_snapshot });
}

// Score change in points, e.g. "+15", "−10", "0"; "—" when they have not come back
function changeLabel(row) {
  if (!row || !row.followup) return '—';
  const d = row.followup.score_pct - row.score_pct;
  return d > 0 ? '+' + d : d < 0 ? '−' + Math.abs(d) : '0';
}

// Same people only: averages on day 1 and day 30, and how many activities were done
function compareRows(rows) {
  const back = rows.filter(r => r.followup);
  const avg = list => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length * 10) / 10 : null);
  const both = back.filter(r => recallScore(r) !== null && followupRecall(r) !== null);
  const activities = {};
  ['week', 'month', 'quarter'].forEach(k => {
    activities[k] = { done: 0, partly: 0, not: 0 };
    back.forEach(r => { const v = (r.followup.activities || {})[k]; if (v in activities[k]) activities[k][v]++; });
  });
  return {
    people: rows.length, back: back.length,
    day1Avg: avg(back.map(r => r.score_pct)), day30Avg: avg(back.map(r => r.followup.score_pct)),
    recall1Avg: avg(both.map(recallScore)), recall30Avg: avg(both.map(followupRecall)),
    recallN: both.length, activities
  };
}

if (typeof module !== 'undefined') module.exports = { followupRecall, changeLabel, compareRows };
