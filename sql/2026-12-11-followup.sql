-- Post-Training Assessment: 30-day follow-up
-- Run once in Supabase SQL Editor, AFTER 2026-12-10-live-game.sql.
-- Copy it from this file (open in Notepad, Ctrl+A, Ctrl+C), not from a chat window.
-- Everything runs in one transaction: if any step fails, nothing changes.

begin;

-- Trainer switch per quiz (separate from "Open" for the end-of-training quiz)
alter table public.pta_sessions add column followup_open boolean not null default false;

-- One follow-up per day-1 submission
create table public.pta_followups (
  id             uuid primary key default gen_random_uuid(),
  submission_id  uuid not null unique references public.submissions(id) on delete cascade,
  session_id     uuid references public.pta_sessions(id) on delete set null,
  created_at     timestamptz not null default now(),
  lang           text not null default 'en',
  skills         jsonb not null default '[]'::jsonb,   -- up to 3 skills written from memory
  skill_tags     jsonb not null default '{}'::jsonb,   -- trainer: {"0": "<topic>" | "none"}
  activities     jsonb not null default '{}'::jsonb,   -- {week, month, quarter}: done | partly | not
  note           text not null default '',
  answers        jsonb not null default '{}'::jsonb,
  confidence     jsonb not null default '{}'::jsonb,
  score          int not null default 0,
  total          int not null default 0,
  score_pct      int not null default 0
);
alter table public.pta_followups enable row level security;
create policy pta_followups_admin on public.pta_followups for all to authenticated
  using (public.pta_is_admin()) with check (public.pta_is_admin());

