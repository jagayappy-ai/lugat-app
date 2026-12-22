-- Lug'at: schema, RLS, server-side scoring, realtime battle
create extension if not exists pgcrypto;

-- ---------- tables ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_.]{3,20}$'),
  role text not null default 'user' check (role in ('user','admin')),
  blocked boolean not null default false,
  rating int not null default 1000,
  daily_goal int not null default 20 check (daily_goal between 1 and 500),
  created_at timestamptz not null default now()
);

create table public.decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles on delete cascade,
  name text not null check (length(name) between 1 and 80),
  src text not null check (length(src) <= 8),
  tgt text not null check (length(tgt) <= 8),
  created_at timestamptz not null default now()
);
create index on public.decks(owner_id);

create table public.words (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.decks on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles on delete cascade,
  term text not null check (length(btrim(term)) between 1 and 200),
  meaning text not null check (length(btrim(meaning)) between 1 and 300),
  box int not null default 0,
  correct int not null default 0,
  wrong int not null default 0,
  last_seen timestamptz,
  created_at timestamptz not null default now()
);
create unique index words_unique_term on public.words(deck_id, lower(btrim(term)));
create index on public.words(owner_id);

create table public.activity (
  user_id uuid references public.profiles on delete cascade,
  day date not null default current_date,
  answers int not null default 0,
  correct int not null default 0,
  primary key (user_id, day)
);

create table public.battles (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  host uuid not null references public.profiles on delete cascade,
  guest uuid references public.profiles on delete cascade,
  host_deck uuid references public.decks on delete set null,
  guest_deck uuid references public.decks on delete set null,
  status text not null default 'waiting' check (status in ('waiting','playing','done')),
  current int not null default 0,
  total int not null default 0,
  round_started timestamptz,
  host_score int not null default 0,
  guest_score int not null default 0,
  winner uuid,
  rematch text,
  created_at timestamptz not null default now()
);

create table public.battle_questions (
  battle_id uuid references public.battles on delete cascade,
  idx int,
  word_id uuid,
  owner uuid,
  term text not null,
  options text[] not null,
  answer text not null,
  primary key (battle_id, idx)
);

create table public.battle_answers (
  battle_id uuid references public.battles on delete cascade,
  idx int,
  user_id uuid references public.profiles on delete cascade,
  choice text,
  correct boolean not null,
  points int not null,
  at timestamptz not null default now(),
  primary key (battle_id, idx, user_id)
);

-- ---------- helpers ----------
create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and not blocked)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and not blocked)
$$;

create or replace function public.norm(t text) returns text
language sql immutable as $$
  select btrim(regexp_replace(regexp_replace(lower(coalesce(t,'')), '[.,!?;:''"`’()«»]', '', 'g'), '\s+', ' ', 'g'))
$$;

create or replace function public.answer_ok(input text, target text) returns boolean
language sql immutable as $$
  select norm(input) <> '' and exists (
    select 1 from unnest(regexp_split_to_array(target, '[,;/]')) x where norm(x) = norm(input))
$$;

-- new auth user -> profile (role is always 'user'; admin is granted manually)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, username)
  values (new.id, lower(coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1))));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.decks enable row level security;
alter table public.words enable row level security;
alter table public.activity enable row level security;
alter table public.battles enable row level security;
alter table public.battle_questions enable row level security;
alter table public.battle_answers enable row level security;

create policy "profiles read" on public.profiles for select to authenticated using (id = auth.uid() or is_active());
create policy "profiles self update" on public.profiles for update to authenticated using (id = auth.uid() and is_active());

create policy "decks read" on public.decks for select to authenticated using ((owner_id = auth.uid() and is_active()) or is_admin());
create policy "decks insert" on public.decks for insert to authenticated with check (owner_id = auth.uid() and is_active());
create policy "decks update" on public.decks for update to authenticated using (owner_id = auth.uid() and is_active());
create policy "decks delete" on public.decks for delete to authenticated using ((owner_id = auth.uid() and is_active()) or is_admin());

create policy "words read" on public.words for select to authenticated using ((owner_id = auth.uid() and is_active()) or is_admin());
create policy "words insert" on public.words for insert to authenticated with check (
  owner_id = auth.uid() and is_active() and exists (select 1 from decks d where d.id = deck_id and d.owner_id = auth.uid()));
create policy "words update" on public.words for update to authenticated using (owner_id = auth.uid() and is_active());
create policy "words delete" on public.words for delete to authenticated using ((owner_id = auth.uid() and is_active()) or is_admin());

