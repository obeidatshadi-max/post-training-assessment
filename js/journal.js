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

// People who wrote at least one skill
function journalSkillRows(rows) {
  return rows.filter(r => journalSkills(r).length);
}

// People whose skills are all matched (the base for recall percentages)
function taggedJournalCount(rows) {
  return rows.filter(r => recallScore(r) !== null).length;
}

// Recall shown to the trainer: distinct workshop topics named, e.g. "2 topics"; "—" until all matched
function recallLabel(row) {
  const s = recallScore(row);
  return s === null ? '—' : s + (s === 1 ? ' topic' : ' topics');
}

// Save one tag for one person. Saves for the same person run one after another, each starting from
// the tags the previous one saved, so quick changes don't overwrite each other. The row is passed in,
// so closing the panel or opening someone else meanwhile can't send the tags to the wrong person.
// update(id, tags) must reject when the save fails; then the row's tags stay as they were.
function queueTagSave(row, index, value, update) {
  const run = async () => {
    const tags = { ...(row.journal_tags || {}) };
    if (value) tags[index] = value; else delete tags[index];
    await update(row.id, tags);
    row.journal_tags = tags;
    return tags;
  };
  const p = (row._tagQueue || Promise.resolve()).then(run, run);
  row._tagQueue = p.catch(() => {});
  return p;
}

if (typeof module !== 'undefined') {
  module.exports = { journalSkills, rowTopics, recallScore, skillRecallCounts, untaggedCount,
    taggedJournalCount, recallLabel, queueTagSave, journalSkillRows };
}
