begin;

alter table public.phone_verifications add column if not exists code_hash text;
alter table public.phone_verifications add column if not exists expires_at timestamptz;
alter table public.phone_verifications add column if not exists attempts int not null default 0;
alter table public.phone_verifications add column if not exists via text;

update public.phone_verifications set code = null where code is not null;

alter table public.phone_verifications enable row level security;
revoke all on public.phone_verifications from anon, authenticated;
grant all on public.phone_verifications to service_role;

notify pgrst, 'reload schema';

commit;