create policy "activity read" on public.activity for select to authenticated using ((user_id = auth.uid() and is_active()) or is_admin());
create policy "battles read" on public.battles for select to authenticated using (((auth.uid() in (host, guest)) and is_active()) or is_admin());
create policy "answers read" on public.battle_answers for select to authenticated using (
  is_active() and exists (select 1 from battles b where b.id = battle_id and auth.uid() in (b.host, b.guest)));
-- battle_questions: no policy -> only reachable through functions

-- column-level privileges: clients can never write role/blocked/rating/scores
revoke all on all tables in schema public from anon;
revoke insert, update on public.profiles from authenticated;
grant update (daily_goal) on public.profiles to authenticated;
revoke insert, update on public.decks from authenticated;
grant insert (name, src, tgt) on public.decks to authenticated;
grant update (name, src, tgt) on public.decks to authenticated;
revoke insert, update on public.words from authenticated;
grant insert (deck_id, term, meaning) on public.words to authenticated;
grant update (term, meaning) on public.words to authenticated;
revoke insert, update, delete on public.activity, public.battles, public.battle_answers, public.battle_questions from authenticated;

-- ---------- practice: answers checked on the server ----------
create or replace function public._bump(p_word uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_word is not null then
    update words set last_seen = now(),
      correct = correct + (case when p_ok then 1 else 0 end),
      wrong = wrong + (case when p_ok then 0 else 1 end),
      box = case when p_ok then least(5, box + 1) else greatest(0, box - 2) end
    where id = p_word and owner_id = auth.uid();
  end if;
  insert into activity (user_id, day, answers, correct) values (auth.uid(), current_date, 1, case when p_ok then 1 else 0 end)
  on conflict (user_id, day) do update set answers = activity.answers + 1, correct = activity.correct + excluded.correct;
end $$;
revoke execute on function public._bump from public, anon, authenticated;

create or replace function public.practice_answer(p_word uuid, p_mode text, p_answer text default null, p_known boolean default null)
returns json language plpgsql security definer set search_path = public as $$
declare w words; ok boolean; target text;
begin
  if not is_active() then raise exception 'blocked'; end if;
  select * into w from words where id = p_word and owner_id = auth.uid();
  if not found then raise exception 'not found'; end if;
  target := case when p_mode = 'listen' then w.term else w.meaning end;
  ok := case p_mode
    when 'cards' then coalesce(p_known, false)
    when 'choice' then norm(p_answer) = norm(w.meaning)
    when 'match' then norm(p_answer) = norm(w.meaning)
    else answer_ok(p_answer, target) end;
  perform _bump(p_word, ok);
  return json_build_object('ok', ok, 'answer', target);
end $$;

-- ---------- admin ----------
create or replace function public.admin_stats() returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  return json_build_object('users', (select count(*) from profiles), 'words', (select count(*) from words),
    'decks', (select count(*) from decks), 'battles', (select count(*) from battles where status = 'done'));
end $$;

create or replace function public.admin_set_blocked(p_user uuid, p_blocked boolean) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if exists (select 1 from profiles where id = p_user and role = 'admin') then raise exception 'cannot block admin'; end if;
  update profiles set blocked = p_blocked where id = p_user;
  update auth.users set banned_until = case when p_blocked then 'infinity'::timestamptz else null end where id = p_user;
  if p_blocked then delete from auth.sessions where user_id = p_user; end if;
end $$;

-- ---------- leaderboard ----------
create or replace function public.leaderboard() returns table (id uuid, username text, rating int, wins bigint, games bigint)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.rating,
    (select count(*) from battles b where b.status = 'done' and b.winner = p.id),
    (select count(*) from battles b where b.status = 'done' and p.id in (b.host, b.guest))
  from profiles p where not p.blocked and is_active()
  order by p.rating desc limit 100
$$;

-- ---------- battle ----------
create or replace function public._deck_ok(p_deck uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from decks d where d.id = p_deck and d.owner_id = auth.uid())
     and (select count(*) from words where deck_id = p_deck) >= 4
$$;

create or replace function public.create_battle(p_deck uuid) returns battles
language plpgsql security definer set search_path = public as $$
declare b battles;
begin
  if not is_active() then raise exception 'blocked'; end if;
  if not _deck_ok(p_deck) then raise exception 'Kamida 4 so''zli lug''at kerak'; end if;
  delete from battles where host = auth.uid() and status = 'waiting';
  insert into battles (code, host, host_deck)
  values (upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 6)), auth.uid(), p_deck) returning * into b;
  return b;
