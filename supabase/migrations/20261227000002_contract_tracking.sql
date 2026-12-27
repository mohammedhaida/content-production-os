-- Contracts go out with our own email and page, so every email open and every visit has a date.
alter table contracts
  add column view_token text unique not null default encode(gen_random_bytes(24), 'hex'),
  add column body text,            -- the full text as it was sent; later template changes don't touch it
  add column sent_to text,
  add column decline_reason text;

create table contract_events (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  contract_id uuid not null,
  kind text not null check (kind in ('created','sent','reminder','email_opened','viewed','sign_started','signed','declined','cancelled')),
  detail text,
  at timestamptz not null default now(),
  foreign key (agency_id, contract_id) references contracts (agency_id, id) on delete cascade
);
create index on contract_events (contract_id, at);

create or replace function log_contract() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.contract_events (agency_id, contract_id, kind, at) values (new.agency_id, new.id, 'created', new.created_at);
  end if;
  if new.status <> 'Preparing' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    insert into public.contract_events (agency_id, contract_id, kind, detail, at) values (new.agency_id, new.id, lower(new.status),
      case new.status when 'Sent' then new.sent_to when 'Signed' then new.signer_name when 'Declined' then new.decline_reason end,
      coalesce(case new.status when 'Sent' then new.sent_at when 'Signed' then new.signed_at end, now()));
  end if;
  return new;
end $$;
create trigger log_contract after insert or update of status on contracts for each row execute function log_contract();

-- contracts from before this change
insert into contract_events (agency_id, contract_id, kind, at) select agency_id, id, 'created', least(created_at, sent_at, signed_at) from contracts;
insert into contract_events (agency_id, contract_id, kind, at) select agency_id, id, 'sent', sent_at from contracts where sent_at is not null;
insert into contract_events (agency_id, contract_id, kind, detail, at) select agency_id, id, 'signed', signer_name, signed_at from contracts where signed_at is not null;

-- What the team is told about, one row per person.
create table notices (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  member_id uuid not null,
  event_id uuid not null references events on delete cascade,
  title text not null,
  detail text,
  link text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (member_id, event_id),
  foreign key (agency_id, member_id) references members (agency_id, id) on delete cascade
);
create index on notices (member_id, created_at desc);

alter table contract_events enable row level security;
alter table notices enable row level security;
revoke all on contract_events, notices from anon, authenticated;
grant all on contract_events, notices to service_role;
grant select on contract_events to authenticated;
create policy member_read on contract_events for select to authenticated using (public.has_role(agency_id));
revoke execute on function log_contract() from public, anon, authenticated;

-- the same as before, except that the contract's private link and text stay out of events and webhooks
create or replace function emit_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  n jsonb := to_jsonb(new) - array['onboarding_token','sandbox_token','signing_url','view_token','body'];
  old_state text := case when tg_op = 'UPDATE' then coalesce(to_jsonb(old)->>'stage', to_jsonb(old)->>'status') end;
  new_state text := coalesce(n->>'stage', n->>'status');
  kinds text[] := '{}';
  k text;
  cid uuid := case when tg_table_name = 'clients' then new.id else (n->>'client_id')::uuid end;
begin
  if tg_op = 'UPDATE' and old_state is not distinct from new_state then return new; end if;

  if tg_table_name = 'clients' then
    if tg_op = 'INSERT' then kinds := array['lead.created']; else kinds := array['client.stage_changed']; end if;
    if new_state = 'Closed - Active Client' then kinds := kinds || 'client.activated'::text; end if;
  elsif tg_table_name = 'meetings' then
    kinds := case new_state when 'Scheduled' then array['meeting.booked'] when 'Cancelled' then array['meeting.cancelled'] else '{}' end;
  elsif tg_table_name = 'contracts' then
    kinds := array['contract.' || case new_state when 'Preparing' then 'requested' else lower(new_state) end];
  elsif tg_table_name = 'invoices' then
    kinds := array['invoice.' || case new_state when 'Preparing' then 'requested' else lower(new_state) end];
  elsif tg_table_name = 'onboarding_submissions' then
    kinds := array['onboarding.submitted'];
  elsif tg_table_name = 'content_items' then
    kinds := case new_state
      when 'Idea' then case when tg_op = 'INSERT' then array['content.created'] else '{}' end
      when 'In Production' then array['content.in_production']
      when 'Revisions' then array['content.changes_requested']
      when 'Ready for Client Review' then array['content.ready_for_review']
      when 'Client Approved' then array['content.approved']
      when 'Scheduled' then array['content.scheduled']
      when 'Published' then array['content.published']
      when 'Declined' then array['content.declined'] else '{}' end;
  end if;

  foreach k in array kinds loop
    insert into public.events (agency_id, client_id, entity_id, type, payload)
    values (new.agency_id, cid, new.id, k,
      jsonb_strip_nulls(jsonb_build_object('previous_status', old_state, 'status', new_state, 'record', n)));
  end loop;
  return new;
end $$;
