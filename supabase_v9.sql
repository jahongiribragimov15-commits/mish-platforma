-- ============================================================
--  MIS v9 - supabase_v9.sql  (xavfsizlik auditi)
--  Supabase -> SQL Editor'ga to'liq nusxalab, "Run" bosing.
--  Qayta ishga tushirish xavfsiz. Avval supabase_update.sql,
--  supabase_shops.sql va supabase_v8.sql ishga tushirilgan bo'lishi kerak.
-- ============================================================
begin;

-- 1) E'lonlar: admin yashirgan e'lonlar ochiq (anon) API orqali ham ko'rinmasin.
--    Egasi o'z e'lonini, platforma egasi esa hammasini ko'radi. Sayt server (service_role) orqali o'qiydi.
drop policy if exists "listings_read_active" on public.listings;
create policy "listings_read_active" on public.listings for select
  using (
    public.is_mish_owner()
    or (auth.uid() is not null and owner_auth_id = auth.uid())
    or (coalesce(hidden, false) = false
        and (urgent_expires_at is null or urgent_expires_at > now()))
  );

-- Gmail/Google foydalanuvchisi to'g'ridan-to'g'ri yozganda ham yashirin/tasdiqlangan
-- belgisini o'zi qo'ya olmaydi va birovning do'koniga tovar qo'sha olmaydi.
drop policy if exists "listings_insert_own" on public.listings;
create policy "listings_insert_own" on public.listings for insert to authenticated
  with check (owner_auth_id = auth.uid() and verified = false and coalesce(hidden, false) = false
              and shop_id is null
              and (owner_key is null or owner_key = 'sb_' || auth.uid()::text));

-- 2) Shikoyatlar: hamma yubora oladi, lekin hech kim (anon) o'qiy olmaydi; matn 200 belgigacha.
drop policy if exists "reports_read_all"   on public.reports;
drop policy if exists "reports_insert_all" on public.reports;
create policy "reports_insert_all" on public.reports for insert
  with check (char_length(coalesce(reason, '')) <= 200 and author_id is null);

-- 3) Izohlar: faqat kirgan foydalanuvchi, o'z nomidan, cheklangan uzunlikda.
drop policy if exists "reviews_insert_auth" on public.reviews;
create policy "reviews_insert_auth" on public.reviews for insert to authenticated
  with check (char_length(coalesce(text, '')) <= 1000 and char_length(coalesce(name, '')) <= 80
              and (author_id is null or author_id = auth.uid()));

-- 4) Ishlatilmaydigan ochiq yozish huquqlari yopiladi (faqat server yozadi).
drop policy if exists "house_images_insert_auth" on public.house_images;
drop policy if exists "stats_upsert"             on public.stats;
revoke insert, update, delete on public.house_images from anon, authenticated;
revoke insert, update, delete on public.stats        from anon, authenticated;

-- 5) Maxfiy jadvallar: faqat service_role (siyosatlar supabase_update.sql'da o'chirilgan).
revoke all on public.phone_verifications from anon, authenticated;
revoke all on public.login_sessions      from anon, authenticated;
revoke all on public.messages            from anon, authenticated;
revoke all on public.orders              from anon, authenticated;
revoke insert, update, delete on public.profiles from anon, authenticated;
revoke insert, update, delete on public.shops    from anon, authenticated;

notify pgrst, 'reload schema';
commit;
