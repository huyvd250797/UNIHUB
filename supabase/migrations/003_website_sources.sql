-- UNIHUB V1.1.1 -> V1.1.2. Apply after 001 and 002; no reset of existing sources.
begin;
alter table public.unihub_sources drop constraint if exists unihub_sources_kind_check;
alter table public.unihub_sources add constraint unihub_sources_kind_check check(kind in ('api','postgres','mssql','mysql','website'));
create table if not exists public.unihub_website_sessions (
 source_id uuid primary key references public.unihub_sources(id) on delete cascade,
 institution_id uuid not null references public.unihub_institutions(id) on delete cascade,
 session_cipher text not null,
 expires_at timestamptz not null,
 updated_at timestamptz not null default now()
);
alter table public.unihub_website_sessions enable row level security;
revoke all on public.unihub_website_sessions from public,anon,authenticated;
grant all on public.unihub_website_sessions to service_role;
alter table public.unihub_website_sessions add column if not exists lease_id uuid;
alter table public.unihub_website_sessions add column if not exists lease_until timestamptz;
create or replace function public.unihub_website_lease(p_source uuid,p_unit uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare token uuid := gen_random_uuid(); acquired uuid;
begin
 insert into public.unihub_website_sessions(source_id,institution_id,session_cipher,expires_at,lease_id,lease_until)
 select id,institution_id,'',now(),token,now()+interval '120 seconds' from public.unihub_sources
 where id=p_source and institution_id=p_unit and kind='website'
 on conflict(source_id) do update set lease_id=token,lease_until=now()+interval '120 seconds'
 where public.unihub_website_sessions.institution_id=p_unit and (public.unihub_website_sessions.lease_until is null or public.unihub_website_sessions.lease_until<now())
 returning lease_id into acquired;
 return acquired;
end;$$;
revoke all on function public.unihub_website_lease(uuid,uuid) from public,anon,authenticated;
grant execute on function public.unihub_website_lease(uuid,uuid) to service_role;
commit;
