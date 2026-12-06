# Live warm-up game (Kahoot-style) — design

Date: 2026-12-06 · Status: approved 2026-12-06

## Intent

Any time during the training (start of a day, after a module): the trainer runs a fast, competitive recap of what was covered
to wake the room up and bring the content back before continuing. It is a **game**,
not an assessment. The room plays together, question by question, the trainer
discusses each answer, and individuals compete by name for a podium.

Decided by Shadi:
- Used as a **warm-up and during the training**, as often as wanted (not the end-of-training self-evaluation, which is the scored quiz + learning journal).
- **Kahoot-style**: everyone on the same question at the same time; correct answer
  shown on the projector after each question.
- **Individuals by name** compete (not companies, not teams).
- Sync approach **A**: phones poll the server about once a second; projector drives.
- **Question choice (b)**: any session's quiz can be played, but admin warns before
  starting if that quiz has scored results or is open for scored answers.
- **Trainer picks how many questions** when starting a game.

## Goals

- Trainer starts a game from admin in under 30 seconds and puts it on the projector.
- Participants join from their phone with a QR scan or a short code + their name only.
- Each round: question + countdown on projector → four big A/B/C/D buttons on phones →
  reveal (correct answer, how many picked each option) → short leaderboard → Next.
- Final podium (Top 3), reusing the existing podium look.
- Works on weak mobile data; a phone that reloads or drops returns to the game.
- Phones in EN or AR (participant's choice); projector shows both languages.

## Non-goals

- Not part of the assessment: no rows in `submissions`, nothing in Results, flags,
  company/day grouping, Insights or CSV exports.
- No teams or company leaderboard (could come later).
- No game reports/history screen in admin (data is kept in the database, no UI).
- No sound, music or animations beyond simple CSS transitions.
- No new question editor: the game uses an existing session's question list.

## Anti-goals (would be a failure even if it "works")

- A phone can see the correct answer before the reveal (it must never be sent to
  players while a question is open).
- A participant can control the game (advance, end, change others' scores) — e.g.
  with the public anon key from the browser.
- Warm-up scores leak into the assessment data or change the scored quiz flow.
- The trainer has to fight the tool in front of the room (many clicks, stuck states,
  no way to skip or end).

## Constraints

- Existing stack: static HTML + vanilla JS on Netlify, Supabase (project shared with
  other apps → tables prefixed `pta_`), anon key public in the page.
- All anon access goes through `security definer` RPCs; tables are admin-only by RLS
  (`pta_is_admin()`), same pattern as `pta_submit_v2`.
- SQL is delivered as one file the user runs in the Supabase SQL editor
  (`sql/2026-12-09-live-game.sql`), one transaction, with a check query at the end.
- Bilingual EN/AR with RTL, existing `i18n.js` and `css/style.css` look.
- Expected scale: up to ~60 players per game. One trainer: the existing single admin
  account (`pta_is_admin()`); no multi-trainer model (my call — the app has one admin).
- Load: ~60 polls/s during a game on the shared Supabase project. Player state RPC must
  stay light (single-row reads by primary key, no joins over all answers per call except
  the player's own rank) (my call).

## Approaches considered

- **A. Polling (chosen).** Phones call one "what's happening now?" RPC about every
  second; the host screen drives state with admin-only RPCs. Up to ~1 s lag, which is
  invisible in a room. Nobody can disrupt the game because every change is checked
  on the server. No Supabase Realtime setup. Simplest to build and test.
- **B. Supabase Realtime push.** Instant, but with the public anon key any
  participant could broadcast fake "next" events unless private channels +
  Realtime authorization are set up; phones must also handle reconnects.
- **C. Push + polling fallback.** Fastest feel, about double the work and testing.

Picked **A**: lag doesn't matter in a room, it's tamper-proof, and it copes with
weak connections.

## Design

### Pages

- **Player page: `live.html`** (new). URL `live.html?c=123456`. Without `c` it shows a
  code box. Screens: join (name) → waiting → question (four coloured buttons with
  the A–D option text) → locked ("answer locked") → reveal (✓/✗, points this round,
  total, rank) → final (own rank + total). Language toggle EN/AR like `index.html`.
- **Host screen: full-screen overlay inside `admin.html`** (my call — reuses the admin
  login and the Top 3 overlay pattern). Started from a new **▶ Live game** button on
  each row of the Sessions tab. Clicking it opens a small start dialog:
  - **How many questions**: number input, 1 … all (default all). When fewer than all,
    the questions are a random pick from the session, kept in the session's order
    (my call: variety between groups; the trainer can always play all).
  - **Seconds per question**: 10 / 20 / 30 (default 20).
  - **Warning** (shown only when it applies): "This quiz has N scored results" and/or
    "This quiz is open for scored answers" + "The correct answers will be shown on the
    projector." The **Start** button then reads **Start anyway**. Counts come from data
    admin already loads (`allSubmissions`, `SESSIONS`).
  Screens:
  1. **Lobby**: big join code, QR (same `api.qrserver.com` image as `qr.html`), join
     URL, list of joined names, count, **Start** button.
  2. **Question**: question EN + AR, four coloured options, big countdown, "answered
     N / M". Ends automatically when time runs out or everyone has answered;
     **Skip timer** button to end early.
  3. **Reveal**: correct option highlighted, bar per option with counts, and the top 5
     leaderboard underneath (one screen, fewer clicks — my call). **Next** button.
  4. **Final**: Top 3 podium (existing podium CSS) + **Close**.
  An **End game** button is always visible. Keyboard: Space/→ = Next (my call, for
  presenter clickers).

### Rules (my calls, adjustable)

- 20 seconds per question (default; host can pick 10/20/30 when creating the game).
- **Get-ready phase (my call, for fairness on slow phones):** each question first shows
  for 3 s on the projector and phones ("Get ready…") before the answer buttons unlock.
  The answer clock starts at `q_started_at + 3 s`, so a phone that is 1–3 s behind
  still sees the buttons at the same moment as everyone else.
- Points: wrong or no answer = 0; correct = `round(1000 × (1 − elapsed / limit / 2))`,
  i.e. 500–1000, faster = more (Kahoot's formula). Time measured on the server from
  the end of the get-ready phase to answer received (clamped at 0).
- One answer per question per player; no changing it.
- The number of questions picked at start (see start dialog). Host can end early.
- Late joiners may join until the game ends and start from the current question.
- Names: trimmed, single spaces, 1–40 characters; a name already used in that game
  (case-insensitive) is rejected with "name taken — add your last name".
- Ties on the leaderboard: higher total, then earlier join.

### Data (new tables, admin-only by RLS)

- `pta_live_games`: `id uuid`, `code text` (6 digits, unique among games not ended),
  `session_id uuid`, `questions jsonb` (snapshot of the session's questions incl.
  correct keys, taken at create), `seconds int`, `state text`
  (`lobby | question | reveal | ended`), `q_index int`, `q_started_at timestamptz`,
  `created_at`, `ended_at`.
- `pta_live_players`: `id uuid`, `game_id`, `name`, `token uuid` (secret returned only
  to that phone), `joined_at`; unique `(game_id, lower(name))`.
- `pta_live_answers`: `game_id`, `player_id`, `q_index`, `choice`, `answered_at`,
  `correct bool`, `points int`; primary key `(player_id, q_index)`.

### Server functions

Anon (players; every call carries `player_id` + `token`, checked server-side):
- `pta_live_join(p_code, p_name)` → `{player_id, token, session_name}` or
  `{error: 'no_game' | 'ended' | 'name_taken' | 'invalid'}`.
- `pta_live_state(p_code, p_player_id, p_token)` → state, `q_index`, total questions,
  seconds left (server-computed), the open question **without** the correct key,
  my answer for this question; on `reveal`: correct key, my points this round, my
  total, my rank, players count; on `ended`: my rank/total and top 3 names.
- `pta_live_answer(p_player_id, p_token, p_q_index, p_choice)` → accepted only when
  the game is in `question` state on that index and within time (+1 s grace for
  network); first answer wins; points computed on the server.

Admin only (`pta_is_admin()`):
- `pta_live_create(p_session_id, p_seconds, p_count)` → `{game_id, code}`; snapshots
  `p_count` randomly picked questions (all when null or ≥ total), kept in session order; ends any other
  open game by the same session (my call: one live game per session).
- `pta_live_host_state(p_game_id)` → everything the projector needs: state,
  question with correct key, seconds left, players list/count, answered count,
  counts per option, top 5 (or top 3 at end).
- `pta_live_advance(p_game_id)` → lobby→question 0; question→reveal;
  reveal→next question or ended. Guarded so a double-click can't skip a question
  (takes the expected current `q_index`).
- `pta_live_end(p_game_id)` → ended.

### Sync

- Phones poll `pta_live_state` every 1 s (2 s when the tab is hidden; back off to 3 s
  after errors). Countdown is drawn locally from the server's "seconds left".
- Host polls `pta_live_host_state` every 1 s and calls `pta_live_advance` itself when
  the timer hits 0 or everyone answered.
- Phone keeps `{code, player_id, token}` in `localStorage`, so a reload rejoins.

## Testing

- SQL: run the full chain on PGlite (as for previous migrations) + scripted game:
  create, join ×3, answer before/after time, duplicate answer, wrong token,
  anon calling admin functions (must fail), correct key absent from player state
  while `question`.
- UI: local browser testing is blocked in this environment; verify on the Netlify
  deploy preview of the PR with a projector-size window + 2 phone-size windows
  (EN and AR).

## Left to the builder

- Exact layout/colours of the four answer buttons (use distinct shapes + colours,
  colour-blind safe), screen copy, AR strings.
- Poll timing details, error messages, empty states.
- Cleanup of old games (none needed at this scale).
