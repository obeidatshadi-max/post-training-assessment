-- Post-Training Assessment: hardening (run AFTER 2026-12-06-question-bank-sessions.sql)
-- 1. The quiz no longer sends correct answers to the browser.
-- 2. Submitting goes through pta_submit(), which scores on the server and only
--    then returns the answer key so the participant sees their results.
-- 3. Only the database itself can call pta_session_questions (not anon/authenticated).

begin;

revoke execute on function public.pta_session_questions(uuid) from public, anon, authenticated;

-- Quiz for participants: same as before but WITHOUT the "correct" field.
create or replace function public.get_session_quiz(p_slug text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', s.id, 'slug', s.slug, 'name', s.name, 'session_date', s.session_date,
    'questions', (select coalesce(jsonb_agg(q - 'correct'), '[]'::jsonb)
                  from jsonb_array_elements(public.pta_session_questions(s.id)) q))
  from public.pta_sessions s
  where s.active
    and case when coalesce(trim(p_slug), '') = '' then s.is_default
             else s.slug = lower(trim(p_slug)) end
  limit 1
$$;

-- Submit: insert (trigger scores it), then return score + answer key.
create or replace function public.pta_submit(
  p_session_id uuid, p_name text, p_mobile text, p_email text, p_lang text,
  p_answers jsonb, p_open_q1 text, p_open_q2 text, p_open_q3 text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.submissions;
begin
  if coalesce(trim(p_name), '') = '' or (p_mobile is null and p_email is null) then
    return jsonb_build_object('error', 'invalid');
  end if;
  insert into public.submissions (session_id, name, mobile, email, lang, answers, open_q1, open_q2, open_q3)
  values (p_session_id, left(trim(p_name), 200), p_mobile, p_email, coalesce(p_lang, 'en'),
          coalesce(p_answers, '{}'::jsonb), left(coalesce(p_open_q1, ''), 4000),
          left(coalesce(p_open_q2, ''), 4000), left(coalesce(p_open_q3, ''), 4000))
  returning * into r;
  return jsonb_build_object(
    'score', r.score, 'total', r.total, 'score_pct', r.score_pct,
    'correct', (select coalesce(jsonb_object_agg(q ->> 'id', q ->> 'correct'), '{}'::jsonb)
                from jsonb_array_elements(r.questions_snapshot) q));
exception
  when unique_violation then return jsonb_build_object('error', 'exists');
end;
$$;
revoke execute on function public.pta_submit(uuid, text, text, text, text, jsonb, text, text, text) from public;
grant execute on function public.pta_submit(uuid, text, text, text, text, jsonb, text, text, text) to anon, authenticated;

commit;

-- Check: should be 12 and false (no answer key in the quiz)
select jsonb_array_length(public.get_session_quiz(null) -> 'questions') as default_quiz_questions,
       (public.get_session_quiz(null) -> 'questions' -> 0) ? 'correct' as answers_exposed;
