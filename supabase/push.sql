-- Quiz no Yaiba · Push-Auslöser: ruft die Funktion qny-push auf, wenn der Zug wechselt oder ein Duell endet.
create extension if not exists pg_net with schema extensions;

create or replace function public.qny_push_info(p_duel uuid) returns json
language sql stable security definer set search_path = qny, public as $$
  select json_build_object(
    'duel',(select json_build_object('id',d.id,'p1',d.p1,'p2',d.p2,'rounds',d.rounds,'status',d.status,'forfeit',d.forfeit,'updated_at',d.updated_at) from duels d where d.id = p_duel),
    'players',(select json_agg(json_build_object('id',p.id,'name',p.name,'push_token',p.push_token)) from players p join duels d on p.id in (d.p1,d.p2) where d.id = p_duel))
$$;
revoke execute on function public.qny_push_info(uuid) from public, anon, authenticated;
grant execute on function public.qny_push_info(uuid) to service_role;

create or replace function qny.notify_turn() returns trigger
language plpgsql security definer set search_path = qny, public, extensions as $$
begin
  if (new.status = 'done' and old.status <> 'done') or (new.status = 'active' and public.qny_turn(new.rounds) <> public.qny_turn(old.rounds)) then
    perform net.http_post(
      url := 'https://mfoazbvojuiuluiopghw.supabase.co/functions/v1/qny-push',
      headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1mb2F6YnZvanVpdWx1aW9wZ2h3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2MjA5NjEsImV4cCI6MjExMzE5Njk2MX0.vQGzCRTsY8h0O_Fn_OJEdEJpMxazYWQfeBik2jhlwDI'),
      body := jsonb_build_object('duel', new.id));
  end if;
  return new;
end $$;
drop trigger if exists qny_duels_push on qny.duels;
create trigger qny_duels_push after update on qny.duels for each row execute function qny.notify_turn();
