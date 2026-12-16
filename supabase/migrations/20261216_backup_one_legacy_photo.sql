-- Only the approved object version, only the original active backup viewer.
-- Keep media_department_read (restrictive) and all write policies intact.
do $policy$
declare
  reader_id uuid;
  photo_id uuid;
  photo_version text;
begin
  if exists (select 1 from pg_policies where schemaname='storage' and
             tablename='objects' and policyname='backup_one_legacy_photo') then
    return;
  end if;
  select id into reader_id from public.profiles
    where login='backup' and active and role='viewer' and 'ptaszarnia'=any(departments);
  select id,version into photo_id,photo_version from storage.objects
    where bucket_id='bird-photos' and metadata->>'size'='171824'
    and encode(sha256(convert_to(id::text || ':' || version,'UTF8')),'hex') =
      'e15b147773f43d04b2d80abc2c76b6c6196f8f6ea202b1ec2bb76cec086d4e6d';
  -- A fresh installation has neither the original photo nor its viewer.
  if reader_id is null or photo_id is null then return; end if;
  execute format($sql$
    create policy backup_one_legacy_photo on storage.objects for select to authenticated
    using (bucket_id='bird-photos' and id=%L::uuid and version=%L
      and (select auth.uid())=%L::uuid and (select app.can_read())
      and 'ptaszarnia'=any((select app.active_departments())::text[]))
  $sql$, photo_id, photo_version, reader_id);
end
$policy$;
