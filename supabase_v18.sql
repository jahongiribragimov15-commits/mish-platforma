begin;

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

notify pgrst, 'reload schema';
commit;
