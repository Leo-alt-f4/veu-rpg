-- Execute com psql e a variável admin_id definida com o UUID da conta verificada.
begin;
create table public.veu_books (
 id uuid primary key default gen_random_uuid(),
 kind smallint not null check(kind between 0 and 5),
 data jsonb not null check(jsonb_typeof(data)='object' and coalesce(length(trim(data->>'name')),0) between 1 and 100),
 revision int not null default 1
);
alter table public.veu_books enable row level security;
revoke all on public.veu_books from public, anon, authenticated;
grant select,insert,update(data,revision),delete on public.veu_books to authenticated;
select format($ddl$create function public.veu_is_admin() returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce(auth.uid()=%L::uuid,false)
$;$ddl$, :'admin_id') \gexec
revoke all on function public.veu_is_admin() from public,anon;
grant execute on function public.veu_is_admin() to authenticated;
create policy book_read on public.veu_books for select to authenticated using(true);
create policy book_admin on public.veu_books for all to authenticated using ((select public.veu_is_admin())) with check ((select public.veu_is_admin()));
alter table public.veu_books add column owner uuid references auth.users(id) on delete cascade;
alter table public.veu_books drop constraint veu_books_kind_check;
alter table public.veu_books add constraint veu_books_kind_check check(kind between 0 and 6);
create index veu_books_owner on public.veu_books(owner);
alter policy book_read on public.veu_books using (owner is null or owner=(select auth.uid()));
alter policy book_admin on public.veu_books using (owner is null and (select public.veu_is_admin())) with check(owner is null and (select public.veu_is_admin()));
create policy own_books on public.veu_books for all to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()) and (kind=6 or data->>'book' is not null and length(data->>'book')=36));
commit;
