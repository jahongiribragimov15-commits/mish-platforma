-- v1.8.5: «Shaxsiy seyf» файллари учун ЁПИҚ «vault» bucket.
-- Очиқ манзил йўқ; anon/authenticated учун ҳеч қандай policy йўқ — файлга фақат сервер (service role)
-- киради ва эгасига, seyf очиқ бўлганда, 15 дақиқалик вақтинчалик ҳавола беради.
-- Турлар ва ҳажм — chat-media билан бир хил (lib/fileTypes.js CHAT_TYPES). Қайта ишга туширса бўлади.
--   docker exec -i supabase-db psql -U supabase_admin -d postgres < supabase_v1_8_5.sql
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vault', 'vault', false, 52428800, array[
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic',
  'video/mp4', 'video/webm', 'video/quicktime',
  'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/webm', 'audio/wav',
  'application/pdf'
])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Текширув: bucket ёпиқ ва storage.objects'да «vault»ни очадиган policy йўқ.
do $$
declare open_bucket int; pol int;
begin
  select count(*) into open_bucket from storage.buckets where id = 'vault' and public;
  select count(*) into pol from pg_policies
   where schemaname = 'storage' and tablename = 'objects'
     and (coalesce(qual, '') ilike '%vault%' or coalesce(with_check, '') ilike '%vault%' or qual = 'true' or with_check = 'true');
  if open_bucket > 0 then raise exception 'v1.8.5: vault очиқ қолди'; end if;
  if pol > 0 then raise exception 'v1.8.5: storage.objects''да vault''ни очиши мумкин бўлган % та policy бор', pol; end if;
end $$;

commit;

select id, public, file_size_limit, array_length(allowed_mime_types, 1) as turlar from storage.buckets where id = 'vault';

-- Орқага қайтариш (bucket бўш бўлса): delete from storage.buckets where id = 'vault';
