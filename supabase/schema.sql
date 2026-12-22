create table public.veu_accounts (
  owner uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  version integer not null default 1 check (version > 0),
  state jsonb not null check (jsonb_typeof(state) = 'object' and octet_length(state::text) <= 50000000)
);
alter table public.veu_accounts enable row level security;
revoke all on public.veu_accounts from public, anon, authenticated;
grant select, insert, update (state, version) on public.veu_accounts to authenticated;
create policy read_own on public.veu_accounts for select to authenticated using ((select auth.uid()) = owner);
create policy insert_own on public.veu_accounts for insert to authenticated with check ((select auth.uid()) = owner);
create policy update_own on public.veu_accounts for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
