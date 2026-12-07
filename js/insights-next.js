// "What to do next" at the top of Insights: a few plain sentences built from the quiz results.
// input = {topics: [{name, pctRight}] weakest first, hardest: {text, wrongOption, wrongPct} | null,
//          followUp, unmatched, applyAvg (1-5 or null), people}

function nextSteps(i) {
  const out = [];
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const weak = (i.topics || [])[0];
  if (weak && weak.pctRight < 70) out.push('Go over "' + weak.name + '" again: only ' + weak.pctRight + '% of answers were right.');
  else if (weak) out.push('All topics are 70%+ right. The weakest is "' + weak.name + '" (' + weak.pctRight + '%).');
  const h = i.hardest;
  if (h && h.wrongOption && h.wrongPct >= 25) {
    out.push('Explain the question "' + h.text + '": ' + h.wrongPct + '% chose "' + h.wrongOption + '".');
  }
  if (i.followUp > 0) out.push('Follow up with ' + plural(i.followUp, 'person who was', 'people who were') + ' sure of 2 or more wrong answers (list below).');
  else out.push('Nobody was sure of 2 or more wrong answers.');
  if (i.unmatched > 0) out.push('Match ' + plural(i.unmatched, 'journal', 'journals') + ' to topics to see what people remember (button in "Skills remembered").');
  if (typeof i.applyAvg === 'number' && i.applyAvg < 3.5) out.push('People feel only ' + i.applyAvg.toFixed(1) + ' / 5 ready to use this at work: plan practice or a follow-up.');
  const f = i.followup;
  if (f && f.open && i.people > 0 && f.back / i.people < 0.5)
    out.push('Only ' + f.back + ' of ' + i.people + ' people did the 30-day follow-up: send the follow-up link again.');
  if (f && f.back > 0 && f.notYetPct >= 50)
    out.push(f.notYetPct + '% of planned activities are "Not yet" after 30 days: talk with the managers about support at work.');
  return out;
}

if (typeof module !== 'undefined') module.exports = { nextSteps };
