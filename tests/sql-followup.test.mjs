// 30-day follow-up SQL on an in-memory Postgres (PGlite). Run: node --test "tests/*.test.*"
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
let check, slug, sessionId, key;

before(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
    create table public.submissions (
      id uuid primary key default gen_random_uuid(), name text not null, mobile text unique, email text,
      lang text default 'en', answers jsonb default '{}', score int, score_pct int,
      auto_flagged boolean default false, trainer_flagged boolean default false, trainer_notes text default '',
      open_q1 text default '', open_q2 text default '', open_q3 text default '', created_at timestamptz default now());`);
  for (const f of ['RUN-THIS-combined.sql', '2026-12-06c-bpc-quizzes.sql', '2026-12-07-insights-feedback.sql',
    '2026-12-08-company.sql', '2026-12-09-journal.sql', '2026-12-10-live-game.sql', '2026-12-11-followup.sql']) {
    const res = await db.exec(fs.readFileSync(path.join(sqlDir, f), 'utf8').replace(/notify pgrst[^;]*;/g, ''));
    check = res.at(-1).rows[0];
  }
  const s = (await db.query(`select id, slug from pta_sessions where is_default`)).rows[0];
  sessionId = s.id; slug = s.slug;
  key = Object.fromEntries((await db.query(`select q->>'id' id, q->>'correct' c from jsonb_array_elements(public.pta_session_questions($1)) q`, [sessionId])).rows.map(r => [r.id, r.c]));
});

let n = 0;
async function day1(name, { email = null, journal = { goal: 'Grow 10%', skills: ['objections', 'closing'], quarter: 'q', month: 'm', week: 'w' }, answers = {} } = {}) {
  const m = email ? null : '0770' + String(2000000 + n++);
  await db.query(`select public.pta_submit_v3(null, $1, $2, $3, 'en', $4::jsonb, '', '', '', '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '', 'Roche', $5::jsonb)`,
    [name, m, email, JSON.stringify(answers), JSON.stringify(journal)]);
  return m || email;
}
const open = v => db.query(`update pta_sessions set followup_open = $2 where id = $1`, [sessionId, v]);
const find = (contact, first, s = slug) => db.query(`select public.pta_followup_find($1, $2, $3) r`, [s, contact, first]).then(x => x.rows[0].r);
const submit = (contact, first, extra = {}) => db.query(
  `select public.pta_followup_submit($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7::jsonb, $8::jsonb, 'en') r`,
  [slug, contact, first, JSON.stringify(extra.skills || ['objections']), JSON.stringify(extra.activities || { week: 'done', month: 'partly', quarter: 'not' }),
   extra.note || '', JSON.stringify(extra.answers || {}), JSON.stringify(extra.confidence || {})]).then(x => x.rows[0].r);

test('check row true,true', () => assert.deepEqual(Object.values(check), [true, true]));

test('anon cannot read follow-ups or call helpers', async () => {
  for (const role of ['anon', 'authenticated']) {
    assert.equal((await db.query(`select has_function_privilege($1, 'public.pta_followup_person(text,text,text)', 'execute') ok`, [role])).rows[0].ok, false);
  }
  assert.equal((await db.query(`select has_function_privilege('anon', 'public.pta_followup_find(text,text,text)', 'execute') ok`)).rows[0].ok, true);
  assert.equal((await db.query(`select relrowsecurity r from pg_class where relname = 'pta_followups'`)).rows[0].r, true);
});

test('closed quiz → not_open; wrong name, contact or quiz → not_found', async () => {
  const c = await day1('Sara Ali');
  await open(false);
  assert.equal((await find(c, 'Sara')).error, 'not_open');
  await open(true);
  assert.equal((await find(c, 'Mona')).error, 'not_found');
  assert.equal((await find('07709999999', 'Sara')).error, 'not_found');
  assert.equal((await find(c, 'Sara', 'no-such-quiz')).error, 'not_found');
});

