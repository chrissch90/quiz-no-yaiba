-- Quiz no Yaiba · Online-Duell
-- Einmal im Supabase-Dashboard unter "SQL Editor" komplett einfügen und "Run" drücken.
-- Keine Anmeldung, keine E-Mail: Jedes Gerät bekommt eine unsichtbare Kennung (id + secret).
-- Liegt im eigenen Bereich (Schema) „qny“ – andere Apps im selben Projekt bleiben unberührt.
-- Die Tabellen sind gesperrt (RLS ohne Regeln); die App spricht nur über die Funktionen unten.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists qny;
revoke all on schema qny from anon, authenticated, public;

create table if not exists qny.players(
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_key text generated always as (lower(name)) stored unique,
  secret text not null,
  avatar jsonb not null default '{}'::jsonb,
  push_token text,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  constraint name_ok check (name ~ '^[A-Za-zÄÖÜäöüß0-9 _-]{3,16}$')
);
create table if not exists qny.friends(
  player uuid not null references qny.players(id) on delete cascade,
  friend uuid not null references qny.players(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(player,friend)
);
create table if not exists qny.duels(
  id uuid primary key default gen_random_uuid(),
  p1 uuid not null references qny.players(id) on delete cascade,
  p2 uuid not null references qny.players(id) on delete cascade,
  rounds jsonb not null default '[{"cat":null,"qs":[],"a1":[],"a2":[]},{"cat":null,"qs":[],"a1":[],"a2":[]},{"cat":null,"qs":[],"a1":[],"a2":[]},{"cat":null,"qs":[],"a1":[],"a2":[]},{"cat":null,"qs":[],"a1":[],"a2":[]},{"cat":null,"qs":[],"a1":[],"a2":[]}]'::jsonb,
  status text not null default 'active' check (status in ('active','done')),
  forfeit smallint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists duels_p1 on qny.duels(p1);
create index if not exists duels_p2 on qny.duels(p2);

alter table qny.players enable row level security;
alter table qny.friends enable row level security;
alter table qny.duels enable row level security;
revoke all on qny.players, qny.friends, qny.duels from anon, authenticated;

-- Wer ist dran? 1 = Herausforderer, 2 = Gegner, 0 = fertig.
-- Runde 1 wählt Spieler 1, Runde 2 Spieler 2 usw.; wer wählt, spielt zuerst, der andere folgt.
create or replace function public.qny_turn(r jsonb) returns int language plpgsql immutable as $$
declare i int; o jsonb; ch int; ot int;
begin
  for i in 0..5 loop
    o := r->i; ch := case when i % 2 = 0 then 1 else 2 end; ot := 3 - ch;
    if o->>'cat' is null then return ch; end if;
    if jsonb_array_length(o->('a'||ch)) < 3 then return ch; end if;
    if jsonb_array_length(o->('a'||ot)) < 3 then return ot; end if;
  end loop;
  return 0;
end $$;

create or replace function public.qny_auth(p_id uuid, p_secret text) returns boolean
language sql stable security definer set search_path = qny, public as $$
  select exists(select 1 from players where id = p_id and secret = p_secret)
$$;

create or replace function public.qny_name_free(p_name text) returns boolean
language sql stable security definer set search_path = qny, public as $$
  select not exists(select 1 from players where name_key = lower(trim(p_name)))
$$;

create or replace function public.qny_register(p_name text, p_avatar jsonb) returns json
language plpgsql security definer set search_path = qny, public, extensions as $$
declare s text := encode(gen_random_bytes(24),'hex'); r qny.players;
begin
  if not qny_name_free(p_name) then raise exception 'name_taken'; end if;
  insert into players(name,secret,avatar) values (trim(p_name), s, coalesce(p_avatar,'{}'::jsonb)) returning * into r;
  return json_build_object('id',r.id,'secret',s,'name',r.name);
end $$;

create or replace function public.qny_profile(p_id uuid, p_secret text, p_avatar jsonb) returns void
language plpgsql security definer set search_path = qny, public as $$
begin
  if not qny_auth(p_id,p_secret) then raise exception 'auth'; end if;
  update players set avatar = coalesce(p_avatar,avatar), last_seen = now() where id = p_id;
end $$;

create or replace function public.qny_set_push(p_id uuid, p_secret text, p_token text) returns void
language plpgsql security definer set search_path = qny, public as $$
begin
  if not qny_auth(p_id,p_secret) then raise exception 'auth'; end if;
  update players set push_token = p_token where id = p_id;
end $$;

create or replace function public.qny_add_friend(p_id uuid, p_secret text, p_name text) returns json
language plpgsql security definer set search_path = qny, public as $$
declare f qny.players;
begin
  if not qny_auth(p_id,p_secret) then raise exception 'auth'; end if;
  select * into f from players where name_key = lower(trim(p_name));
  if f.id is null then raise exception 'not_found'; end if;
  if f.id = p_id then raise exception 'self'; end if;
  insert into friends(player,friend) values (p_id,f.id),(f.id,p_id) on conflict do nothing;
  return json_build_object('id',f.id,'name',f.name);
end $$;

create or replace function public.qny_duel_json(d qny.duels, me uuid) returns json
language sql stable security definer set search_path = qny, public as $$
  select json_build_object(
    'id',d.id,'side',case when d.p1 = me then 1 else 2 end,'rounds',d.rounds,'status',d.status,'forfeit',d.forfeit,
    'turn',qny_turn(d.rounds),'updated_at',d.updated_at,
    'opp',(select json_build_object('id',o.id,'name',o.name,'avatar',o.avatar) from players o where o.id = case when d.p1 = me then d.p2 else d.p1 end))
$$;

-- Alles für die Arena auf einmal: Freunde mit Bilanz und Duelle (beendete der letzten 14 Tage).
create or replace function public.qny_state(p_id uuid, p_secret text) returns json
language plpgsql security definer set search_path = qny, public as $$
declare res json;
begin
  if not qny_auth(p_id,p_secret) then raise exception 'auth'; end if;
  update players set last_seen = now() where id = p_id;
  -- 3 Tage nicht gespielt = Niederlage für den, der dran ist
  update duels set status = 'done', forfeit = qny_turn(rounds), updated_at = now()
   where status = 'active' and updated_at < now() - interval '3 days' and (p1 = p_id or p2 = p_id);
  select json_build_object(
    'friends',coalesce((select json_agg(json_build_object('id',p.id,'name',p.name,'avatar',p.avatar)) from friends f join players p on p.id = f.friend where f.player = p_id),'[]'),
    'duels',coalesce((select json_agg(qny_duel_json(d,p_id) order by d.updated_at desc) from duels d
       where (d.p1 = p_id or d.p2 = p_id) and (d.status = 'active' or d.updated_at > now() - interval '14 days')),'[]'))
  into res;
  return res;
end $$;

create or replace function public.qny_new_duel(p_id uuid, p_secret text, p_opp uuid) returns json
language plpgsql security definer set search_path = qny, public as $$
declare d qny.duels;
begin
  if not qny_auth(p_id,p_secret) then raise exception 'auth'; end if;
  if not exists(select 1 from friends where player = p_id and friend = p_opp) then raise exception 'not_friend'; end if;
  if (select count(*) from duels where status = 'active' and (p1 = p_id or p2 = p_id)) >= 3 then raise exception 'too_many'; end if;
  insert into duels(p1,p2) values (p_id,p_opp) returning * into d;
  return qny_duel_json(d,p_id);
end $$;

-- Eine Runde abgeben: Kategorie + Fragen (nur wer wählt) und die 3 Antworten.
create or replace function public.qny_play(p_id uuid, p_secret text, p_duel uuid, p_round int, p_cat text, p_qs jsonb, p_answers jsonb) returns json
language plpgsql security definer set search_path = qny, public as $$
declare d qny.duels; side int; r jsonb; o jsonb; t int;
begin
  if not qny_auth(p_id,p_secret) then raise exception 'auth'; end if;
  select * into d from duels where id = p_duel for update;
  if d.id is null or (d.p1 <> p_id and d.p2 <> p_id) then raise exception 'not_found'; end if;
  if d.status <> 'active' then raise exception 'finished'; end if;
  side := case when d.p1 = p_id then 1 else 2 end;
  t := qny_turn(d.rounds);
  if t <> side then raise exception 'not_your_turn'; end if;
  r := d.rounds; o := r->p_round;
  if o is null then raise exception 'round'; end if;
  if o->>'cat' is null then
    if p_cat is null or jsonb_array_length(coalesce(p_qs,'[]'::jsonb)) <> 3 then raise exception 'choose'; end if;
    o := jsonb_set(jsonb_set(o,'{cat}',to_jsonb(p_cat)),'{qs}',p_qs);
  end if;
  if jsonb_array_length(o->('a'||side)) >= 3 then raise exception 'already'; end if;
  if jsonb_array_length(coalesce(p_answers,'[]'::jsonb)) <> 3 then raise exception 'answers'; end if;
  o := jsonb_set(o,array['a'||side],p_answers);
  r := jsonb_set(r,array[p_round::text],o);
  update duels set rounds = r, updated_at = now(), status = case when qny_turn(r) = 0 then 'done' else 'active' end
   where id = p_duel returning * into d;
  return qny_duel_json(d,p_id);
end $$;

grant execute on function public.qny_name_free(text), public.qny_register(text,jsonb), public.qny_profile(uuid,text,jsonb),
  public.qny_set_push(uuid,text,text), public.qny_add_friend(uuid,text,text), public.qny_state(uuid,text),
  public.qny_new_duel(uuid,text,uuid), public.qny_play(uuid,text,uuid,int,text,jsonb,jsonb) to anon;
revoke execute on function public.qny_auth(uuid,text), public.qny_duel_json(qny.duels,uuid) from anon, authenticated, public;
