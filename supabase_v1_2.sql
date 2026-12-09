-- MIŞ v1.2: гуруҳ чатлари, ommaviy ovozli suhbat, WebRTC аудио/видео қўнғироқлар ва қўллаб-қувватлаш чати.
-- Қайта ишга тушириш хавфсиз. Барча жадвалларга фақат сервер (service_role) киради.
-- Сигнализация Supabase Realtime Broadcast орқали юборилади: жадвалларни supabase_realtime'га қўшиш шарт эмас.
begin;

-- 1) Гуруҳлар
create table if not exists public.groups (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 64),
  photo      text check (photo is null or char_length(photo) <= 200000),
  owner_uid  text not null check (char_length(owner_uid) between 1 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists groups_owner_idx on public.groups (owner_uid);

create table if not exists public.group_members (
  group_id     uuid not null references public.groups(id) on delete cascade,
  uid          text not null check (char_length(uid) between 1 and 64),
  name         text check (name is null or char_length(name) <= 80),
  role         text not null default 'member' check (role in ('owner', 'admin', 'member')),
  added_by     text check (added_by is null or char_length(added_by) <= 64),
  last_read_at timestamptz not null default now(),
  joined_at    timestamptz not null default now(),
  primary key (group_id, uid)
);
create index if not exists group_members_uid_idx on public.group_members (uid);

create table if not exists public.group_messages (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.groups(id) on delete cascade,
  sender_uid    text not null check (char_length(sender_uid) between 1 and 64),
  sender_name   text check (sender_name is null or char_length(sender_name) <= 80),
  kind          text not null default 'text' check (kind in ('text', 'system')),
  body          text not null default '' check (char_length(body) <= 1500),
  voice_url     text check (voice_url is null or char_length(voice_url) <= 600),
  voice_seconds integer check (voice_seconds is null or voice_seconds between 0 and 600),
  voice_peaks   text check (voice_peaks is null or char_length(voice_peaks) <= 300),
  media_url     text check (media_url is null or char_length(media_url) <= 600),
  media_kind    text check (media_kind is null or media_kind in ('image', 'video', 'file')),
  media_name    text check (media_name is null or char_length(media_name) <= 120),
  media_size    integer check (media_size is null or media_size >= 0),
  media_meta    jsonb,
  reply_to_id   uuid references public.group_messages(id) on delete set null,
  edited_at     timestamptz,
  created_at    timestamptz not null default now(),
  constraint group_messages_content_check check (char_length(body) >= 1 or voice_url is not null or media_url is not null)
);
create index if not exists group_messages_group_idx on public.group_messages (group_id, created_at desc);

-- 2) Қўнғироқлар (1:1 ва гуруҳдаги ommaviy ovozli suhbat)
create table if not exists public.calls (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null default 'audio' check (kind in ('audio', 'video')),
  scope       text not null default 'direct' check (scope in ('direct', 'group')),
  group_id    uuid references public.groups(id) on delete cascade,
  caller_uid  text not null check (char_length(caller_uid) between 1 and 64),
  caller_name text check (caller_name is null or char_length(caller_name) <= 80),
  callee_uid  text check (callee_uid is null or char_length(callee_uid) between 1 and 64),
  status      text not null default 'ringing' check (status in ('ringing', 'active', 'ended', 'missed', 'declined', 'busy')),
  created_at  timestamptz not null default now(),
  answered_at timestamptz,
  ended_at    timestamptz,
  constraint calls_target_check check ((scope = 'direct' and callee_uid is not null) or (scope = 'group' and group_id is not null))
);
create index if not exists calls_callee_idx on public.calls (callee_uid, created_at desc);
create index if not exists calls_caller_idx on public.calls (caller_uid, created_at desc);
create index if not exists calls_group_idx on public.calls (group_id, created_at desc) where group_id is not null;

create table if not exists public.call_participants (
  call_id   uuid not null references public.calls(id) on delete cascade,
  uid       text not null check (char_length(uid) between 1 and 64),
  name      text check (name is null or char_length(name) <= 80),
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  left_at   timestamptz,
  primary key (call_id, uid)
);
create index if not exists call_participants_uid_idx on public.call_participants (uid);

-- 3) WebRTC сигналлари (offer/answer, қўнғироқ ҳолати). 2 соатдан эскилари сервер томонидан ўчирилади.
create table if not exists public.call_signals (
  id         bigint generated always as identity primary key,
  call_id    uuid not null references public.calls(id) on delete cascade,
  from_uid   text not null check (char_length(from_uid) between 1 and 64),
  to_uid     text not null check (char_length(to_uid) between 1 and 64),
  kind       text not null check (kind in ('ring', 'accept', 'decline', 'busy', 'offer', 'answer', 'join', 'leave', 'hangup')),
  payload    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint call_signals_payload_check check (octet_length(payload::text) <= 65536)
);
create index if not exists call_signals_to_idx on public.call_signals (to_uid, id);
create index if not exists call_signals_created_idx on public.call_signals (created_at);

-- 4) Қўллаб-қувватлаш чати: messages.listing_id = 'support'. via — жавобни ким ёзди (AI ёки админ).
alter table public.messages add column if not exists via text;
alter table public.messages drop constraint if exists messages_via_check;
alter table public.messages add constraint messages_via_check check (via is null or via in ('ai', 'admin'));
create index if not exists messages_support_idx on public.messages (created_at desc) where listing_id = 'support';

-- 5) Хавфсизлик (RLS): браузер (anon/authenticated) бу жадвалларга тўғридан-тўғри кира олмайди.
alter table public.groups            enable row level security;
alter table public.group_members     enable row level security;
alter table public.group_messages    enable row level security;
alter table public.calls             enable row level security;
alter table public.call_participants enable row level security;
alter table public.call_signals      enable row level security;

revoke all on public.groups, public.group_members, public.group_messages,
  public.calls, public.call_participants, public.call_signals from anon, authenticated;
grant all on public.groups, public.group_members, public.group_messages,
  public.calls, public.call_participants, public.call_signals to service_role;

notify pgrst, 'reload schema';
commit;
