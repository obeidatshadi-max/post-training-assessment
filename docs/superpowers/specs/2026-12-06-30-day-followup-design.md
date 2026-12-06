# 30-day follow-up — design

Date: 2026-12-06 · Status: draft for approval

## Intent

About 30 days after a workshop, the trainer sends one link (for example in the
group's WhatsApp). Each participant comes back and:

1. writes the skills they remember, **from memory** (no cue), as on day 1,
2. then sees their day-1 goal and activities and marks each **done / partly / not yet**,
3. retakes the **same quiz** they took on day 1.

The trainer sees, per person, company, day and quiz: recall day 1 → day 30,
score day 1 → day 30, and how many planned activities were done.

Decided by Shadi (2026-12-06): journal + same quiz; one link, find yourself by
mobile/email; day-1 plan shown only after recall.

## Participant flow — `follow.html?s=<quiz code>` (EN/AR, Home, Back, "Step N of 4")

| Step | Screen | Notes |
|---|---|---|
| 1 Find your answers | Mobile **or** email used on day 1 + first name | Server finds the day-1 submission of this quiz. Messages: not found ("check the number you used, or ask your trainer"), already done, follow-up not open. |
| 2 What you remember | Up to 3 skills from the workshop, from memory | Same wording as day 1. Day-1 answers not shown yet. |
| 3 Your plan | Day-1 goal (read only); quarter / month / week activities each with **Done · Partly · Not yet**; optional "What helped or got in the way?" | First time they see day 1 again. |
| 4 Quiz | The same questions as their day-1 quiz (their own snapshot, no correct keys sent), with "How sure?" | |
| Result | "Day 1: 58% → Today: 75%", ✓/✗ per question (no correct option shown), thank you | |

A draft is kept on the phone as on day 1 (no name/contact, 6 hours).

## Who can open someone's follow-up

Day-1 goal and activities are personal. To open them you need **all three**:
the quiz link, the **mobile or email** used on day 1, and the **first name**
(first word of the day-1 name, compared ignoring case, spaces and common
Arabic letter variants: أ إ آ → ا, ة → ه, ى → ي). If the name does not match,
the same "not found" message is shown (no hint which part was wrong).

The follow-up opens only when the trainer switches **Follow-up open** on that
quiz (separate from the end-of-training Open switch). One follow-up per person;
a second send is refused.

## Data (one SQL file, admin-only RLS, anon only through RPCs)

- `pta_sessions.followup_open boolean not null default false`
- `pta_followups`: `id`, `submission_id` (unique, → submissions, cascade),
  `session_id`, `created_at`, `lang`, `skills jsonb` (≤3 strings ≤200),
  `skill_tags jsonb` (trainer, forced `{}` on insert), `activities jsonb`
  (`{quarter, month, week}` each `done|partly|not`), `note text ≤500`,
  `answers jsonb`, `confidence jsonb`, `score int`, `score_pct int`, `total int`.
  Scored on the server against the day-1 `questions_snapshot`.
- RPCs (anon): `pta_followup_find(p_slug, p_contact, p_first_name)` →
  `{name, days_since, goal, quarter, month, week, questions (no correct)} | {error}`;
  `pta_followup_submit(p_slug, p_contact, p_first_name, p_skills, p_activities, p_note, p_answers, p_confidence, p_lang)`
  → `{score, score_pct, day1_pct, right: {qid: bool}} | {error}`. Submit finds the
  person again (no token to store).

## Trainer (admin)

- **Quizzes tab:** per quiz a **Follow-up open** switch and **Copy follow-up link** / **QR**; checklist gets a 5th step "After about 30 days".
- **Results:** columns **Day 30** (score) and **Change** (e.g. +17), sortable; the side panel gets a "30 days later" section: skills (with the same topic dropdowns), activities done/partly/not, note, score.
- **Match skills to topics:** the panel also lists day-30 skills.
- **Insights:** card "30 days later": N of M people came back; same people's average score day 1 → day 30; recall day 1 → day 30; activities done % for week / month / quarter. "What to do next" adds a line when few came back or activities are mostly "Not yet".
- **Group summary + CSV:** day-30 score, change, recall, activity status.

## Out of scope

Sending messages (the trainer shares the link), reminders, changing the quiz
for day 30, more than one follow-up per person.

## Testing

- SQL (PGlite): find needs contact + first name (Arabic variants, case), wrong name = not found, closed = not open, second submit refused, scoring against the day-1 snapshot, correct keys never returned by find, grants (helpers not callable by anon).
- JS: day-1 vs day-30 comparison helpers (score change, recall change, activity %).
- Simulated browser: the 4 steps, Back, draft restore, result screen without correct options.
