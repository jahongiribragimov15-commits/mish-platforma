begin;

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