-- Wrong tries per contact: 5 in one hour lock that contact (stops guessing first names)
create table public.pta_followup_fails (
  session_id uuid not null,
  contact    text not null,
  at         timestamptz not null default now()
);
create index pta_followup_fails_idx on public.pta_followup_fails (session_id, contact, at);
alter table public.pta_followup_fails enable row level security;
-- Trainer may clear a lock (someone else's wrong tries can lock a person out for up to an hour)
create policy pta_followup_fails_admin on public.pta_followup_fails for all to authenticated
  using (public.pta_is_admin()) with check (public.pta_is_admin());

-- First name as compared: lower case, no tashkeel/tatweel, common Arabic (and Kurdish/Persian keyboard)
-- letter variants unified; first word, joined with the next one after Abd / Abu ("عبد الله" = "عبدالله")
create function public.pta_first_name_key(p text)
returns text language sql immutable as $$
  with n as (
    select regexp_split_to_array(
      translate(regexp_replace(regexp_replace(lower(trim(coalesce(p, ''))), '[ً-ْـ]', '', 'g'), '\s+', ' ', 'g'),
                'أإآةىیک', 'اااهييك'), ' ') w)
  select case when w[1] in ('عبد', 'ابو', 'abd', 'abdul', 'abdel', 'abu') and coalesce(w[2], '') <> ''
              then w[1] || w[2] else coalesce(w[1], '') end
  from n
$$;

-- Finds the day-1 submission: quiz link + contact + first name. Null when anything does not match.
create function public.pta_followup_person(p_slug text, p_contact text, p_first_name text)
returns public.submissions language plpgsql volatile security definer set search_path = public as $$
declare
  v_session uuid; v_contact text := lower(trim(coalesce(p_contact, ''))); r public.submissions;
begin
  select id into v_session from public.pta_sessions
  where case when coalesce(trim(p_slug), '') = '' then is_default else slug = lower(trim(p_slug)) end;
  if v_session is null or v_contact = '' or public.pta_first_name_key(p_first_name) = '' then return null; end if;
  -- one lookup per contact at a time, so parallel guesses cannot all pass the count below
  perform pg_advisory_xact_lock(hashtext(v_session::text || '|' || v_contact));
  if (select count(*) from public.pta_followup_fails
      where session_id = v_session and contact = v_contact and at > now() - interval '1 hour') >= 5 then
    raise exception 'pta_locked';
  end if;
  select * into r from public.submissions s
  where s.session_id = v_session
    and (case when position('@' in v_contact) > 0 then lower(s.email) = v_contact else s.mobile = v_contact end)
    and public.pta_first_name_key(s.name) = public.pta_first_name_key(p_first_name)
  order by s.created_at desc limit 1;
  if r.id is null then
    insert into public.pta_followup_fails (session_id, contact) values (v_session, v_contact);
  end if;
  return r;
end;
$$;

create function public.pta_followup_find(p_slug text, p_contact text, p_first_name text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  r public.submissions; v_open boolean;
begin
  select followup_open into v_open from public.pta_sessions
  where case when coalesce(trim(p_slug), '') = '' then is_default else slug = lower(trim(p_slug)) end;
  if v_open is null then return jsonb_build_object('error', 'not_found'); end if;
  if not v_open then return jsonb_build_object('error', 'not_open'); end if;
  begin
    r := public.pta_followup_person(p_slug, p_contact, p_first_name);
  exception when raise_exception then
    if sqlerrm = 'pta_locked' then return jsonb_build_object('error', 'locked'); end if;
    raise;
  end;
  if r.id is null then return jsonb_build_object('error', 'not_found'); end if;
  return jsonb_build_object(
    'name', split_part(regexp_replace(trim(r.name), '\s+', ' ', 'g'), ' ', 1),   -- first name only
    'days_since', floor(extract(epoch from now() - r.created_at) / 86400)::int,
    'already', exists (select 1 from public.pta_followups where submission_id = r.id),
    'goal', nullif(r.journal ->> 'goal', ''),
    'quarter', nullif(r.journal ->> 'quarter', ''),
    'month', nullif(r.journal ->> 'month', ''),
    'week', nullif(r.journal ->> 'week', ''),
    'questions', (select coalesce(jsonb_agg(q - 'correct'), '[]'::jsonb) from jsonb_array_elements(r.questions_snapshot) q));
end;
$$;

create function public.pta_followup_submit(
  p_slug text, p_contact text, p_first_name text,
  p_skills jsonb, p_activities jsonb, p_note text, p_answers jsonb, p_confidence jsonb, p_lang text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  r public.submissions; v_open boolean; v_skills jsonb; v_acts jsonb; v_right jsonb; v_score int; v_total int;
begin
  select followup_open into v_open from public.pta_sessions
  where case when coalesce(trim(p_slug), '') = '' then is_default else slug = lower(trim(p_slug)) end;
  if v_open is null then return jsonb_build_object('error', 'not_found'); end if;
  if not v_open then return jsonb_build_object('error', 'not_open'); end if;
  begin
    r := public.pta_followup_person(p_slug, p_contact, p_first_name);
  exception when raise_exception then
    if sqlerrm = 'pta_locked' then return jsonb_build_object('error', 'locked'); end if;
    raise;
  end;
  if r.id is null then return jsonb_build_object('error', 'not_found'); end if;

  -- skills: trimmed, non-empty, at most 3 of 200 characters
  select coalesce(jsonb_agg(s order by i), '[]'::jsonb) into v_skills from (
    select left(trim(e #>> '{}'), 200) s, i from jsonb_array_elements(
      case when jsonb_typeof(p_skills) = 'array' then p_skills else '[]'::jsonb end) with ordinality as x(e, i)
    where jsonb_typeof(e) = 'string' and trim(e #>> '{}') <> '' order by i limit 3) k;
  -- activities: only week/month/quarter with done | partly | not
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into v_acts
  from jsonb_each_text(case when jsonb_typeof(p_activities) = 'object' then p_activities else '{}'::jsonb end) as a(k, v)
  where k in ('week', 'month', 'quarter') and v in ('done', 'partly', 'not');
  -- score against the questions this person had on day 1
  select coalesce(jsonb_object_agg(q ->> 'id', coalesce(p_answers ->> (q ->> 'id'), '') = q ->> 'correct'), '{}'::jsonb),
         count(*) filter (where coalesce(p_answers ->> (q ->> 'id'), '') = q ->> 'correct'), count(*)
  into v_right, v_score, v_total
  from jsonb_array_elements(r.questions_snapshot) q;

  insert into public.pta_followups (submission_id, session_id, lang, skills, activities, note, answers, confidence, score, total, score_pct)
  values (r.id, r.session_id, case when p_lang = 'ar' then 'ar' else 'en' end, v_skills, v_acts,
          left(coalesce(p_note, ''), 500),
          case when jsonb_typeof(p_answers) = 'object' then p_answers else '{}'::jsonb end,
          case when jsonb_typeof(p_confidence) = 'object' then p_confidence else '{}'::jsonb end,
          v_score, v_total, case when v_total > 0 then round(v_score * 100.0 / v_total)::int else 0 end);
  return jsonb_build_object('score', v_score, 'total', v_total,
    'score_pct', case when v_total > 0 then round(v_score * 100.0 / v_total)::int else 0 end,
    'day1_pct', r.score_pct, 'right', v_right);
exception
  when unique_violation then return jsonb_build_object('error', 'already');
end;
$$;

-- Who may call what (Supabase grants new functions to anon/authenticated directly, so revoke from them too)
revoke execute on function public.pta_first_name_key(text), public.pta_followup_person(text, text, text),
  public.pta_followup_find(text, text, text),
  public.pta_followup_submit(text, text, text, jsonb, jsonb, text, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.pta_followup_find(text, text, text),
  public.pta_followup_submit(text, text, text, jsonb, jsonb, text, jsonb, jsonb, text) to anon, authenticated;

commit;

notify pgrst, 'reload schema';

-- Check: should be true, true
select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'pta_followups') as followup_ready,
       (select count(*) from pg_proc where proname in ('pta_followup_find', 'pta_followup_submit')) = 2 as rpcs_ready;
