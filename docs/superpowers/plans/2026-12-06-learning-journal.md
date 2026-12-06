# Learning Journal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Participants journal (year business goal, skills learned from memory, activities for next quarter/month/week) before the quiz; the trainer tags each skill to a workshop topic in admin to get a recall score, shown per person, company and day.

**Architecture:** Journal stored on the existing `submissions` row (`journal`, `journal_tags` jsonb), cleaned by the existing insert trigger, saved via new RPC `pta_submit_v3`. One small pure JS module (`js/journal.js`) holds recall logic shared by Results, groups, CSV and Insights.

**Tech Stack:** static HTML + vanilla JS, Supabase (Postgres, RPC), Netlify. Tests: Node (`node --test`) + PGlite.

**Spec:** `docs/superpowers/specs/2026-12-06-learning-journal-design.md`

## Global Constraints

- Journal screen comes **after registration, before the first quiz question**; no topic list or question is shown before it.
- Required: goal; at least 1 of 3 skills; quarter, month, week. Limits: goal/quarter/month/week ≤ 500 chars, each skill ≤ 200, max 3 skills.
- `journal = {goal, skills: [..≤3], quarter, month, week}`; `journal_tags = {"0": "<topic>" | "none", ...}` keyed by skill index.
- Recall score = distinct workshop topics matched (0–3); `null` (shown `—`) until every written skill is tagged.
- Participant can never write `journal_tags` (forced `'{}'` on insert).
- EN + AR for every new participant string; user text rendered with `dir="auto"` / `<bdi>`.
- Page falls back `pta_submit_v3` → `pta_submit_v2` (with `p_company`) → `pta_submit_v2` → `pta_submit` on `PGRST202`.
- SQL file runs in one transaction, ends with a check row; user copies it from Notepad.

## Review Focus

1. Old submissions with no journal → Recall `—`, panel shows "No journal", nothing crashes (tests in Task 2 and Task 5).
2. Arabic journal text → right-to-left in the side panel and correct in CSV (Task 4 uses `dir="auto"`; CSV already UTF-8 BOM).
3. A tag value no longer among the quiz's topics (question re-tagged later) → still shown and counted (Task 2 test `counts tags not in topic list`).
4. Over-long or malicious input (`<script>`, 5 skills, 2000 chars, non-object journal) → server cleans/caps; admin renders as text (Task 1 tests; Task 4 uses `textContent`).
5. Participant presses browser back / reloads mid-journal → returns to registration; nothing half-saved (nothing is written until final submit — by design, no test).

---

### Task 1: Database — journal columns, cleaning, `pta_submit_v3`

**Files:**
- Create: `sql/2026-12-09-journal.sql`
- Create: `tests/sql-journal.test.mjs`
- Create: `tests/README.md` (how to run: `node --test tests/`, `PGLITE` env = path to `@electric-sql/pglite/dist/index.js`, default `../styleshift-app/node_modules/...`)

**Interfaces:**
- Produces: columns `submissions.journal jsonb not null default '{}'`, `submissions.journal_tags jsonb not null default '{}'`; RPC `pta_submit_v3(<the 14 args of pta_submit_v2>, p_journal jsonb default '{}')` → same JSON as v2.

- [ ] **Step 1: Write failing test** `tests/sql-journal.test.mjs`: loads base table stub + `RUN-THIS-combined.sql`, `2026-12-06c-bpc-quizzes.sql`, `2026-12-07-insights-feedback.sql`, `2026-12-08-company.sql`, `2026-12-09-journal.sql` into PGlite (stub as in the earlier company test: roles `anon`/`authenticated`, `auth.uid()`, base `submissions` without `total`). Tests:
  - `check row is true,true,12`
  - `saves cleaned journal`: v3 with `{goal:'  Grow  ', skills:['a','',' b ','c','d'], quarter:'q', month:'m', week:'w'}` → stored `{goal:'Grow', skills:['a','b','c'], quarter:'q', month:'m', week:'w'}`
  - `caps lengths`: goal 2000 chars → 500; skill 300 → 200
  - `non-object journal → {}`: `p_journal = '"x"'`
  - `participant cannot set journal_tags`: direct insert with `journal_tags = '{"0":"X"}'` → stored `{}`
  - `v2 still works`: 14-arg v2 call succeeds, journal = `{}`
- [ ] **Step 2:** `node --test tests/sql-journal.test.mjs` → FAIL (file missing)
- [ ] **Step 3:** Write `sql/2026-12-09-journal.sql`: add both columns; `create or replace` `pta_submission_before_insert` = exact copy of the 2026-12-08 version plus a journal block before `return new` (clean per Global Constraints; `new.journal_tags := '{}'`); create `pta_submit_v3` (copy of v2 body + `journal` column); revoke from public, grant to anon, authenticated; `notify pgrst`; check select `journal_ready, submit_v3_ready, default_quiz_questions`.
- [ ] **Step 4:** test → PASS; also `diff` the trigger against 2026-12-08 → only the journal block differs.
- [ ] **Step 5:** commit `feat(sql): journal columns + pta_submit_v3`

### Task 2: Recall logic module

**Files:**
- Create: `js/journal.js`
- Create: `tests/journal.test.js`

**Interfaces:**
- Produces (globals, browser; `module.exports` when `typeof module !== 'undefined'`):
  - `journalSkills(row) -> string[]` (non-empty skills, ≤3)
  - `rowTopics(row) -> string[]` distinct `topic` from `row.questions_snapshot`, in order
  - `recallScore(row) -> number | null`
  - `skillRecallCounts(rows) -> Array<[topic, count]>` sorted by count desc (ignores `none`, untagged)
  - `untaggedCount(rows) -> number` rows with skills whose `recallScore` is null

