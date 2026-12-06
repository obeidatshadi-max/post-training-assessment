-- Post-Training Assessment: live warm-up game (Kahoot-style)
-- Run once in Supabase SQL Editor, AFTER 2026-12-09-journal.sql.
-- Copy it from this file (open in Notepad, Ctrl+A, Ctrl+C), not from a chat window.
-- Everything runs in one transaction: if any step fails, nothing changes.
-- Nothing here touches submissions: game scores are kept apart from the assessment.

begin;

-- ── Tables (admin-only; phones use the functions below) ──
create table public.pta_live_games (
  id            uuid primary key default gen_random_uuid(),
  code          text not null check (code ~ '^\d{6}$'),
  session_id    uuid not null references public.pta_sessions(id) on delete cascade,
  questions     jsonb not null,               -- snapshot incl. correct keys, taken at create
  seconds       int not null check (seconds in (10, 20, 30)),
  state         text not null default 'lobby' check (state in ('lobby', 'question', 'reveal', 'ended')),
  q_index       int not null default -1,
  q_started_at  timestamptz,                  -- get-ready starts here; answers open 3 s later
  created_at    timestamptz not null default now(),
  ended_at      timestamptz
);
create unique index pta_live_games_open_code on public.pta_live_games (code) where state <> 'ended';

create table public.pta_live_players (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.pta_live_games(id) on delete cascade,
  name       text not null,
  token      uuid not null default gen_random_uuid(),   -- secret, returned only to that phone
  joined_at  timestamptz not null default now()
);
create unique index pta_live_players_name on public.pta_live_players (game_id, lower(name));

create table public.pta_live_answers (
  game_id      uuid not null references public.pta_live_games(id) on delete cascade,
  player_id    uuid not null references public.pta_live_players(id) on delete cascade,
  q_index      int not null,
  choice       text not null check (choice in ('a', 'b', 'c', 'd')),
  answered_at  timestamptz not null default now(),
  correct      boolean not null,
  points       int not null,
  primary key (player_id, q_index)
);
create index pta_live_answers_game on public.pta_live_answers (game_id, q_index);

alter table public.pta_live_games   enable row level security;
alter table public.pta_live_players enable row level security;
alter table public.pta_live_answers enable row level security;
create policy pta_live_games_admin   on public.pta_live_games   for all to authenticated using (public.pta_is_admin()) with check (public.pta_is_admin());
create policy pta_live_players_admin on public.pta_live_players for all to authenticated using (public.pta_is_admin()) with check (public.pta_is_admin());
create policy pta_live_answers_admin on public.pta_live_answers for all to authenticated using (public.pta_is_admin()) with check (public.pta_is_admin());

-- ── Helpers ──
create function public.pta_live_require_admin()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(public.pta_is_admin(), false) then raise exception 'not allowed'; end if;
end;
$$;

-- When answers open for the current question (3 s get-ready first)
create function public.pta_live_open_at(g public.pta_live_games)
returns timestamptz language sql immutable as $$ select g.q_started_at + interval '3 seconds' $$;

-- 'ready' or 'question' while a question is open; otherwise the game state
create function public.pta_live_phase(g public.pta_live_games)
returns text language sql stable as $$
  select case when g.state = 'question' and now() < public.pta_live_open_at(g) then 'ready' else g.state end
$$;

create function public.pta_live_seconds_left(g public.pta_live_games)
returns numeric language sql stable as $$
  select greatest(0, round((g.seconds - extract(epoch from now() - public.pta_live_open_at(g)))::numeric, 1))
$$;

create function public.pta_live_ready_left(g public.pta_live_games)
returns numeric language sql stable as $$
  select greatest(0, round(extract(epoch from public.pta_live_open_at(g) - now())::numeric, 1))
$$;

-- Question for phones: text and options only, never the correct key
create function public.pta_live_public_question(g public.pta_live_games)
returns jsonb language sql immutable as $$
  select case when g.q_index >= 0 then jsonb_build_object(
    'en', g.questions -> g.q_index -> 'en', 'ar', g.questions -> g.q_index -> 'ar',
    'options', g.questions -> g.q_index -> 'options') end
