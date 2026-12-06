// Runs the SQL migrations on an in-memory Postgres (PGlite) and checks the learning journal.
// Run: node --test "tests/*.test.*"   (PGLITE = path to @electric-sql/pglite/dist/index.js, see tests/README.md)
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
let check;

before(async () => {
  // Stub of what Supabase already has: roles, auth.uid(), and the original submissions table
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
    create table public.submissions (
      id uuid primary key default gen_random_uuid(), name text not null, mobile text unique, email text,
      lang text default 'en', answers jsonb default '{}', score int, score_pct int,
      auto_flagged boolean default false, trainer_flagged boolean default false, trainer_notes text default '',
      open_q1 text default '', open_q2 text default '', open_q3 text default '', created_at timestamptz default now());`);
  const files = ['RUN-THIS-combined.sql', '2026-12-06c-bpc-quizzes.sql', '2026-12-07-insights-feedback.sql',
    '2026-12-08-company.sql', '2026-12-09-journal.sql'];
  for (const f of files) {
    const res = await db.exec(fs.readFileSync(path.join(sqlDir, f), 'utf8').replace(/notify pgrst[^;]*;/g, ''));
    check = res.at(-1).rows[0];
  }
});

let n = 0;
const mobile = () => '0770' + String(1000000 + n++);
const v2Args = `null, 'Ali', $1, null, 'en', '{}'::jsonb, '', '', '', '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '', 'Pfizer'`;

async function submitV3(journal) {
  const m = mobile();
  await db.query(`select public.pta_submit_v3(${v2Args}, $2::jsonb)`, [m, JSON.stringify(journal)]);
  return (await db.query('select journal, journal_tags from public.submissions where mobile = $1', [m])).rows[0];
}

test('check row is true,true,12', () => {
  assert.deepEqual(Object.values(check), [true, true, 12]);
});

test('saves cleaned journal', async () => {
  const r = await submitV3({ goal: '  Grow  ', skills: ['a', '', ' b ', 'c', 'd'], quarter: 'q', month: 'm', week: 'w' });
  assert.deepEqual(r.journal, { goal: 'Grow', skills: ['a', 'b', 'c'], quarter: 'q', month: 'm', week: 'w' });
});

test('caps lengths', async () => {
  const r = await submitV3({ goal: 'x'.repeat(2000), skills: ['y'.repeat(300)], quarter: 'q', month: 'm', week: 'w' });
  assert.equal(r.journal.goal.length, 500);
  assert.equal(r.journal.skills[0].length, 200);
});

test('non-object journal → {}', async () => {
  const r = await submitV3('x');
  assert.deepEqual(r.journal, {});
});

test('participant cannot set journal_tags', async () => {
  const m = mobile();
  await db.query(`insert into public.submissions (name, mobile, journal_tags) values ('Eve', $1, '{"0":"X"}')`, [m]);
  const r = (await db.query('select journal_tags from public.submissions where mobile = $1', [m])).rows[0];
  assert.deepEqual(r.journal_tags, {});
});

test('v2 still works', async () => {
  const m = mobile();
  const res = (await db.query(`select public.pta_submit_v2(${v2Args}) r`, [m])).rows[0].r;
  assert.equal(res.total, 12);
  const r = (await db.query('select journal from public.submissions where mobile = $1', [m])).rows[0];
  assert.deepEqual(r.journal, {});
});
