-- MIŞ v1.4: дўкон жойлашуви учун «Mo'ljal» матни.
-- Эълон мўлжали listings.attrs ичида, чат локацияси ва нарх таклифи messages.media_meta ичида —
-- улар учун ўзгариш керак эмас. Қайта ишга туширса бўлади.
begin;

alter table public.shops add column if not exists landmark text
  check (landmark is null or char_length(landmark) <= 120);

commit;

-- PostgREST янги устунни дарҳол кўрсин.
notify pgrst, 'reload schema';