- [ ] **Step 1: Failing tests:** `no journal → skills [] and recall null`; `all tagged → distinct topics` (`tags {0:'A',1:'A',2:'B'}` → 2); `none counts 0` (`{0:'none'}` → 0); `partly tagged → null`; `counts tags not in topic list`; `skillRecallCounts orders by count`; `untaggedCount`.
- [ ] **Step 2:** `node --test tests/journal.test.js` → FAIL
- [ ] **Step 3:** implement in `js/journal.js`
- [ ] **Step 4:** → PASS
- [ ] **Step 5:** commit `feat: recall scoring module`

### Task 3: Participant journal screen

**Files:**
- Modify: `index.html` (new `<div class="screen" id="screenJournal">` between `screenReg` and `screenMCQ`: textarea `jGoal`; inputs `jSkill1..3`; textareas `jQuarter`, `jMonth`, `jWeek`; `maxlength` per constraints; error div `journalError`; button `journalNextBtn`)
- Modify: `js/i18n.js` (EN+AR: `journalTitle`, `journalIntro`, `jGoalLabel`, `jGoalHint` (SMART hint), `jSkillsLabel`, `jSkillsHint` "Write from memory — no need to be perfect.", `jActivitiesLabel`, `jActivitiesHint` "Which skill will this build, and what exactly will you do?", `jQuarter`, `jMonth`, `jWeek`, `journalNext`, `journalRequired`)
- Modify: `js/assessment.js`, `css/style.css`

**Interfaces:**
- Consumes: `pta_submit_v3` (Task 1)
- Produces: `readJournal() -> {goal, skills, quarter, month, week}`; `handleJournalNext()`

- [ ] **Step 1:** `handleStart` success path → `showScreen('screenJournal')` instead of `screenMCQ`; `applyLang` fills the new labels.
- [ ] **Step 2:** `handleJournalNext()`: required check per constraints → show `journalRequired` and `flash` first empty field; else `showScreen('screenMCQ'); renderQuestion(0)`.
- [ ] **Step 3:** `handleSubmit`: call `pta_submit_v3` with `{...v2, p_company, p_journal: readJournal()}`; on `PGRST202` fall back down the chain (Global Constraints).
- [ ] **Step 4:** `node --check js/*.js`; grep that every new `t('…')` key exists in both `en` and `ar`.
- [ ] **Step 5:** commit `feat: journal screen before the quiz`

### Task 4: Admin side panel — show journal + tag skills

**Files:**
- Modify: `admin.html` (panel section `<div id="panelJournal">`, add `<script src="js/journal.js">` before `admin-groups.js`)
- Modify: `js/admin.js`, `css/style.css`

**Interfaces:**
- Consumes: `journalSkills`, `rowTopics`, `recallScore` (Task 2)
- Produces: `renderJournalPanel(row)`, `saveJournalTag(index, value)` (updates `submissions.journal_tags` for `activeRow`, then mirrors into `allSubmissions` and calls `applyFilters()` + `renderInsights()`)

- [ ] **Step 1:** `openPanel` calls `renderJournalPanel(row)`: goal, each skill with a `<select>` (options: `— tag —`, every `rowTopics(row)`, existing tag if not in list, `none` = "Not a workshop skill"), quarter/month/week, line "Recall: n / skills" or "Recall: tag all skills"; no journal → "No journal". All text via `textContent`, containers `dir="auto"`.
- [ ] **Step 2:** `saveJournalTag` as in Interfaces; on error `console.error` and revert select.
- [ ] **Step 3:** `node --check`; commit `feat(admin): journal in side panel with skill tagging`

### Task 5: Admin reports — table, CSV, group summary, Insights

**Files:**
- Modify: `admin.html` (Results `<th>Recall</th>` after Score), `js/admin.js` (`renderTable`, `exportCSV`), `js/admin-groups.js` (`buildGroups` adds `recallAvg`, `recallN`; summary column "Avg recall" — `—` when no tagged rows; CSV summary includes it), `js/admin-insights.js` (card "Skills recalled": `skillRecallCounts` bars + note "Journals not yet tagged: N")
- Modify: `tests/journal.test.js` or new `tests/groups-recall.test.js` (vm-load `admin-groups.js` + `journal.js` like the company test)

**Interfaces:**
- Consumes: Task 2 functions

- [ ] **Step 1: Failing test** `groups-recall`: rows tagged `2,0,null` in one company → `recallAvg 1`, `recallN 2`; group with only untagged → `recallAvg null`.
- [ ] **Step 2:** run → FAIL; **Step 3:** implement all four report changes; CSV adds `Goal, Skill 1, Skill 2, Skill 3, Tag 1, Tag 2, Tag 3, Recall, Next quarter, Next month, Next week` (after `Notes`).
- [ ] **Step 4:** `node --test tests/` → all PASS; `node --check js/*.js`
- [ ] **Step 5:** commit `feat(admin): recall in results, groups, CSV and Insights`

### Task 6: Ship

- [ ] Push branch, open PR (body: what, SQL to run first with expected check row `true | true | 12`, tests, browser-check status).
- [ ] Check the Netlify deploy preview: `index.html` shows journal screen after registration (EN + AR), admin loads with no console errors.
- [ ] Give user `sql/2026-12-09-journal.sql`; merge only after they report the check row.
