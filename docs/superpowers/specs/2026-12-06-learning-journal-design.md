# End-of-training learning journal — short design

Date: 2026-12-06 · Status: draft for approval · Part 1 of 3 (then live game, then 30-day follow-up)

## Intent

At the end of the training each participant journals: their business goal for the
year, the skills they learned in the workshop (written from memory), and the learning
activities they will do next quarter, next month and next week. It is reflection for
the participant and a **retention measure** for the trainer: how many real workshop
skills each person can recall unaided. The same journal is repeated after 30 days
(part 3) to compare.

## Goals / non-goals / anti-goals

- Goal: journal saved with the person's submission, so it groups by company and
  workshop day like everything else; trainer can score recall per person in admin.
- Non-goal now: the 30-day follow-up (part 3), reminders, printing.
- Anti-goal: anything that **cues** recall (a topic list, quiz questions) shown before
  they write their skills — that would measure recognition, not retention.

## Approaches (storage)

- **A. Columns on `submissions` (chosen, my call):** `journal jsonb` (participant's
  text) + `journal_tags jsonb` (trainer's matches). Reuses the submission row, its
  company/day grouping, CSV and side panel. Admin can already update submissions.
- B. Separate `pta_journals` table linked to the submission: cleaner split, but every
  report needs a join and a second insert in the submit flow. Not worth it.

## Design

**Placement (my call, needs your OK):** the journal is the **first screen after
registration, before the quiz**. Reason: the quiz questions name the workshop topics,
so writing skills after the quiz would be cued recall. Day-30 uses the same order.

**Participant screen** (EN/AR, phone-first):
1. *My business goal for this year* — required, up to 500 characters.
2. *Skills I learned in this workshop* — three boxes, at least one required; hint:
   "Write from memory — no need to be perfect."
3. *My learning activities* — three required boxes: next quarter / next month / next
   week; hint: "Which skill will this build, and what exactly will you do?"
Then the quiz continues as today.

**Saved:** `journal = {goal, skills:[…up to 3], quarter, month, week}`; cleaned on the
server (trimmed, length-capped, max 3 skills). New RPC `pta_submit_v3` (= v2 + company
+ journal); the page falls back v3 → v2 → v1 so nothing breaks before the SQL runs.

**Admin — scoring recall:** in the Results side panel, under each written skill, a
dropdown: the session's quiz topics + "Not a workshop skill". Saved to
`journal_tags = {"0": "Objection Handling", "1": "none", …}`.
**Recall score** = number of distinct workshop topics matched (0–3); blank until tagged.

**Admin — reports:**
- Results table: new "Recall" column (e.g. `2/3`, or `—` until tagged).
- Group summary (company / day): new "Avg recall" column (tagged people only).
- Insights: card "Skills recalled" — each topic with how many people named it, and
  "untagged journals: N" reminder.
- CSV: goal, skill 1–3, tag 1–3, recall, quarter, month, week.

**Kept:** existing ratings, open questions and "Which skill will you apply first"
(shown after the journal, so it no longer cues recall).

## Testing

PGlite run of the full SQL chain + v3 calls (cleaning, caps, old v2 still works);
Node test for recall scoring; browser check on the Netlify deploy preview (local
browser blocked here).

## Left to the builder

Exact copy and AR strings, layout of the tag dropdowns, empty states.