end $$;

create or replace function public.cancel_battle(p_id uuid) returns void
language sql security definer set search_path = public as $$
  delete from battles where id = p_id and host = auth.uid() and status = 'waiting'
$$;

create or replace function public._add_questions(p_battle uuid, p_deck uuid, p_n int) returns void
language plpgsql security definer set search_path = public as $$
declare r record; opts text[];
begin
  for r in select w.* from words w where w.deck_id = p_deck
           order by (6 - w.box) * (6 - w.box) + w.wrong * 2 + random() * 12 desc limit p_n loop
    select array_agg(m) into opts from (
      select m from (select distinct x.meaning m from words x where x.deck_id = p_deck and norm(x.meaning) <> norm(r.meaning)) d
      order by random() limit 3) t;
    opts := coalesce(opts, '{}') || r.meaning;
    select array_agg(o order by random()) into opts from unnest(opts) o;
    insert into battle_questions (battle_id, idx, word_id, owner, term, answer, options)
    values (p_battle, -1 - (select count(*) from battle_questions where battle_id = p_battle), r.id, r.owner_id, r.term, r.meaning, opts);
  end loop;
end $$;

create or replace function public.join_battle(p_code text, p_deck uuid) returns battles
language plpgsql security definer set search_path = public as $$
declare b battles; n int;
begin
  if not is_active() then raise exception 'blocked'; end if;
  if not _deck_ok(p_deck) then raise exception 'Kamida 4 so''zli lug''at kerak'; end if;
  select * into b from battles where code = upper(btrim(p_code)) for update;
  if not found or b.status <> 'waiting' then raise exception 'O''yin topilmadi yoki boshlangan'; end if;
  if b.host = auth.uid() then raise exception 'O''z o''yiningizga qo''shila olmaysiz'; end if;
  if b.host_deck is null then raise exception 'Raqib lug''ati o''chirilgan'; end if;
  -- equal share from each deck
  n := least(5, (select count(*) from words where deck_id = b.host_deck), (select count(*) from words where deck_id = p_deck));
  perform _add_questions(b.id, b.host_deck, n);
  perform _add_questions(b.id, p_deck, n);
  -- shuffle into 0..2n-1
  update battle_questions q set idx = s.rn - 1
  from (select idx, row_number() over (order by random()) rn from battle_questions where battle_id = b.id) s
  where q.battle_id = b.id and q.idx = s.idx;
  update battles set guest = auth.uid(), guest_deck = p_deck, status = 'playing', current = 0, total = 2 * n,
    round_started = now() + interval '3 seconds'
  where id = b.id returning * into b;
  return b;
end $$;

