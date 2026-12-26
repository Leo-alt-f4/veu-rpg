create schema if not exists veu_private;
grant usage on schema veu_private to authenticated;
create table veu_private.links(
 book uuid primary key references public.veu_books(id) on delete cascade,
 token uuid unique not null default gen_random_uuid()
);
create table veu_private.members(
 book uuid references public.veu_books(id) on delete cascade,
 owner uuid not null,
 member uuid references auth.users(id) on delete cascade,
 editor boolean not null default false,
 primary key(book,member)
);
alter table veu_private.links enable row level security;
alter table veu_private.members enable row level security;
revoke all on veu_private.links,veu_private.members from public,anon,authenticated;
grant select on veu_private.members to authenticated;
create policy self on veu_private.members for select to authenticated using(member=(select auth.uid()));
create policy received on public.veu_books for select to authenticated using(
 exists(select 1 from veu_private.members m where m.owner=veu_books.owner and m.book::text=case when kind=6 then id::text else data->>'book' end)
);
create policy edit_received on public.veu_books for all to authenticated using(
 kind<6 and exists(select 1 from veu_private.members m where m.owner=veu_books.owner and m.book::text=data->>'book' and m.editor)
) with check(
 kind<6 and exists(select 1 from veu_private.members m where m.owner=veu_books.owner and m.book::text=data->>'book' and m.editor)
);
create function veu_private.share_book(op text, target uuid, person uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); b public.veu_books; link uuid;
begin
 if me is null then raise exception 'Entre na sua conta.'; end if;
 if op='mine' then
  return coalesce((select jsonb_object_agg(book,editor) from veu_private.members where member=me),'{}');
 end if;
 if op='join' then
  select v.* into b from public.veu_books v join veu_private.links l on l.book=v.id
   where l.token=target and v.kind=6 and v.owner is not null for update of l;
  if not found then raise exception 'Link inválido ou desativado.'; end if;
  if me<>b.owner then
   insert into veu_private.members(book,owner,member) values(b.id,b.owner,me) on conflict do nothing;
  end if;
  return to_jsonb(b.data->>'name');
 end if;
 if op='leave' then
  delete from veu_private.members where book=target and member=me;
  return 'true';
 end if;
 perform 1 from public.veu_books where id=target and owner=me and kind=6 for update;
 if not found then raise exception 'Apenas o proprietário pode gerenciar o acesso.'; end if;
 if op='create' then
  insert into veu_private.links(book) values(target) on conflict do nothing;
 elsif op in ('stop','remove') then
  delete from veu_private.links where book=target;
  if op='remove' then delete from veu_private.members where book=target and member=person; end if;
 elsif op in ('edit','read') then
  update veu_private.members set editor=(op='edit') where book=target and member=person;
 end if;
 select token into link from veu_private.links where book=target;
 return jsonb_build_object('token',link,'people',coalesce((
  select jsonb_agg(jsonb_build_object('id',member,'email',u.email,'editor',editor) order by u.email)
  from veu_private.members m join auth.users u on u.id=m.member where book=target
 ),'[]'));
end $$;
create function public.veu_share_book(op text,target uuid default null,person uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
 select veu_private.share_book(op,target,person)
$$;
revoke all on function veu_private.share_book(text,uuid,uuid),public.veu_share_book(text,uuid,uuid) from public,anon;
grant execute on function veu_private.share_book(text,uuid,uuid),public.veu_share_book(text,uuid,uuid) to authenticated;
