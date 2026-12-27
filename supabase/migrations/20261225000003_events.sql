-- Events are written by triggers, so a change and its event always commit together.

create or replace function emit_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  n jsonb := to_jsonb(new) - array['onboarding_token','sandbox_token','signing_url'];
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

create trigger emit after insert or update on clients for each row execute function emit_event();
create trigger emit after insert or update on meetings for each row execute function emit_event();
create trigger emit after insert or update on contracts for each row execute function emit_event();
create trigger emit after insert or update on invoices for each row execute function emit_event();
create trigger emit after insert on onboarding_submissions for each row execute function emit_event();
create trigger emit after insert or update on content_items for each row execute function emit_event();

-- Hands a batch of due events to one worker. Two workers never get the same event; a crashed worker's
-- events become available again when the lock runs out.
create or replace function claim_events(batch int default 10) returns setof events
language sql security definer set search_path = '' as $$
  update public.events e set status = 'running', attempts = e.attempts + 1, locked_until = now() + interval '3 minutes'
  where e.id in (
    select id from public.events
    where (status = 'pending' and next_attempt_at <= now()) or (status = 'running' and locked_until < now())
    order by created_at limit batch for update skip locked)
  returning e.*
$$;

-- A client's stage only moves forward when an automation moves it.
create or replace function advance_stage(p_client uuid, p_stage text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  o text[] := array['Lead Captured','Call Booked','Qualified','Contract Sent','Contract Signed','Invoice Sent',
                    'Paid - Onboarding','Closed - Active Client'];
begin
  update public.clients set stage = p_stage
  where id = p_client and coalesce(array_position(o, stage), 0) < array_position(o, p_stage);
  return found;
end $$;

-- Client's answer from the portal: review + status change in one transaction.
create or replace function submit_review(p_client uuid, p_content uuid, p_decision text, p_feedback text, p_email text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare aid uuid;
begin
  update public.content_items set status = case p_decision when 'approved' then 'Client Approved' else 'Revisions' end
  where id = p_content and client_id = p_client and status = 'Ready for Client Review'
    and p_decision in ('approved','changes_requested')
  returning agency_id into aid;
  if aid is null then return false; end if;
  insert into public.content_reviews (agency_id, content_id, decision, feedback, reviewer_email)
  values (aid, p_content, p_decision, nullif(p_feedback, ''), p_email);
  return true;
end $$;

-- Posts follow their content's date until they are published.
create or replace function sync_post_dates() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.posts set publish_date = new.publish_date where content_id = new.id and status = 'Scheduled';
  return new;
end $$;
create trigger sync_posts after update of publish_date on content_items for each row
  when (old.publish_date is distinct from new.publish_date) execute function sync_post_dates();

revoke execute on function claim_events(int), advance_stage(uuid,text), submit_review(uuid,uuid,text,text,text), emit_event(), sync_post_dates()
  from public, anon, authenticated;
grant execute on function claim_events(int), advance_stage(uuid,text), submit_review(uuid,uuid,text,text,text) to service_role;
revoke execute on function has_role(uuid,text) from public, anon;
grant execute on function has_role(uuid,text) to authenticated, service_role;
