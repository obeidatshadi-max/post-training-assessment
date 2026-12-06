// Keeps a participant's unfinished answers on this phone, so a reload or a closed tab loses nothing.
// Saved per quiz link; removed once the answers are sent. Kept at most 6 hours.
// Name, company, mobile and email are never kept: phones are often shared at workshops.

const DRAFT_FIELDS = ['roleInput', 'yearsInput', 'regionInput',
  'jGoal', 'jSkill1', 'jSkill2', 'jSkill3', 'jQuarter', 'jMonth', 'jWeek', 'openQ1', 'openQ2', 'openQ3'];
const DRAFT_MAX_AGE = 6 * 60 * 60 * 1000;

function draftKey(slug) { return 'pta_draft_' + (slug || 'default'); }

// state = {fields: {id: value}, answers, confidence, ratings}
function buildDraft(state, now) {
  return JSON.stringify({ v: 1, savedAt: now, fields: state.fields, answers: state.answers,
    confidence: state.confidence, ratings: state.ratings });
}

// Returns the saved state, or null if missing, broken or older than 6 hours.
// Answers for questions no longer in the quiz are dropped.
function readDraft(raw, now, questionIds) {
  let d;
  try { d = JSON.parse(raw || 'null'); } catch (e) { return null; }
  if (!d || d.v !== 1 || typeof d.savedAt !== 'number' || now - d.savedAt > DRAFT_MAX_AGE) return null;
  const keep = obj => {
    const out = {};
    Object.keys(obj || {}).forEach(k => { if (questionIds.includes(k)) out[k] = obj[k]; });
    return out;
  };
  const fields = {};
  Object.keys(d.fields || {}).forEach(k => { if (DRAFT_FIELDS.includes(k) && typeof d.fields[k] === 'string') fields[k] = d.fields[k]; });
  const ratings = {};
  ['relevance', 'apply'].forEach(k => { const n = d.ratings && d.ratings[k]; if (Number.isInteger(n) && n >= 1 && n <= 5) ratings[k] = n; });
  return { fields, answers: keep(d.answers), confidence: keep(d.confidence), ratings };
}

if (typeof module !== 'undefined') module.exports = { DRAFT_FIELDS, draftKey, buildDraft, readDraft };
