-- Row-level security. Agency users see only their agency. Client-portal users get NO table access:
-- the portal server code checks who they are and returns only the columns they may see.

create or replace function has_role(aid uuid, min_role text default 'member') returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.agency_id = aid and m.user_id = auth.uid()
      and case min_role when 'member' then true
                        when 'admin' then m.role in ('admin','owner')
                        when 'owner' then m.role = 'owner'
                        else false end)
$$;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;

  -- working tables: every member can read and write
  foreach t in array array['clients','meetings','content_items','posts','tasks','sops','files'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy member_all on public.%I for all to authenticated
      using ((select public.has_role(agency_id))) with check ((select public.has_role(agency_id)))', t);
  end loop;

  -- money tables: owners and admins only
  foreach t in array array['expenses','subscriptions'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy admin_all on public.%I for all to authenticated
      using (public.has_role(agency_id, ''admin'')) with check (public.has_role(agency_id, ''admin''))', t);
  end loop;

  -- read-only for members; writes go through server code
  foreach t in array array['members','contracts','onboarding_submissions','content_reviews'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy member_read on public.%I for select to authenticated using (public.has_role(agency_id))', t);
  end loop;

  -- read-only for admins
  foreach t in array array['invoices','events','webhook_deliveries','email_log'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy admin_read on public.%I for select to authenticated using (public.has_role(agency_id, ''admin''))', t);
  end loop;
end $$;

grant select, insert, update, delete on packages to authenticated;
create policy member_read on packages for select to authenticated using (has_role(agency_id));
create policy admin_write on packages for all to authenticated
  using (has_role(agency_id, 'admin')) with check (has_role(agency_id, 'admin'));

-- webhook_token is a credential, so members never get that column
grant select (id, name, slug, sender_name, sender_email, cal_link, payment_terms_days, contract_template, welcome_message, created_at)
  on agencies to authenticated;
create policy member_read on agencies for select to authenticated using (has_role(id));
-- integrations, webhook_endpoints, event_runs, client_users: service role only (no policy, no grant)

-- Members may edit a client, but not the fields that automations own.
revoke insert, update on clients from authenticated;
grant insert (agency_id, name, stage, contact_name, email, owner_id, source, challenge, notes) on clients to authenticated;
grant update (name, stage, contact_name, email, owner_id, source, challenge, notes, package_id, monthly_retainer_cents,
  posts_per_month, max_revisions, platforms_count, start_date, billing_day, billing_email, legal_name, country, website,
  handles, platforms, target_audience, brand_voice, content_pillars, topics_to_avoid, competitors, posting_times,
  assets_location, more_details) on clients to authenticated;

-- ───────────────────────── files bucket ─────────────────────────
insert into storage.buckets (id, name, public, file_size_limit) values ('files', 'files', false, 524288000)
  on conflict (id) do nothing;
create policy agency_files on storage.objects for all to authenticated
  using (bucket_id = 'files' and case (storage.foldername(name))[2]
    when 'content' then public.has_role(((storage.foldername(name))[1])::uuid)
    when 'receipts' then public.has_role(((storage.foldername(name))[1])::uuid, 'admin') else false end)
  with check (bucket_id = 'files' and case (storage.foldername(name))[2]
    when 'content' then public.has_role(((storage.foldername(name))[1])::uuid)
    when 'receipts' then public.has_role(((storage.foldername(name))[1])::uuid, 'admin') else false end);
