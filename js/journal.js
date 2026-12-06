// Learning journal: recall scoring shared by Results, group summary, CSV and Insights.
// journal = {goal, skills[], quarter, month, week}; journal_tags = {"0": "<topic>" | "none", ...} set by the trainer.

// Skills the participant wrote (non-empty, at most 3)
function journalSkills(row) {
  const s = row && row.journal && Array.isArray(row.journal.skills) ? row.journal.skills : [];
  return s.filter(x => typeof x === 'string' && x.trim()).slice(0, 3);
}

// Workshop topics of the quiz this person took, distinct, in quiz order
function rowTopics(row) {
  const qs = row && Array.isArray(row.questions_snapshot) ? row.questions_snapshot : [];
  return [...new Set(qs.map(q => q.topic || 'General'))];
}

// Distinct workshop topics matched (0-3); null until every written skill is tagged
function recallScore(row) {
  const skills = journalSkills(row);
  if (!skills.length) return null;
  const tags = (row && row.journal_tags) || {};
  const picked = skills.map((_, i) => tags[i]);
  if (picked.some(t => !t)) return null;
  return new Set(picked.filter(t => t !== 'none')).size;
}

// [[topic, people who named it], ...], most named first
function skillRecallCounts(rows) {
  const m = new Map();
  rows.forEach(r => {
    const tags = (r && r.journal_tags) || {};
    const topics = new Set(journalSkills(r).map((_, i) => tags[i]).filter(t => t && t !== 'none'));
    topics.forEach(t => m.set(t, (m.get(t) || 0) + 1));
  });
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

// People who wrote skills that are not all tagged yet
function untaggedCount(rows) {
  return rows.filter(r => journalSkills(r).length && recallScore(r) === null).length;
}

if (typeof module !== 'undefined') {
  module.exports = { journalSkills, rowTopics, recallScore, skillRecallCounts, untaggedCount };
}
