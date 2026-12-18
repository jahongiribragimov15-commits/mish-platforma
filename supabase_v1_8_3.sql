-- v1.8.3 (2-босқич): Storage bucket'ларига рухсат этилган файл турлари.
-- Код (lib/fileTypes.js) билан бир хил рўйхат. Storage янги юкланаётган файлнинг Content-Type'ини
-- шу рўйхат билан солиштиради ва мос келмаса рад этади (415). Аллақачон юкланган файлларга тегмайди.
-- Тартиб: аввал v1.8.3 коди сайтга чиқади, кейин шу SQL (эски код баъзи аудиони octet-stream қилиб юборарди).
-- Қайта ишга туширса бўлади. Ишга тушириш (серверда):
--   docker exec -i supabase-db psql -U supabase_admin -d postgres < supabase_v1_8_3.sql
begin;

-- Чат: расм, видео, аудио, PDF. Ҳажм чегараси ўзгармайди (50 МБ).
update storage.buckets set allowed_mime_types = array[
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic',
  'video/mp4', 'video/webm', 'video/quicktime',
  'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/webm', 'audio/wav',
  'application/pdf'
] where id = 'chat-media';

-- История ва расмий история: фақат расм ва видео (аввалги рўйхат билан бир хил, бу ерда қайд учун).
update storage.buckets set allowed_mime_types = array[
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic',
  'video/mp4', 'video/webm', 'video/quicktime'
] where id = 'stories';

-- E'lon/дўкон расмлари ва дўкон ҳужжатлари: фақат jpeg/png/webp (ўзгармайди, қайд учун).
update storage.buckets set allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png']
where id in ('images', 'shops', 'verification');

-- Овозли хабарлар: фақат аудио (ўзгармайди, қайд учун).
update storage.buckets set allowed_mime_types = array['audio/mp4', 'audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/aac']
where id = 'voices';

-- Текширув: SVG, HTML, JS ва «ҳар қандай тур» ҳеч бир bucket'да қолмаслиги керак.
do $$
declare bad int;
begin
  select count(*) into bad from storage.buckets
  where id in ('chat-media', 'stories', 'images', 'shops', 'verification', 'voices')
    and (allowed_mime_types is null
         or allowed_mime_types && array['image/svg+xml', 'text/html', 'text/javascript', 'application/javascript',
                                        'application/octet-stream', 'text/plain', '*/*']);
  if bad > 0 then raise exception 'v1.8.3: % bucket''да хавфли тур ёки чекловсиз рўйхат қолди', bad; end if;
end $$;

commit;

select id, public, file_size_limit, allowed_mime_types from storage.buckets order by id;

-- Орқага қайтариш (фақат керак бўлса): чатни аввалги «чекловсиз» ҳолатига қайтаради.
--   update storage.buckets set allowed_mime_types = null where id = 'chat-media';
