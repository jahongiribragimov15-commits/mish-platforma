begin;

alter table public.profiles add column if not exists phone_verified boolean not null default false;
alter table public.profiles add column if not exists phone_verified_at timestamptz;
alter table public.profiles add column if not exists telegram_verified boolean not null default false;
alter table public.profiles add column if not exists telegram_verified_at timestamptz;
alter table public.profiles add column if not exists instagram_verified boolean not null default false;
alter table public.profiles add column if not exists instagram_verified_at timestamptz;
alter table public.profiles add column if not exists phone_digits text
  generated always as (nullif(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), '')) stored;

create index if not exists profiles_phone_digits_idx on public.profiles (phone_digits);
create index if not exists profiles_whatsapp_idx on public.profiles (whatsapp) where whatsapp is not null;
create unique index if not exists profiles_phone_verified_key on public.profiles (phone_digits) where phone_verified;
create unique index if not exists profiles_telegram_verified_key on public.profiles (lower(telegram)) where telegram_verified;
create unique index if not exists profiles_instagram_verified_key on public.profiles (lower(instagram)) where instagram_verified;

create or replace function public.profiles_verified_guard() returns trigger
language plpgsql
set search_path = public
as $$
begin
  if regexp_replace(coalesce(new.phone, ''), '\D', '', 'g') is distinct from regexp_replace(coalesce(old.phone, ''), '\D', '', 'g')
     and new.phone_verified_at is not distinct from old.phone_verified_at then
    new.phone_verified := false;
  end if;
  if lower(coalesce(new.telegram, '')) is distinct from lower(coalesce(old.telegram, ''))
     and new.telegram_verified_at is not distinct from old.telegram_verified_at then
    new.telegram_verified := false;
  end if;
  if lower(coalesce(new.instagram, '')) is distinct from lower(coalesce(old.instagram, ''))
     and new.instagram_verified_at is not distinct from old.instagram_verified_at then
    new.instagram_verified := false;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_verified_guard on public.profiles;
create trigger profiles_verified_guard
  before update on public.profiles
  for each row execute function public.profiles_verified_guard();

create table if not exists public.instagram_claims (
  uid        text primary key check (char_length(uid) between 1 and 128),
  instagram  text not null check (char_length(instagram) between 1 and 30),
  code       text not null check (char_length(code) between 4 and 16),
  created_at timestamptz not null default now()
);
create index if not exists instagram_claims_created_idx on public.instagram_claims (created_at);

alter table public.instagram_claims enable row level security;
revoke all on public.instagram_claims from anon, authenticated;
grant all on public.instagram_claims to service_role;

notify pgrst, 'reload schema';

commit;
