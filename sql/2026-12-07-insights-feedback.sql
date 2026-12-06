-- Post-Training Assessment: understanding insights + better feedback (packages A + D)
-- Run once in Supabase SQL Editor, AFTER RUN-THIS-combined.sql.
-- Adds: confidence per answer, optional profile (role / experience / region),
-- two 1-5 ratings, a commitment pick, and per-session open questions.
-- Old pages keep working: pta_submit is unchanged; new pages use pta_submit_v2.
-- Everything runs in one transaction: if any step fails, nothing changes.

begin;

-- ── New columns ──
alter table public.submissions
  add column confidence    jsonb not null default '{}'::jsonb,  -- {qid: 'sure'|'think'|'guess'}
  add column profile       jsonb not null default '{}'::jsonb,  -- {role, years, region} as codes
  add column ratings       jsonb not null default '{}'::jsonb,  -- {relevance: 1-5, apply: 1-5}
  add column commitment    text  not null default '',           -- topic the participant will apply first
  add column open_snapshot jsonb;                                -- the session's open questions at submit time

alter table public.pta_sessions
  add column open_questions jsonb;  -- [{en, ar}, ...] up to 3; null = the default three questions

-- ── Insert trigger: also clean the new fields and snapshot the open questions ──
-- Every value from the browser is whitelisted here, so neither RPC nor a direct insert can store junk.
create or replace function public.pta_submission_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_correct int;
begin
  if new.session_id is null then
    new.session_id := (select id from public.pta_sessions where is_default);
  end if;
  if not exists (select 1 from public.pta_sessions where id = new.session_id and active) then
    raise exception 'Assessment session is closed or does not exist';
  end if;
  new.questions_snapshot := public.pta_session_questions(new.session_id);
  new.open_snapshot := (select open_questions from public.pta_sessions where id = new.session_id);
  new.total := jsonb_array_length(new.questions_snapshot);
  select count(*) into v_correct
  from jsonb_array_elements(new.questions_snapshot) q
  where new.answers ->> (q ->> 'id') = q ->> 'correct';
  new.score := v_correct;
  new.score_pct := case when new.total > 0 then round(v_correct * 100.0 / new.total) else 0 end;
  new.auto_flagged := new.score_pct >= 70;

  -- confidence: only questions of this quiz, only the three allowed values
  new.confidence := coalesce((
    select jsonb_object_agg(q ->> 'id', new.confidence ->> (q ->> 'id'))
    from jsonb_array_elements(new.questions_snapshot) q
    where jsonb_typeof(new.confidence) = 'object'
      and new.confidence ->> (q ->> 'id') in ('sure', 'think', 'guess')), '{}'::jsonb);

  -- profile: fixed keys, fixed codes
  new.profile := jsonb_strip_nulls(jsonb_build_object(
    'role',   case when new.profile ->> 'role'  in ('rep', 'senior', 'kam', 'manager', 'other') then new.profile ->> 'role' end,
    'years',  case when new.profile ->> 'years' in ('lt1', '1-3', '3-5', '5-10', '10p') then new.profile ->> 'years' end,
    'region', case when new.profile ->> 'region' ~ '^[a-z_]{2,20}$' then new.profile ->> 'region' end));

  -- ratings: whole numbers 1-5 only
  new.ratings := jsonb_strip_nulls(jsonb_build_object(
    'relevance', case when new.ratings ->> 'relevance' ~ '^[1-5]$' then (new.ratings ->> 'relevance')::int end,
    'apply',     case when new.ratings ->> 'apply'     ~ '^[1-5]$' then (new.ratings ->> 'apply')::int end));

  -- commitment: only a topic of this quiz, or 'other'
  new.commitment := case
    when new.commitment = 'other' then 'other'
    when exists (select 1 from jsonb_array_elements(new.questions_snapshot) q where q ->> 'topic' = new.commitment)
      then new.commitment
    else '' end;
  return new;
end;
$$;

-- ── Quiz for participants: same as before (no answer key) + the session's open questions ──
create or replace function public.get_session_quiz(p_slug text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', s.id, 'slug', s.slug, 'name', s.name, 'session_date', s.session_date,
    'open_questions', s.open_questions,
    'questions', (select coalesce(jsonb_agg(q - 'correct'), '[]'::jsonb)
                  from jsonb_array_elements(public.pta_session_questions(s.id)) q))
  from public.pta_sessions s
  where s.active
    and case when coalesce(trim(p_slug), '') = '' then s.is_default
             else s.slug = lower(trim(p_slug)) end
  limit 1
$$;

-- ── Submit v2: same as pta_submit plus the new fields (cleaned by the trigger) ──
create or replace function public.pta_submit_v2(
  p_session_id uuid, p_name text, p_mobile text, p_email text, p_lang text,
  p_answers jsonb, p_open_q1 text, p_open_q2 text, p_open_q3 text,
  p_confidence jsonb, p_profile jsonb, p_ratings jsonb, p_commitment text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.submissions;
begin
  if coalesce(trim(p_name), '') = '' or (p_mobile is null and p_email is null) then
    return jsonb_build_object('error', 'invalid');
  end if;
  insert into public.submissions (session_id, name, mobile, email, lang, answers, open_q1, open_q2, open_q3,
                                  confidence, profile, ratings, commitment)
  values (p_session_id, left(trim(p_name), 200), p_mobile, p_email, coalesce(p_lang, 'en'),
          coalesce(p_answers, '{}'::jsonb), left(coalesce(p_open_q1, ''), 4000),
          left(coalesce(p_open_q2, ''), 4000), left(coalesce(p_open_q3, ''), 4000),
          coalesce(p_confidence, '{}'::jsonb), coalesce(p_profile, '{}'::jsonb),
          coalesce(p_ratings, '{}'::jsonb), coalesce(p_commitment, ''))
  returning * into r;
  return jsonb_build_object(
    'score', r.score, 'total', r.total, 'score_pct', r.score_pct,
    'correct', (select coalesce(jsonb_object_agg(q ->> 'id', q ->> 'correct'), '{}'::jsonb)
                from jsonb_array_elements(r.questions_snapshot) q));
exception
  when unique_violation then return jsonb_build_object('error', 'exists');
end;
$$;
revoke execute on function public.pta_submit_v2(uuid, text, text, text, text, jsonb, text, text, text, jsonb, jsonb, jsonb, text) from public;
grant execute on function public.pta_submit_v2(uuid, text, text, text, text, jsonb, text, text, text, jsonb, jsonb, jsonb, text) to anon, authenticated;

commit;

-- Check: should be 12, false, true
select jsonb_array_length(public.get_session_quiz(null) -> 'questions') as default_quiz_questions,
       (public.get_session_quiz(null) -> 'questions' -> 0) ? 'correct' as answers_exposed,
       exists (select 1 from pg_proc where proname = 'pta_submit_v2') as submit_v2_ready;
