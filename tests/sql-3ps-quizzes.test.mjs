// 3Ps enhanced-deck quizzes SQL on an in-memory Postgres (PGlite). Run: node --test "tests/*.test.*"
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

const db = new PGlite();
const run = f => db.exec(fs.readFileSync(path.join(sqlDir, f), 'utf8').replace(/notify pgrst[^;]*;/g, ''));
let check;

before(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create table public.submissions (
      id uuid primary key default gen_random_uuid(), name text not null, mobile text unique, email text,
      lang text default 'en', answers jsonb default '{}', score int, score_pct int,
      auto_flagged boolean default false, trainer_flagged boolean default false, trainer_notes text default '',
      open_q1 text default '', open_q2 text default '', open_q3 text default '', created_at timestamptz default now());`);
  for (const f of ['RUN-THIS-combined.sql', '2026-12-06c-bpc-quizzes.sql', '2026-12-07-insights-feedback.sql',
    '2026-12-08-company.sql', '2026-12-09-journal.sql', '2026-12-10-live-game.sql', '2026-12-11-followup.sql']) await run(f);
  check = (await run('2026-12-12-3ps-quizzes.sql')).at(-1).rows[0];
});

test('check row: 48 questions, four quizzes of 12', () => {
  assert.equal(Number(check.new_questions), 48);
  assert.equal(check.new_quizzes,
    '3ps-communication-persuasion=12, 3ps-concerns-closing=12, 3ps-mindset-confidence=12, 3ps-opening-insights=12');
});

test('running it twice adds nothing', async () => {
  const before = (await db.query(`select count(*)::int n from pta_questions`)).rows[0].n;
  await run('2026-12-12-3ps-quizzes.sql');
  assert.equal((await db.query(`select count(*)::int n from pta_questions`)).rows[0].n, before);
  assert.equal((await db.query(`select count(*)::int n from pta_sessions where slug like '3ps-%'`)).rows[0].n, 4);
});

test('new quizzes start closed, carry 3 open questions, and serve no answers once opened', async () => {
  const s = (await db.query(`select active, open_questions from pta_sessions where slug = '3ps-opening-insights'`)).rows[0];
  assert.equal(s.active, false);
  assert.equal(s.open_questions.length, 3);
  assert.ok(s.open_questions.every(o => o.en && o.ar));
  await db.query(`update pta_sessions set active = true where slug = '3ps-opening-insights'`);
  const quiz = (await db.query(`select public.get_session_quiz('3ps-opening-insights') q`)).rows[0].q;
  assert.equal(quiz.questions.length, 12);
  assert.ok(!JSON.stringify(quiz.questions).includes('"correct"'));
  assert.equal(quiz.open_questions.length, 3);
});
