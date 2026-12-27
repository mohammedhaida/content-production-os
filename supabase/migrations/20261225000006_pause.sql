-- Lets demo data and imports be added without sending contracts, invoices or emails: while an agency is
-- paused, no events are recorded.
alter table agencies add column automations_paused boolean not null default false;

create or replace function skip_when_paused() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select automations_paused from public.agencies where id = new.agency_id) then return null; end if;
  return new;
end $$;
revoke execute on function skip_when_paused() from public, anon, authenticated;
create trigger skip_when_paused before insert on events for each row execute function skip_when_paused();
