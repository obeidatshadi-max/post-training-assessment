# 30-day Follow-up Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Participants return ~30 days later via one link, recall skills from memory, mark day-1 activities done/partly/not yet, retake the same quiz; the trainer sees day 1 → day 30.

**Architecture:** New table `pta_followups` (one row per day-1 submission) + `pta_sessions.followup_open`; two anon RPCs that re-find the person by quiz + contact + first name; new page `follow.html` + `js/follow.js`; admin reads `pta_followups` directly (admin RLS) and joins them onto `allSubmissions` as `row.followup`.

**Spec:** `docs/superpowers/specs/2026-12-06-30-day-followup-design.md`

## Global Constraints

- Find needs quiz link + contact (normalized mobile or lowercased email, as day 1) + first name (first word, case-insensitive, أإآ→ا ة→ه ى→ي, spaces trimmed). Any mismatch → `not_found`.
- `followup_open` false → `not_open`. Second submit → `already`. Correct keys never returned by find; submit returns `right: {qid: bool}` only.
- Scoring against the day-1 `questions_snapshot`. Skills ≤3 × ≤200 chars; note ≤500; activity values `done|partly|not`.
- `skill_tags` forced `{}` on insert; trainer edits them under admin RLS.
- Revoke helpers from `public, anon, authenticated`; grant the 2 RPCs to `anon, authenticated`.
- Phone draft: no name/contact; 6 hours; key `pta_fdraft_<slug>`.
- EN + AR for every participant string.

## Review Focus

1. Arabic first names with ة/ه, أ/ا, extra spaces, Latin/Arabic digits in mobile → found (SQL test `name variants`; JS reuses day-1 normalizers).
2. Two day-1 submissions with the same contact in one quiz (shouldn't exist, unique per session) → latest used (SQL test).
3. Old day-1 submissions with no journal → step 3 shows "No plan written on day 1" and skips activity marks (JS + SQL test `no journal`).
4. Brute force of first names: same `not_found`; no rate limit (ruling, as live game).
5. Admin with follow-ups for submissions now deleted → cascade, no orphan rows.

### Task 1: SQL `sql/2026-12-11-followup.sql` + `tests/sql-followup.test.mjs`
Tests: check row `true | true`; anon cannot select `pta_followups` / call helpers; find: not_open, not_found (wrong name / wrong contact / other quiz), found with Arabic variants and email case, no correct keys, returns goal/activities/days_since; submit: scores vs snapshot, `right` map, day1_pct, cleans skills/activities/note, forces skill_tags `{}`, second → already; no-journal submission works.

### Task 2: `js/followup.js` + `tests/followup.test.js`
`firstNameKey(name)`, `compareRows(rows)` → `{n, back, day1Avg, day30Avg, recall1Avg, recall30Avg, activities: {week:{done,partly,not}, …}}`, `followupRecall(row)` (recallScore on follow-up skills/tags), `changeLabel(row)` ("+17" / "−5" / "—").

### Task 3: Participant page `follow.html`, `js/follow.js`, i18n keys `f*`
4 steps + result; Home/Back/step line; draft; reuse `normalizeMobile/normalizeEmail` (moved to `js/contact.js`).

### Task 4: Admin
Quizzes: Follow-up open switch, Copy follow-up link, QR, checklist step 5. Load `pta_followups` with submissions → `row.followup`. Results: Day 30 + Change columns, side-panel section with tag selects (`followup.skill_tags`, saved to `pta_followups`). Match panel: day-30 skills. Insights: "30 days later" card + next-step line. Group summary + CSV columns.

### Task 5: Ship
PR, preview check, user runs SQL (check row `true | true`), merge after.
