-- Pictures: a logo for the agency and each client, a photo for each team member.
alter table public.agencies add column logo_path text;
alter table public.clients add column logo_path text;
alter table public.members add column photo_path text;
-- A video's first picture and its length, read in the browser while it uploads.
alter table public.files add column cover_path text check (cover_path like agency_id::text || '/content/%');
alter table public.files add column seconds integer check (seconds >= 0);

drop policy agency_files on storage.objects;
create policy agency_files on storage.objects for all to authenticated
  using (bucket_id = 'files' and case (storage.foldername(name))[2]
    when 'content' then public.has_role(((storage.foldername(name))[1])::uuid)
    when 'faces' then public.has_role(((storage.foldername(name))[1])::uuid)
    when 'receipts' then public.has_role(((storage.foldername(name))[1])::uuid, 'admin') else false end)
  with check (bucket_id = 'files' and case (storage.foldername(name))[2]
    when 'content' then public.has_role(((storage.foldername(name))[1])::uuid)
    when 'faces' then public.has_role(((storage.foldername(name))[1])::uuid)
    when 'receipts' then public.has_role(((storage.foldername(name))[1])::uuid, 'admin') else false end);
