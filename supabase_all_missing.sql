begin;

alter table public.profiles add column if not exists username text;
alter table public.shops    add column if not exists username text;

update public.profiles set username = lower(username) where username is not null and username <> lower(username);
update public.shops    set username = lower(username) where username is not null and username <> lower(username);

alter table public.profiles drop constraint if exists profiles_username_check;
alter table public.profiles add constraint profiles_username_check
  check (username is null or username ~ '^[a-z][a-z0-9_]{3,31}$');
alter table public.shops drop constraint if exists shops_username_check;
alter table public.shops add constraint shops_username_check
  check (username is null or username ~ '^[a-z][a-z0-9_]{3,31}$');

create unique index if not exists profiles_username_key on public.profiles (username) where username is not null;
create unique index if not exists shops_username_key    on public.shops    (username) where username is not null;

create or replace function public.mish_username_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.username is null then
    return new;
  end if;
  new.username := lower(new.username);
  perform pg_advisory_xact_lock(hashtext('mish_username:' || new.username));
  if tg_table_name = 'profiles' then
    if exists (select 1 from public.shops where username = new.username) then
      raise exception 'username_taken' using errcode = '23505';
    end if;
  else
    if exists (select 1 from public.profiles where username = new.username) then
      raise exception 'username_taken' using errcode = '23505';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.mish_username_guard() from public, anon, authenticated;

drop trigger if exists profiles_username_guard on public.profiles;
create trigger profiles_username_guard
  before insert or update of username on public.profiles
  for each row execute function public.mish_username_guard();

drop trigger if exists shops_username_guard on public.shops;
create trigger shops_username_guard
  before insert or update of username on public.shops
  for each row execute function public.mish_username_guard();

create table if not exists public.saved_messages (
  id                uuid primary key default gen_random_uuid(),
  owner_uid         text not null check (char_length(owner_uid) between 1 and 64),
  body              text not null default '' check (char_length(body) <= 1500),
  voice_url         text,
  voice_seconds     integer,
  voice_peaks       text check (voice_peaks is null or char_length(voice_peaks) <= 300),
  media_url         text,
  media_kind        text check (media_kind is null or media_kind in ('image', 'video', 'file')),
  media_name        text,
  media_size        integer,
  media_meta        jsonb not null default '{}'::jsonb,
  fwd_name          text check (fwd_name is null or char_length(fwd_name) <= 80),
  fwd_listing_id    text check (fwd_listing_id is null or char_length(fwd_listing_id) <= 64),
  fwd_listing_title text check (fwd_listing_title is null or char_length(fwd_listing_title) <= 160),
  fwd_listing_image text check (fwd_listing_image is null or char_length(fwd_listing_image) <= 600),
  created_at        timestamptz not null default now(),

  constraint saved_messages_content_check
    check (char_length(body) >= 1 or voice_url is not null or media_url is not null or fwd_listing_id is not null)
);
create index if not exists saved_messages_owner_idx on public.saved_messages (owner_uid, created_at desc);

alter table public.saved_messages enable row level security;
revoke all on public.saved_messages from anon, authenticated;
grant all on public.saved_messages to service_role;

create table if not exists public.chat_prefs (
  uid                     text primary key check (char_length(uid) between 1 and 64),
  saved_messages_pin_hash text check (saved_messages_pin_hash is null or char_length(saved_messages_pin_hash) <= 200),
  pin_updated_at          timestamptz,
  updated_at              timestamptz not null default now()
);
alter table public.chat_prefs enable row level security;
revoke all on public.chat_prefs from anon, authenticated;
grant all on public.chat_prefs to service_role;

create table if not exists public.hidden_chats (
  owner_uid  text not null check (char_length(owner_uid) between 1 and 64),
  listing_id text not null check (char_length(listing_id) between 1 and 64),
  peer_uid   text not null check (char_length(peer_uid) between 1 and 64),
  created_at timestamptz not null default now(),
  primary key (owner_uid, listing_id, peer_uid)
);
alter table public.hidden_chats enable row level security;
revoke all on public.hidden_chats from anon, authenticated;
grant all on public.hidden_chats to service_role;

create table if not exists public.pinned_chats (
  owner_uid  text not null check (char_length(owner_uid) between 1 and 64),
  listing_id text not null check (char_length(listing_id) between 1 and 64),
  peer_uid   text not null check (char_length(peer_uid) between 1 and 64),
  created_at timestamptz not null default now(),
  primary key (owner_uid, listing_id, peer_uid)
);
alter table public.pinned_chats enable row level security;
revoke all on public.pinned_chats from anon, authenticated;
grant all on public.pinned_chats to service_role;

alter table public.messages       add column if not exists edited_at timestamptz;
alter table public.saved_messages add column if not exists edited_at timestamptz;

create index if not exists story_views_viewer_idx on public.story_views (viewer_key, created_at desc);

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

alter table public.phone_verifications add column if not exists code_hash text;
alter table public.phone_verifications add column if not exists expires_at timestamptz;
alter table public.phone_verifications add column if not exists attempts int not null default 0;
alter table public.phone_verifications add column if not exists via text;

update public.phone_verifications set code = null where code is not null;

alter table public.phone_verifications enable row level security;
revoke all on public.phone_verifications from anon, authenticated;
grant all on public.phone_verifications to service_role;

alter table public.messages add column if not exists fwd_name text check (fwd_name is null or char_length(fwd_name) <= 80);

create table if not exists public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  uid        text not null check (char_length(uid) between 1 and 64),
  emoji      text not null check (char_length(emoji) between 1 and 8),
  created_at timestamptz not null default now(),
  primary key (message_id, uid)
);
create index if not exists message_reactions_msg_idx on public.message_reactions (message_id);
alter table public.message_reactions enable row level security;
revoke all on public.message_reactions from anon, authenticated;
grant all on public.message_reactions to service_role;

notify pgrst, 'reload schema';

commit;
