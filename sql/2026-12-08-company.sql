-- Post-Training Assessment: company name typed by each participant (for grouping reports)
-- Run once in Supabase SQL Editor, AFTER 2026-12-07-insights-feedback.sql.
-- Copy it from this file (open in Notepad, Ctrl+A, Ctrl+C), not from a chat window.
-- Everything runs in one transaction: if any step fails, nothing changes.

begin;

alter table public.submissions
  add column company text not null default '';

-- Insert trigger: same as before, plus cleaning of company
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

  -- company: free text typed by the participant; trimmed, single spaces, at most 100 characters
  new.company := left(regexp_replace(trim(coalesce(new.company, '')), '\s+', ' ', 'g'), 100);
  return new;
end;
$$;

-- Submit v2 gains p_company (optional, so pages that do not send it keep working)
drop function public.pta_submit_v2(uuid, text, text, text, text, jsonb, text, text, text, jsonb, jsonb, jsonb, text);
create function public.pta_submit_v2(
  p_session_id uuid, p_name text, p_mobile text, p_email text, p_lang text,
  p_answers jsonb, p_open_q1 text, p_open_q2 text, p_open_q3 text,
  p_confidence jsonb, p_profile jsonb, p_ratings jsonb, p_commitment text,
  p_company text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.submissions;
begin
  if coalesce(trim(p_name), '') = '' or (p_mobile is null and p_email is null) then
    return jsonb_build_object('error', 'invalid');
  end if;
  insert into public.submissions (session_id, name, mobile, email, lang, answers, open_q1, open_q2, open_q3,
                                  confidence, profile, ratings, commitment, company)
  values (p_session_id, left(trim(p_name), 200), p_mobile, p_email, coalesce(p_lang, 'en'),
          coalesce(p_answers, '{}'::jsonb), left(coalesce(p_open_q1, ''), 4000),
          left(coalesce(p_open_q2, ''), 4000), left(coalesce(p_open_q3, ''), 4000),
          coalesce(p_confidence, '{}'::jsonb), coalesce(p_profile, '{}'::jsonb),
          coalesce(p_ratings, '{}'::jsonb), coalesce(p_commitment, ''), coalesce(p_company, ''))
  returning * into r;
  return jsonb_build_object(
    'score', r.score, 'total', r.total, 'score_pct', r.score_pct,
    'correct', (select coalesce(jsonb_object_agg(q ->> 'id', q ->> 'correct'), '{}'::jsonb)
                from jsonb_array_elements(r.questions_snapshot) q));
exception
  when unique_violation then return jsonb_build_object('error', 'exists');
end;
$$;
revoke execute on function public.pta_submit_v2(uuid, text, text, text, text, jsonb, text, text, text, jsonb, jsonb, jsonb, text, text) from public;
grant execute on function public.pta_submit_v2(uuid, text, text, text, text, jsonb, text, text, text, jsonb, jsonb, jsonb, text, text) to anon, authenticated;

commit;

notify pgrst, 'reload schema';

-- Check: should be true, true, 12
select exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'submissions' and column_name = 'company') as company_ready,
       exists (select 1 from pg_proc where proname = 'pta_submit_v2' and pronargs = 14) as submit_v2_ready,
       jsonb_array_length(public.get_session_quiz(null) -> 'questions') as default_quiz_questions;
