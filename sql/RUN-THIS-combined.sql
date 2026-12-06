-- Post-Training Assessment: question bank + sessions
-- Run once in Supabase SQL Editor (project kkhkxjvipamajvawxzpc).
-- Tables are prefixed pta_ because this Supabase project is shared with other apps.
-- Everything runs in one transaction: if any step fails, nothing changes.

begin;

-- ── Admin check (same user id the submissions admin policy already uses) ──
create or replace function public.pta_is_admin()
returns boolean language sql stable as $$
  select auth.uid() = 'ba8d7846-80ea-4992-abf4-684db9b72bb8'::uuid
$$;

-- ── Question bank ──
create table public.pta_questions (
  id          text primary key default ('q_' || replace(gen_random_uuid()::text, '-', '')),
  topic       text not null default 'General',
  en          text not null,
  ar          text not null default '',
  options     jsonb not null,            -- [{key:'a',en,ar}, ... 'd']
  correct     text not null check (correct in ('a','b','c','d')),
  archived    boolean not null default false,  -- "Remove" = archive; past results still need the row
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ── Sessions: each one is its own quiz with its own link (?s=slug) ──
create table public.pta_sessions (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  name          text not null,
  session_date  date,
  question_ids  text[] not null default '{}',   -- ordered
  active        boolean not null default true,
  is_default    boolean not null default false,  -- used when the link has no ?s=
  created_at    timestamptz not null default now()
);
create unique index pta_sessions_one_default on public.pta_sessions (is_default) where is_default;

alter table public.pta_questions enable row level security;
alter table public.pta_sessions  enable row level security;
create policy pta_questions_admin on public.pta_questions for all to authenticated
  using (public.pta_is_admin()) with check (public.pta_is_admin());
create policy pta_sessions_admin on public.pta_sessions for all to authenticated
  using (public.pta_is_admin()) with check (public.pta_is_admin());

-- ── Seed: the current 12 questions keep ids q1..q12 (old answers are keyed by them) ──
insert into public.pta_questions (id, topic, en, ar, options, correct)
select x.id, x.topic, x.en, x.ar, x.options, x.correct
from jsonb_to_recordset($seed$[{"id":"q1","topic":"Selling & Partnership","en":"What do we mean by selling?","ar":"ماذا نقصد بالبيع؟","options":[{"key":"a","en":"Building a long-term relationship","ar":"بناء علاقة طويلة المدى"},{"key":"b","en":"A transaction between two parties","ar":"معاملة تجارية بين طرفين"},{"key":"c","en":"Giving free samples to doctors","ar":"تقديم عينات مجانية للأطباء"},{"key":"d","en":"Presenting product features","ar":"عرض مزايا المنتج"}],"correct":"b","position":1},{"id":"q2","topic":"Selling & Partnership","en":"What do we mean by partnership?","ar":"ماذا نقصد بالشراكة؟","options":[{"key":"a","en":"Selling the most units possible","ar":"بيع أكبر كمية ممكنة من المنتجات"},{"key":"b","en":"A one-time agreement","ar":"اتفاقية لمرة واحدة"},{"key":"c","en":"Discounting products to keep clients","ar":"تخفيض الأسعار للحفاظ على العملاء"},{"key":"d","en":"Equal benefits for both sides over a long time","ar":"منافع متساوية لكلا الطرفين على المدى الطويل"}],"correct":"d","position":2},{"id":"q3","topic":"Selling & Partnership","en":"What does a medical representative sell?","ar":"ماذا يبيع المندوب الطبي؟","options":[{"key":"a","en":"Products and medicines","ar":"المنتجات والأدوية"},{"key":"b","en":"Promotions and discounts","ar":"العروض والتخفيضات"},{"key":"c","en":"Solutions to customer problems","ar":"حلولاً لمشاكل العميل"},{"key":"d","en":"Company reputation","ar":"سمعة الشركة"}],"correct":"c","position":3},{"id":"q4","topic":"Selling & Partnership","en":"How do we gain customer confidence?","ar":"كيف نكسب ثقة العميل؟","options":[{"key":"a","en":"By offering the lowest price","ar":"بتقديم أقل الأسعار"},{"key":"b","en":"By giving more samples","ar":"بإعطاء المزيد من العينات"},{"key":"c","en":"By knowing all product details","ar":"بمعرفة جميع تفاصيل المنتج"},{"key":"d","en":"Through repetition and consistency","ar":"من خلال التكرار والاتساق"}],"correct":"d","position":4},{"id":"q5","topic":"Planning & Objectives","en":"What are the characteristics of a strategic objective?","ar":"ما هي خصائص الهدف الاستراتيجي؟","options":[{"key":"a","en":"Simple, Fast, Flexible, Realistic, Tracked","ar":"بسيط، سريع، مرن، واقعي، قابل للتتبع"},{"key":"b","en":"Specific, Modern, Achievable, Realistic, Transparent","ar":"محدد، حديث، قابل للتحقيق، واقعي، شفاف"},{"key":"c","en":"Strong, Measurable, Active, Reliable, Timed","ar":"قوي، قابل للقياس، نشط، موثوق، محدد بوقت"},{"key":"d","en":"Specific, Measurable, Achievable, Relevant, Time-bound (SMART)","ar":"محدد، قابل للقياس، قابل للتحقيق، ذو صلة، محدد بوقت (SMART)"}],"correct":"d","position":5},{"id":"q6","topic":"Planning & Objectives","en":"What is the most important external data we need to know?","ar":"ما هي أهم البيانات الخارجية التي نحتاج لمعرفتها؟","options":[{"key":"a","en":"Customer needs","ar":"احتياجات العميل"},{"key":"b","en":"Number of patients per doctor","ar":"عدد المرضى لدى الطبيب"},{"key":"c","en":"Competitor information","ar":"معلومات المنافس"},{"key":"d","en":"Social style of the customer","ar":"الأسلوب الاجتماعي للعميل"}],"correct":"c","position":6},{"id":"q7","topic":"Communication","en":"What is the golden rule in impactful communication?","ar":"ما هي القاعدة الذهبية في التواصل المؤثر؟","options":[{"key":"a","en":"Speak clearly and slowly","ar":"التحدث بوضوح وببطء"},{"key":"b","en":"Always smile and be polite","ar":"الابتسام دائماً والتحلي باللباقة"},{"key":"c","en":"Ask many questions","ar":"طرح أسئلة كثيرة"},{"key":"d","en":"Find common things with the other person","ar":"إيجاد أوجه مشتركة مع الشخص الآخر"}],"correct":"d","position":7},{"id":"q8","topic":"Communication","en":"What are the percentages of influence: words, tone, body language?","ar":"ما نسب التأثير: الكلمات، النبرة، لغة الجسد؟","options":[{"key":"a","en":"30%, 30%, 40%","ar":"30%، 30%، 40%"},{"key":"b","en":"20%, 40%, 40%","ar":"20%، 40%، 40%"},{"key":"c","en":"15%, 25%, 60%","ar":"15%، 25%، 60%"},{"key":"d","en":"7%, 38%, 55%","ar":"7%، 38%، 55%"}],"correct":"d","position":8},{"id":"q9","topic":"Communication","en":"How does harmony in communication increase our influence?","ar":"كيف يزيد الانسجام في التواصل من تأثيرنا؟","options":[{"key":"a","en":"By speaking faster and with more energy","ar":"بالتحدث بسرعة أكبر وبطاقة أعلى"},{"key":"b","en":"By repeating key messages three times","ar":"بتكرار الرسائل الرئيسية ثلاث مرات"},{"key":"c","en":"By using formal language and titles","ar":"باستخدام لغة رسمية وألقاب"},{"key":"d","en":"By aligning words, tone, and body language together","ar":"بمواءمة الكلمات والنبرة ولغة الجسد معاً"}],"correct":"d","position":9},{"id":"q10","topic":"Objection Handling","en":"What does an objection from a customer mean?","ar":"ماذا يعني اعتراض العميل؟","options":[{"key":"a","en":"The customer is not interested","ar":"العميل غير مهتم"},{"key":"b","en":"The customer wants a discount","ar":"العميل يريد تخفيضاً"},{"key":"c","en":"The visit has failed","ar":"الزيارة قد فشلت"},{"key":"d","en":"An opportunity to understand and respond","ar":"فرصة للفهم والرد"}],"correct":"d","position":10},{"id":"q11","topic":"Objection Handling","en":"What is the first step to handle an objection?","ar":"ما هي الخطوة الأولى للتعامل مع الاعتراض؟","options":[{"key":"a","en":"Immediately provide more product information","ar":"تقديم معلومات إضافية عن المنتج فوراً"},{"key":"b","en":"Apologize and offer a solution","ar":"الاعتذار وتقديم حل"},{"key":"c","en":"Agree with the customer and move on","ar":"الموافقة مع العميل والمضي قدماً"},{"key":"d","en":"Ask a question to clarify the objection","ar":"طرح سؤال لتوضيح الاعتراض"}],"correct":"d","position":11},{"id":"q12","topic":"Social Styles","en":"Why do you need to know the social style of a customer?","ar":"لماذا تحتاج إلى معرفة الأسلوب الاجتماعي للعميل؟","options":[{"key":"a","en":"To decide how long the visit should be","ar":"لتحديد مدة الزيارة"},{"key":"b","en":"To know what products to bring","ar":"لمعرفة المنتجات التي تحضرها"},{"key":"c","en":"To determine their budget level","ar":"لتحديد مستوى ميزانيتهم"},{"key":"d","en":"To provide effective tailored solutions","ar":"لتقديم حلول فعّالة ومخصصة"}],"correct":"d","position":12}]$seed$::jsonb)
  as x(id text, topic text, en text, ar text, options jsonb, correct text, position int)
order by x.position;

insert into public.pta_sessions (slug, name, question_ids, active, is_default)
values ('sales-communication', 'Sales & Communication Skills',
        array['q1','q2','q3','q4','q5','q6','q7','q8','q9','q10','q11','q12'], true, true);

-- ── Quiz for a session (anon-callable; returns null if link unknown or inactive) ──
create or replace function public.pta_session_questions(p_session_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', q.id, 'topic', q.topic, 'en', q.en, 'ar', q.ar,
           'options', q.options, 'correct', q.correct) order by u.ord), '[]'::jsonb)
  from public.pta_sessions s
  cross join lateral unnest(s.question_ids) with ordinality as u(qid, ord)
  join public.pta_questions q on q.id = u.qid and not q.archived
  where s.id = p_session_id