test('found with Arabic letter variants, spaces and email case; no correct keys', async () => {
  await open(true);
  const c = await day1('  فاطمة   أحمد ');
  const r = await find(c, 'فاطمه');
  assert.equal(r.error, undefined);
  assert.equal(r.goal, 'Grow 10%');
  assert.equal(r.week, 'w');
  assert.ok(r.questions.length > 0);
  assert.ok(!JSON.stringify(r.questions).includes('"correct"'));
  assert.equal(typeof r.days_since, 'number');
  const e = await day1('Omar', { email: 'omar@x.com' });
  assert.equal((await find('OMAR@x.com', 'omar')).name, 'Omar');
  const a = await day1('إسراء');
  assert.ok(!(await find(a, 'اسراء')).error);
});

test('submit scores against day-1 questions, cleans input, forces tags empty; second → already', async () => {
  await open(true);
  const c = await day1('Lina');
  const ids = Object.keys(key);
  const answers = { [ids[0]]: key[ids[0]], [ids[1]]: key[ids[1]] === 'a' ? 'b' : 'a' };
  const r = await submit(c, 'lina', { answers, skills: ['  a ', '', 'b', 'c', 'd'], activities: { week: 'done', month: 'x', quarter: 'not' }, note: 'n'.repeat(900) });
  assert.equal(r.score, 1);
  assert.equal(r.right[ids[0]], true); assert.equal(r.right[ids[1]], false);
  assert.ok(!JSON.stringify(r).includes('"correct"'));
  assert.equal(typeof r.day1_pct, 'number');
  const row = (await db.query(`select f.* from pta_followups f join submissions s on s.id = f.submission_id where s.mobile = $1`, [c])).rows[0];
  assert.deepEqual(row.skills, ['a', 'b', 'c']);
  assert.deepEqual(row.activities, { week: 'done', quarter: 'not' });
  assert.equal(row.note.length, 500);
  assert.deepEqual(row.skill_tags, {});
  assert.equal((await submit(c, 'Lina')).error, 'already');
  assert.equal((await find(c, 'Lina')).already, true);
});

test('day-1 submission without a journal still works', async () => {
  await open(true);
  const c = await day1('Hadi', { journal: {} });
  const r = await find(c, 'Hadi');
  assert.equal(r.goal, null);
  assert.ok(!(await submit(c, 'Hadi', { activities: {} })).error);
});

test('compound first names (Abd / Abu), Kurdish letters and tashkeel match', async () => {
  await open(true);
  const k = n => db.query(`select public.pta_first_name_key($1) k`, [n]).then(x => x.rows[0].k);
  assert.equal(await k('عبد الله محمد'), await k('عبدالله'));
  assert.equal(await k('أبو بكر'), await k('ابوبكر'));
  assert.equal(await k('Abdul Rahman Ali'), await k('abdulrahman'));
  assert.notEqual(await k('عبد الله'), await k('عبد'));
  assert.equal(await k('علی'), await k('علي'));
  assert.equal(await k('مُحَمَّد'), await k('محمد'));
  assert.equal(await k('محـمد'), await k('محمد'));
  const c = await day1('عبد الرحمن حسن');
  assert.ok(!(await find(c, 'عبدالرحمن')).error);
});

test('5 wrong names in an hour lock that contact; only the first name is returned', async () => {
  await open(true);
  const c = await day1('Nour Haddad');
  assert.equal((await find(c, 'Nour')).name, 'Nour');
  for (let i = 0; i < 5; i++) assert.equal((await find(c, 'guess' + i)).error, 'not_found');
  assert.equal((await find(c, 'Nour')).error, 'locked');
  assert.equal((await submit(c, 'Nour')).error, 'locked');
  assert.equal((await db.query(`select has_table_privilege('anon', 'public.pta_followup_fails', 'select') ok`)).rows[0].ok, false);
});

test('deleting the day-1 submission removes its follow-up', async () => {
  await open(true);
  const c = await day1('Rami');
  await submit(c, 'Rami');
  await db.query(`delete from submissions where mobile = $1`, [c]);
  assert.equal((await db.query(`select count(*)::int n from pta_followups f left join submissions s on s.id = f.submission_id where s.id is null`)).rows[0].n, 0);
});
