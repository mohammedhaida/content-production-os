-- Every client keeps one colour everywhere in the app. The app maps this number to its palette.
alter table clients add column color smallint not null default 0;
update clients c set color = x.n from (select id, (row_number() over (partition by agency_id order by created_at, id) - 1) % 10 as n from clients) x where x.id = c.id;

create or replace function pick_client_color() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.color := coalesce((select color + 1 from public.clients where agency_id = new.agency_id order by created_at desc, id desc limit 1), 0) % 10;
  return new;
end $$;
revoke execute on function pick_client_color() from public, anon, authenticated;
create trigger pick_color before insert on clients for each row execute function pick_client_color();