$$;

create or replace function public.get_session_quiz(p_slug text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', s.id, 'slug', s.slug, 'name', s.name,
                            'session_date', s.session_date,
                            'questions', public.pta_session_questions(s.id))
  from public.pta_sessions s
  where s.active
    and case when coalesce(trim(p_slug), '') = '' then s.is_default
             else s.slug = lower(trim(p_slug)) end
  limit 1
$$;
revoke execute on function public.pta_session_questions(uuid) from public, anon;
grant execute on function public.get_session_quiz(text) to anon, authenticated;

-- ── Submissions: link to session, keep a copy of the questions, score on the server ──
alter table public.submissions
  add column session_id uuid references public.pta_sessions(id),
  add column total int,
  add column questions_snapshot jsonb;

update public.submissions
set session_id = (select id from public.pta_sessions where is_default),
    questions_snapshot = public.pta_session_questions((select id from public.pta_sessions where is_default)),
    total = 12
where session_id is null;

-- One attempt per contact per session (was: one attempt ever, by mobile)
alter table public.submissions drop constraint submissions_mobile_key;
create unique index submissions_session_mobile_uq on public.submissions (session_id, mobile) where mobile is not null;
create unique index submissions_session_email_uq  on public.submissions (session_id, email)  where email  is not null;

-- On insert: fill session (default if missing), snapshot the questions,
-- and compute score server-side so it cannot be faked from the browser.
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
  new.total := jsonb_array_length(new.questions_snapshot);
  select count(*) into v_correct
  from jsonb_array_elements(new.questions_snapshot) q
  where new.answers ->> (q ->> 'id') = q ->> 'correct';
  new.score := v_correct;
  new.score_pct := case when new.total > 0 then round(v_correct * 100.0 / new.total) else 0 end;
  new.auto_flagged := new.score_pct >= 70;
  return new;
end;
$$;
create trigger pta_submission_before_insert before insert on public.submissions
  for each row execute function public.pta_submission_before_insert();

-- Per-session duplicate check (old check_contact_exists left in place)
create or replace function public.check_contact_exists_in_session(p_mobile text, p_email text, p_session_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.submissions
    where session_id = p_session_id
      and ((p_mobile is not null and mobile = p_mobile)
        or (p_email is not null and email = p_email))
  )
$$;
grant execute on function public.check_contact_exists_in_session(text, text, uuid) to anon, authenticated;

commit;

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
