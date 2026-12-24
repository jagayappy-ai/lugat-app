export const SCHEMA = `
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null check (username ~ '^[a-z0-9_.]{3,20}$'),
  pass_hash text not null,
  role text not null default 'user' check (role in ('user','admin')),
  blocked boolean not null default false,
  rating int not null default 1000,
  daily_goal int not null default 20 check (daily_goal between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users on delete cascade,
  name text not null check (length(name) between 1 and 80),
  src text not null check (length(src) <= 8),
  tgt text not null check (length(tgt) <= 8),
  created_at timestamptz not null default now()
);
create index if not exists decks_owner on decks(owner_id);

create table if not exists words (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references decks on delete cascade,
  owner_id uuid not null references users on delete cascade,
  term text not null check (length(term) between 1 and 200),
  meaning text not null check (length(meaning) between 1 and 300),
  box int not null default 0,
  correct int not null default 0,
  wrong int not null default 0,
  last_seen timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists words_unique_term on words(deck_id, lower(term));
create index if not exists words_owner on words(owner_id);

create table if not exists activity (
  user_id uuid not null references users on delete cascade,
  day date not null,
  answers int not null default 0,
  correct int not null default 0,
  primary key (user_id, day)
);

create table if not exists battles (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  host uuid not null references users on delete cascade,
  guest uuid references users on delete cascade,
  status text not null default 'waiting' check (status in ('waiting','playing','done','aborted')),
  host_score int not null default 0,
  guest_score int not null default 0,
  winner uuid,
  created_at timestamptz not null default now()
);
create index if not exists battles_host on battles(host);
create index if not exists battles_guest on battles(guest);

alter table decks add column if not exists share_code text unique;

alter table battles add column if not exists host_deck uuid;
alter table battles add column if not exists guest_deck uuid;
alter table battles add column if not exists questions jsonb not null default '[]';
alter table battles add column if not exists idx int not null default 0;
alter table battles add column if not exists round_start timestamptz;
alter table battles add column if not exists rematch text;
create index if not exists battles_code on battles(code);

create table if not exists battle_answers (
  battle_id uuid not null references battles on delete cascade,
  idx int not null,
  user_id uuid not null references users on delete cascade,
  choice text,
  ok boolean not null,
  pts int not null,
  at timestamptz not null default now(),
  primary key (battle_id, idx, user_id)
);

-- Supabase public jadvallarni ochiq kalit orqali ham berishi mumkin. RLS yoqilgan va
-- qoida yo'q: faqat backend (jadval egasi) o'qiydi va yozadi.
do $$
declare t text;
begin
  foreach t in array array['users','decks','words','activity','battles','battle_answers'] loop
    if not (select relrowsecurity from pg_class where oid = t::regclass) then
      execute format('alter table %I enable row level security', t);
    end if;
  end loop;
end $$;
`