create or replace function public._advance(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b battles; w uuid; l uuid;
begin
  select * into b from battles where id = p_id;
  if b.current + 1 < b.total then
    update battles set current = current + 1, round_started = now() + interval '1500 milliseconds' where id = p_id;
    return;
  end if;
  w := case when b.host_score > b.guest_score then b.host when b.guest_score > b.host_score then b.guest end;
  update battles set status = 'done', current = b.total, winner = w where id = p_id;
  if w is not null then
    l := case when w = b.host then b.guest else b.host end;
    update profiles set rating = rating + 16 where id = w;
    update profiles set rating = greatest(0, rating - 12) where id = l;
  end if;
end $$;
revoke execute on function public._advance, public._add_questions from public, anon, authenticated;

create or replace function public.battle_state(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare b battles; q battle_questions; me_host boolean;
begin
  select * into b from battles where id = p_id;
  if not found or not is_active() or auth.uid() not in (b.host, coalesce(b.guest, b.host)) then raise exception 'forbidden'; end if;
  me_host := b.host = auth.uid();
  select * into q from battle_questions where battle_id = p_id and idx = b.current;
  return json_build_object(
    'id', b.id, 'code', b.code, 'status', b.status, 'idx', b.current, 'total', b.total, 'rematch', b.rematch,
    'my', case when me_host then b.host_score else b.guest_score end,
    'opp', case when me_host then b.guest_score else b.host_score end,
    'opponent', (select username from profiles where id = case when me_host then b.guest else b.host end),
    'won', case when b.status <> 'done' then null when b.winner is null then null else b.winner = auth.uid() end,
    'remaining_ms', case when b.round_started is null then null else greatest(0, extract(epoch from (b.round_started + interval '10 seconds' - now())) * 1000)::int end,
    'starts_in_ms', case when b.round_started is null then 0 else greatest(0, extract(epoch from (b.round_started - now())) * 1000)::int end,
    'term', case when b.status = 'playing' then q.term end,
    'options', case when b.status = 'playing' then q.options end,
    'mine', q.owner = auth.uid(),
    'answered', exists (select 1 from battle_answers a where a.battle_id = p_id and a.idx = b.current and a.user_id = auth.uid()),
    'opp_answered', exists (select 1 from battle_answers a where a.battle_id = p_id and a.idx = b.current and a.user_id <> auth.uid())
  );
end $$;

create or replace function public.battle_answer(p_id uuid, p_idx int, p_choice text) returns json
language plpgsql security definer set search_path = public as $$
declare b battles; q battle_questions; ok boolean; pts int; left_ms numeric;
begin
  if not is_active() then raise exception 'blocked'; end if;
  select * into b from battles where id = p_id for update;
  if b.status <> 'playing' or auth.uid() not in (b.host, b.guest) then raise exception 'forbidden'; end if;
  select * into q from battle_questions where battle_id = p_id and idx = p_idx;
  if p_idx <> b.current or exists (select 1 from battle_answers where battle_id = p_id and idx = p_idx and user_id = auth.uid()) then
    return json_build_object('ok', false, 'answer', q.answer, 'late', true);
  end if;
  left_ms := extract(epoch from (b.round_started + interval '10 seconds' - now())) * 1000;
  if now() < b.round_started or left_ms < -500 then
    ok := false; pts := 0;
  else
    ok := p_choice is not null and norm(p_choice) = norm(q.answer);
    pts := case when ok then 100 + greatest(0, floor(left_ms / 100))::int else 0 end;
  end if;
  insert into battle_answers (battle_id, idx, user_id, choice, correct, points) values (p_id, p_idx, auth.uid(), p_choice, ok, pts);
  if b.host = auth.uid() then update battles set host_score = host_score + pts where id = p_id;
  else update battles set guest_score = guest_score + pts where id = p_id; end if;
  if q.owner = auth.uid() then perform _bump(q.word_id, ok); end if;
  if (select count(*) from battle_answers where battle_id = p_id and idx = p_idx) >= 2 then perform _advance(p_id); end if;
  return json_build_object('ok', ok, 'answer', q.answer);
end $$;

-- called by clients when the round timer runs out; server decides
create or replace function public.battle_tick(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b battles;
begin
  select * into b from battles where id = p_id for update;
  if b.status = 'playing' and auth.uid() in (b.host, b.guest) and now() >= b.round_started + interval '10 seconds' then
    perform _advance(p_id);
  end if;
end $$;

create or replace function public.battle_review(p_id uuid) returns table (idx int, term text, answer text, choice text, correct boolean)
language sql stable security definer set search_path = public as $$
  select q.idx, q.term, q.answer, a.choice, coalesce(a.correct, false)
  from battles b join battle_questions q on q.battle_id = b.id
  left join battle_answers a on a.battle_id = b.id and a.idx = q.idx and a.user_id = auth.uid()
  where b.id = p_id and b.status = 'done' and auth.uid() in (b.host, b.guest)
  order by q.idx
$$;

create or replace function public.battle_rematch(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare b battles; nb battles; my_deck uuid;
begin
  select * into b from battles where id = p_id for update;
  if b.status <> 'done' or auth.uid() not in (b.host, b.guest) then raise exception 'forbidden'; end if;
  my_deck := case when b.host = auth.uid() then b.host_deck else b.guest_deck end;
  if b.rematch is not null then
    select * into nb from battles where code = b.rematch;
    if nb.host <> auth.uid() and nb.status = 'waiting' then
      nb := join_battle(b.rematch, my_deck);
      return json_build_object('id', nb.id, 'joined', true);
    end if;
    return json_build_object('id', nb.id, 'joined', false);
  end if;
  nb := create_battle(my_deck);
  update battles set rematch = nb.code where id = p_id;
  return json_build_object('id', nb.id, 'joined', false);
end $$;

create or replace function public.username_taken(p_username text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where username = lower(btrim(p_username)))
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
revoke execute on function public._bump, public._advance, public._add_questions from authenticated;
grant execute on function public.username_taken to anon;

-- realtime
alter publication supabase_realtime add table public.battles, public.battle_answers;
