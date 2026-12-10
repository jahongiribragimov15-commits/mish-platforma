-- MIŞ v1.2.1: «Kontaktlarim» — чатдаги суҳбатдошни ўзи хоҳлаган исм билан контактга сақлаш.
-- Қайта ишга тушириш хавфсиз. Жадвалга фақат сервер (service_role) киради: /api/contacts.
begin;

create table if not exists public.user_contacts (
  owner_uid   text not null check (char_length(owner_uid) between 1 and 64),
  contact_uid text not null check (char_length(contact_uid) between 1 and 64),
  name        text not null check (char_length(name) between 1 and 64),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (owner_uid, contact_uid),
  constraint user_contacts_not_self check (owner_uid <> contact_uid)
);
-- «Kontaktlarim» рўйхати исм бўйича тартибланади; ҳисоб ўчирилганда контакт сифатида ҳам тозаланади.
create index if not exists user_contacts_owner_name_idx on public.user_contacts (owner_uid, lower(name));
create index if not exists user_contacts_contact_idx on public.user_contacts (contact_uid);

-- Хавфсизлик (RLS): браузер (anon/authenticated) жадвалга тўғридан-тўғри кира олмайди.
alter table public.user_contacts enable row level security;
revoke all on public.user_contacts from anon, authenticated;
grant all on public.user_contacts to service_role;

notify pgrst, 'reload schema';
commit;