$$;

-- Leaderboard: total points per player; ties → earlier join
create function public.pta_live_board(p_game_id uuid)
returns table (player_id uuid, name text, total int, rank int)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, coalesce(sum(a.points), 0)::int,
         (row_number() over (order by coalesce(sum(a.points), 0) desc, p.joined_at))::int
  from public.pta_live_players p
  left join public.pta_live_answers a on a.player_id = p.id
  where p.game_id = p_game_id
  group by p.id
$$;

-- ── Host (admin) ──
create function public.pta_live_create(p_session_id uuid, p_seconds int default 20, p_count int default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_all jsonb; v_qs jsonb; v_code text; v_id uuid; v_n int;
begin
  perform public.pta_live_require_admin();
  v_all := public.pta_session_questions(p_session_id);
  v_n := jsonb_array_length(coalesce(v_all, '[]'::jsonb));
  if v_n = 0 then raise exception 'This quiz has no questions'; end if;

  if p_count is null or p_count >= v_n then
    v_qs := v_all;
  else
    -- random pick, kept in the quiz's order
    select jsonb_agg(q order by ord) into v_qs
    from (select q, ord from jsonb_array_elements(v_all) with ordinality as e(q, ord)
          order by random() limit greatest(p_count, 1)) pick;
  end if;

  -- one open game per quiz
  update public.pta_live_games set state = 'ended', ended_at = now()
  where session_id = p_session_id and state <> 'ended';

  loop
    v_code := lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from public.pta_live_games where code = v_code and state <> 'ended');
  end loop;

  insert into public.pta_live_games (code, session_id, questions, seconds)
  values (v_code, p_session_id, v_qs, case when p_seconds in (10, 20, 30) then p_seconds else 20 end)
  returning id into v_id;
  return jsonb_build_object('game_id', v_id, 'code', v_code);
end;
$$;

create function public.pta_live_host_state(p_game_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  g public.pta_live_games; v_phase text; v_answered int; v_counts jsonb; v_top jsonb;
begin
  perform public.pta_live_require_admin();
  select * into g from public.pta_live_games where id = p_game_id;
  if not found then return jsonb_build_object('error', 'no_game'); end if;
  v_phase := public.pta_live_phase(g);

  select count(*) into v_answered from public.pta_live_answers where game_id = g.id and q_index = g.q_index;
  if g.state = 'reveal' then
    select jsonb_build_object(
      'a', count(*) filter (where choice = 'a'), 'b', count(*) filter (where choice = 'b'),
      'c', count(*) filter (where choice = 'c'), 'd', count(*) filter (where choice = 'd'))
    into v_counts from public.pta_live_answers where game_id = g.id and q_index = g.q_index;
  end if;
  if g.state in ('reveal', 'ended') then
    select coalesce(jsonb_agg(jsonb_build_object('name', b.name, 'total', b.total) order by b.rank), '[]'::jsonb)
    into v_top from public.pta_live_board(g.id) b
    where b.rank <= case when g.state = 'ended' then 3 else 5 end;
  end if;

  return jsonb_build_object(
    'state', g.state, 'phase', v_phase, 'code', g.code,
    'session_name', (select name from public.pta_sessions where id = g.session_id),
    'q_index', g.q_index, 'total', jsonb_array_length(g.questions), 'seconds', g.seconds,
    'seconds_left', case when g.state = 'question' then public.pta_live_seconds_left(g) end,
    'ready_left', case when v_phase = 'ready' then public.pta_live_ready_left(g) end,
    'question', case when g.q_index >= 0 then g.questions -> g.q_index end,
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by joined_at), '[]'::jsonb)
                from public.pta_live_players where game_id = g.id),
    'player_count', (select count(*) from public.pta_live_players where game_id = g.id),
    'answered', v_answered,
    'counts', v_counts,
    'top', coalesce(v_top, '[]'::jsonb));
end;
$$;

