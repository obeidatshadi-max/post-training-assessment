// Live game SQL on an in-memory Postgres (PGlite). Run: node --test "tests/*.test.*"
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const sqlDir = path.join(here, '..', 'sql');
const pglitePath = process.env.PGLITE ||
  path.join(here, '..', '..', 'styleshift-app', 'node_modules', '@electric-sql', 'pglite', 'dist', 'index.js');
const { PGlite } = await import(pathToFileURL(pglitePath).href);

const ADMIN = 'ba8d7846-80ea-4992-abf4-684db9b72bb8';
const db = new PGlite();
let check, sessionId;

before(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    -- Supabase grants EXECUTE on new public functions straight to anon/authenticated
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create table public.submissions (
      id uuid primary key default gen_random_uuid(), name text not null, mobile text unique, email text,
      lang text default 'en', answers jsonb default '{}', score int, score_pct int,
      auto_flagged boolean default false, trainer_flagged boolean default false, trainer_notes text default '',
      open_q1 text default '', open_q2 text default '', open_q3 text default '', created_at timestamptz default now());`);
  for (const f of ['RUN-THIS-combined.sql', '2026-12-06c-bpc-quizzes.sql', '2026-12-07-insights-feedback.sql',
    '2026-12-08-company.sql', '2026-12-09-journal.sql', '2026-12-10-live-game.sql']) {
    const res = await db.exec(fs.readFileSync(path.join(sqlDir, f), 'utf8').replace(/notify pgrst[^;]*;/g, ''));
    check = res.at(-1).rows[0];
  }
  sessionId = (await db.query(`select id from pta_sessions where is_default`)).rows[0].id;
});

const as = uid => db.exec(`select set_config('test.uid', '${uid || ''}', false)`);
const call = async (fn, args, uid = '') => {
  await as(uid);
  const ph = args.map((_, i) => '$' + (i + 1)).join(', ');
  return (await db.query(`select public.${fn}(${ph}) r`, args)).rows[0].r;
};
const host = (fn, args) => call(fn, args, ADMIN);
const create = (count = null, seconds = 20) => host('pta_live_create', [sessionId, seconds, count]);
const join = (code, name) => call('pta_live_join', [code, name]);
const state = (code, p) => call('pta_live_state', [code, p.player_id, p.token]);
const answer = (p, q, choice) => call('pta_live_answer', [p.player_id, p.token, q, choice]);
const hs = g => host('pta_live_host_state', [g.game_id]);
const advance = async g => { const s = await hs(g); return host('pta_live_advance', [g.game_id, s.q_index, s.state]); };
// Pretend the current question opened `sec` seconds after its get-ready ended (get-ready = 3 s)
const openFor = (g, sec) => db.query(`update pta_live_games set q_started_at = now() - make_interval(secs => $2::float8 + 3) where id = $1`, [g.game_id, sec]);
const correctOf = async (g) => (await hs(g)).question.correct;
const wrongOf = c => (c === 'a' ? 'b' : 'a');

test('check row true,true', () => {
  assert.deepEqual(Object.values(check), [true, true]);
});

test('anon cannot create/advance/host_state', async () => {
  await assert.rejects(call('pta_live_create', [sessionId, 20, null]));
  const g = await create();
  await assert.rejects(call('pta_live_host_state', [g.game_id]));
  await assert.rejects(call('pta_live_advance', [g.game_id, -1, 'lobby']));
  await assert.rejects(call('pta_live_end', [g.game_id]));
});

test('create picks p_count questions in session order', async () => {
  const g = await create(5);
  assert.match(g.code, /^\d{6}$/);
  const qs = (await db.query(`select questions from pta_live_games where id = $1`, [g.game_id])).rows[0].questions;
  assert.equal(qs.length, 5);
  const order = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10', 'q11', 'q12'];
  const idx = qs.map(q => order.indexOf(q.id));
  assert.deepEqual(idx, [...idx].sort((a, b) => a - b));
  const all = await create(null);
  assert.equal((await hs(all)).total, 12);
  assert.equal((await hs(await create(99))).total, 12);
});

test('create twice ends previous game', async () => {
  const g1 = await create();
  await create();
  assert.equal((await db.query(`select state from pta_live_games where id = $1`, [g1.game_id])).rows[0].state, 'ended');
});

test('join: name cleaned, duplicate → name_taken, ended game → ended, bad code → no_game', async () => {
  const g = await create();
  const p = await join(g.code, '  Sara   Ali ');
  assert.ok(p.player_id && p.token);
  assert.equal((await db.query(`select name from pta_live_players where id = $1`, [p.player_id])).rows[0].name, 'Sara Ali');
  assert.equal((await join(g.code, 'sara ali')).error, 'name_taken');
  assert.equal((await join(g.code, '   ')).error, 'invalid');
  assert.equal((await join('000000x', 'Bob')).error, 'no_game');
  await host('pta_live_end', [g.game_id]);
  assert.equal((await join(g.code, 'Bob')).error, 'ended');
});

test('player state never contains correct while ready/question', async () => {
  const g = await create(3);
  const p = await join(g.code, 'P1');
  assert.equal((await state(g.code, p)).state, 'lobby');
  await advance(g);                               // → question 0, get-ready
  const s1 = await state(g.code, p);
  assert.equal(s1.state, 'ready');
  assert.ok(!JSON.stringify(s1).includes('correct'));
  await openFor(g, 1);
  const s2 = await state(g.code, p);
  assert.equal(s2.state, 'question');
  assert.ok(s2.seconds_left > 0 && s2.seconds_left <= 20);
  assert.equal(s2.question.options.length, 4);
  assert.ok(!JSON.stringify(s2).includes('correct'));
});

test('answer during ready → closed', async () => {
  const g = await create(2);
  const p = await join(g.code, 'P1');
  await advance(g);
  assert.equal((await answer(p, 0, 'a')).error, 'closed');
});

test('answer at 0 s → 1000, at seconds → 500, after seconds+1 → closed', async () => {
  const g = await create(3);
  const [p1, p2, p3] = [await join(g.code, 'A'), await join(g.code, 'B'), await join(g.code, 'C')];
  await advance(g);
  const c = await correctOf(g);
  await openFor(g, 0);
  assert.ok((await answer(p1, 0, c)).ok);
  await openFor(g, 20);
  assert.ok((await answer(p2, 0, c)).ok);
  await openFor(g, 21.5);
  assert.equal((await answer(p3, 0, c)).error, 'closed');
  const pts = (await db.query(`select p.name, a.points from pta_live_answers a join pta_live_players p on p.id = a.player_id
                                 where a.game_id = $1 order by p.name`, [g.game_id])).rows;
  assert.ok(pts[0].points >= 990, 'A ≈ 1000, got ' + pts[0].points);
  assert.equal(pts[1].points, 500);
});

test('wrong answer → 0; second answer → already; wrong token → invalid', async () => {
  const g = await create(2);
  const p = await join(g.code, 'A');
  await advance(g); await openFor(g, 2);
  const c = await correctOf(g);
  assert.ok((await answer(p, 0, wrongOf(c))).ok);
  assert.equal((await answer(p, 0, c)).error, 'already');
  assert.equal((await call('pta_live_answer', [p.player_id, '00000000-0000-0000-0000-000000000000', 0, 'a'])).error, 'invalid');
  assert.equal((await answer(p, 0, 'z')).error, 'invalid');
  assert.equal((await db.query(`select points from pta_live_answers where player_id = $1`, [p.player_id])).rows[0].points, 0);
});

test('advance with stale index is ignored', async () => {
  const g = await create(3);
  await host('pta_live_advance', [g.game_id, -1, 'lobby']);   // → q0
  await host('pta_live_advance', [g.game_id, -1, 'lobby']);   // stale: ignored
  let s = await hs(g);
  assert.equal(s.q_index, 0); assert.equal(s.state, 'question');
  await host('pta_live_advance', [g.game_id, 0, 'question']); // → reveal q0
  await host('pta_live_advance', [g.game_id, 0, 'question']); // stale
  s = await hs(g);
  assert.equal(s.q_index, 0); assert.equal(s.state, 'reveal');
  await host('pta_live_advance', [g.game_id, 0, 'reveal']);   // → q1
  s = await hs(g);
  assert.equal(s.q_index, 1); assert.equal(s.state, 'question');
});

test('reveal shows correct, counts, my_rank', async () => {
  const g = await create(2);
  const a = await join(g.code, 'A'), b = await join(g.code, 'B');
  await advance(g); await openFor(g, 1);
  const c = await correctOf(g);
  await answer(a, 0, c); await answer(b, 0, wrongOf(c));
  assert.equal((await hs(g)).answered, 2);
  await advance(g);                                // → reveal
  const h = await hs(g);
  assert.equal(h.counts[c], 1); assert.equal(h.counts[wrongOf(c)], 1);
  assert.equal(h.top[0].name, 'A');
  const sa = await state(g.code, a), sb = await state(g.code, b);
  assert.equal(sa.state, 'reveal'); assert.equal(sa.correct, c);
  assert.equal(sa.my_rank, 1); assert.equal(sb.my_rank, 2); assert.equal(sa.players, 2);
  assert.ok(sa.my_points > 0); assert.equal(sb.my_points, 0);
});

test('late joiner gets current question and 0 for earlier ones', async () => {
  const g = await create(3);
  const a = await join(g.code, 'A');
  await advance(g); await openFor(g, 1);
  await answer(a, 0, await correctOf(g));
  await advance(g); await advance(g); await openFor(g, 1);   // reveal 0 → question 1 open
  const late = await join(g.code, 'Late');
  const s = await state(g.code, late);
  assert.equal(s.state, 'question'); assert.equal(s.q_index, 1);
  assert.ok((await answer(late, 1, 'a')).ok);
});

test('ended gives top3; state after rejoin returns my_choice', async () => {
  const g = await create(1);
  const a = await join(g.code, 'A');
  await advance(g); await openFor(g, 1);
  await answer(a, 0, 'b');
  assert.equal((await state(g.code, a)).my_choice, 'b');      // reload mid-question
  await advance(g); await advance(g);                         // reveal → ended (last question)
  const s = await state(g.code, a);
  assert.equal(s.state, 'ended');
  assert.equal(s.top3[0].name, 'A'); assert.equal(s.my_rank, 1);
  assert.equal((await hs(g)).state, 'ended');
});

test('unknown player in a running game → kicked', async () => {
  const g = await create(1);
  assert.equal((await call('pta_live_state', [g.code, '00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000'])).state, 'kicked');
});

test('helper functions are not callable by anon or authenticated', async () => {
  for (const role of ['anon', 'authenticated']) {
    for (const fn of ['pta_live_board(uuid)', 'pta_live_require_admin()']) {
      const r = (await db.query(`select has_function_privilege($1, 'public.' || $2, 'execute') ok`, [role, fn])).rows[0].ok;
      assert.equal(r, false, role + ' can run ' + fn);
    }
  }
  const anonCreate = (await db.query(`select has_function_privilege('anon', 'public.pta_live_create(uuid,int,int)', 'execute') ok`)).rows[0].ok;
  assert.equal(anonCreate, false);
});

test('host can remove a player; their phone is kicked; anon cannot remove', async () => {
  const g = await create(2);
  const bad = await join(g.code, 'Rude name'), ok = await join(g.code, 'Sara');
  const h = await hs(g);
  assert.deepEqual(h.players.map(p => p.name), ['Rude name', 'Sara']);
  await assert.rejects(call('pta_live_kick', [g.game_id, bad.player_id]));
  await host('pta_live_kick', [g.game_id, bad.player_id]);
  assert.equal((await state(g.code, bad)).state, 'kicked');
  assert.equal((await state(g.code, ok)).state, 'lobby');
  assert.equal((await hs(g)).player_count, 1);
});