-- Moves the game on only if it is still where the host thinks it is (double clicks / two tabs can't skip)
create function public.pta_live_advance(p_game_id uuid, p_from_index int, p_from_state text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  g public.pta_live_games;
begin
  perform public.pta_live_require_admin();
  select * into g from public.pta_live_games where id = p_game_id for update;
  if found and g.q_index = p_from_index and g.state = p_from_state then
    if g.state = 'lobby' then
      update public.pta_live_games set state = 'question', q_index = 0, q_started_at = now() where id = g.id;
    elsif g.state = 'question' then
      update public.pta_live_games set state = 'reveal' where id = g.id;
    elsif g.state = 'reveal' and g.q_index + 1 < jsonb_array_length(g.questions) then
      update public.pta_live_games set state = 'question', q_index = g.q_index + 1, q_started_at = now() where id = g.id;
    elsif g.state = 'reveal' then
      update public.pta_live_games set state = 'ended', ended_at = now() where id = g.id;
    end if;
  end if;
  return public.pta_live_host_state(p_game_id);
end;
$$;

create function public.pta_live_end(p_game_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.pta_live_require_admin();
  update public.pta_live_games set state = 'ended', ended_at = coalesce(ended_at, now())
  where id = p_game_id and state <> 'ended';
  return public.pta_live_host_state(p_game_id);
end;
$$;

-- Host removes a player (e.g. a joke name on the projector); their phone gets 'kicked' on its next poll
create function public.pta_live_kick(p_game_id uuid, p_player_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.pta_live_require_admin();
  delete from public.pta_live_players where id = p_player_id and game_id = p_game_id;
  return public.pta_live_host_state(p_game_id);
end;
$$;

-- ── Players (phones) ──
create function public.pta_live_join(p_code text, p_name text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  g public.pta_live_games; v_name text; v_player public.pta_live_players;
begin
  v_name := left(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'), 40);
  if v_name = '' then return jsonb_build_object('error', 'invalid'); end if;

  select * into g from public.pta_live_games where code = trim(coalesce(p_code, '')) and state <> 'ended';
  if not found then
    if exists (select 1 from public.pta_live_games where code = trim(coalesce(p_code, ''))) then
      return jsonb_build_object('error', 'ended');
    end if;
    return jsonb_build_object('error', 'no_game');
  end if;
  if (select count(*) from public.pta_live_players where game_id = g.id) >= 200 then
    return jsonb_build_object('error', 'full');
  end if;
  if exists (select 1 from public.pta_live_players where game_id = g.id and lower(name) = lower(v_name)) then
    return jsonb_build_object('error', 'name_taken');
  end if;

  insert into public.pta_live_players (game_id, name) values (g.id, v_name) returning * into v_player;
  return jsonb_build_object('player_id', v_player.id, 'token', v_player.token,
    'session_name', (select name from public.pta_sessions where id = g.session_id));
exception
  when unique_violation then return jsonb_build_object('error', 'name_taken');
end;
$$;

create function public.pta_live_state(p_code text, p_player_id uuid, p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  g public.pta_live_games; p public.pta_live_players; v_phase text; v_mine public.pta_live_answers;
  v_board record; v_players int; v_res jsonb;
begin
  select * into p from public.pta_live_players where id = p_player_id and token = p_token;
  if found then select * into g from public.pta_live_games where id = p.game_id and code = trim(coalesce(p_code, '')); end if;
  if p.id is null or g.id is null then return jsonb_build_object('state', 'kicked'); end if;

  v_phase := public.pta_live_phase(g);
  select count(*) into v_players from public.pta_live_players where game_id = g.id;
  v_res := jsonb_build_object('state', v_phase, 'q_index', g.q_index,
                              'total', jsonb_array_length(g.questions), 'players', v_players);

  if v_phase in ('ready', 'question', 'reveal') then
    select * into v_mine from public.pta_live_answers where player_id = p.id and q_index = g.q_index;
    v_res := v_res || jsonb_build_object('question', public.pta_live_public_question(g), 'my_choice', v_mine.choice);
  end if;
  if v_phase = 'ready' then
    v_res := v_res || jsonb_build_object('ready_left', public.pta_live_ready_left(g));
  elsif v_phase = 'question' then
    v_res := v_res || jsonb_build_object('seconds_left', public.pta_live_seconds_left(g));
  end if;
  if v_phase in ('reveal', 'ended') then
    select * into v_board from public.pta_live_board(g.id) b where b.player_id = p.id;
    v_res := v_res || jsonb_build_object('my_total', v_board.total, 'my_rank', v_board.rank);
  end if;
  if v_phase = 'reveal' then
    v_res := v_res || jsonb_build_object('correct', g.questions -> g.q_index ->> 'correct',
                                         'my_points', coalesce(v_mine.points, 0));
  elsif v_phase = 'ended' then
    v_res := v_res || jsonb_build_object('top3', (
      select coalesce(jsonb_agg(jsonb_build_object('name', b.name, 'total', b.total) order by b.rank), '[]'::jsonb)
      from public.pta_live_board(g.id) b where b.rank <= 3));
  end if;
  return v_res;
end;
$$;

create function public.pta_live_answer(p_player_id uuid, p_token uuid, p_q_index int, p_choice text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  p public.pta_live_players; g public.pta_live_games; v_elapsed numeric; v_correct boolean; v_rows int;
begin
  if p_choice is null or p_choice not in ('a', 'b', 'c', 'd') then return jsonb_build_object('error', 'invalid'); end if;
  select * into p from public.pta_live_players where id = p_player_id and token = p_token;
  if not found then return jsonb_build_object('error', 'invalid'); end if;
  select * into g from public.pta_live_games where id = p.game_id;

  v_elapsed := extract(epoch from now() - public.pta_live_open_at(g));
  if g.state <> 'question' or g.q_index <> p_q_index or v_elapsed < 0 or v_elapsed > g.seconds + 1 then
    return jsonb_build_object('error', 'closed');
  end if;

  v_elapsed := least(greatest(v_elapsed, 0), g.seconds);
  v_correct := p_choice = g.questions -> g.q_index ->> 'correct';
  insert into public.pta_live_answers (game_id, player_id, q_index, choice, correct, points)
  values (g.id, p.id, g.q_index, p_choice, v_correct,
          case when v_correct then round(1000 * (1 - v_elapsed / g.seconds / 2))::int else 0 end)
  on conflict (player_id, q_index) do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then return jsonb_build_object('error', 'already'); end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- ── Who may call what ──
-- Supabase grants EXECUTE on new functions straight to anon and authenticated, so revoke from them too
revoke execute on function public.pta_live_require_admin(), public.pta_live_board(uuid),
  public.pta_live_open_at(public.pta_live_games), public.pta_live_phase(public.pta_live_games),
  public.pta_live_seconds_left(public.pta_live_games), public.pta_live_ready_left(public.pta_live_games),
  public.pta_live_public_question(public.pta_live_games),
  public.pta_live_create(uuid, int, int), public.pta_live_host_state(uuid),
  public.pta_live_advance(uuid, int, text), public.pta_live_end(uuid), public.pta_live_kick(uuid, uuid),
  public.pta_live_join(text, text), public.pta_live_state(text, uuid, uuid),
  public.pta_live_answer(uuid, uuid, int, text) from public, anon, authenticated;
grant execute on function public.pta_live_join(text, text), public.pta_live_state(text, uuid, uuid),
  public.pta_live_answer(uuid, uuid, int, text) to anon, authenticated;
grant execute on function public.pta_live_create(uuid, int, int), public.pta_live_host_state(uuid),
  public.pta_live_advance(uuid, int, text), public.pta_live_end(uuid), public.pta_live_kick(uuid, uuid) to authenticated;

commit;

notify pgrst, 'reload schema';

-- Check: should be true, true
select (select count(*) from information_schema.tables where table_schema = 'public'
        and table_name in ('pta_live_games', 'pta_live_players', 'pta_live_answers')) = 3 as live_ready,
       (select count(*) from pg_proc where proname in ('pta_live_create', 'pta_live_host_state', 'pta_live_advance',
        'pta_live_end', 'pta_live_kick', 'pta_live_join', 'pta_live_state', 'pta_live_answer')) = 8 as rpcs_ready;
