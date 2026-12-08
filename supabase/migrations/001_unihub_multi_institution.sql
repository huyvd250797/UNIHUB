-- UNIHUB V1.1.0 — Secure Access & Multi-Institution Live Data
-- Run once in Supabase SQL Editor before deploying V1.1.0. No reset/drop of user data.
begin;
create table if not exists public.unihub_profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 email text not null, display_name text not null default '', is_global_admin boolean not null default false,
 created_at timestamptz not null default now()
);
create or replace function public.unihub_handle_user() returns trigger language plpgsql security definer set search_path='' as $$begin
 insert into public.unihub_profiles(id,email,display_name) values(new.id,coalesce(new.email,''),left(coalesce(new.raw_user_meta_data->>'display_name',''),100)) on conflict(id) do update set email=excluded.email;
 return new;end;$$;
drop trigger if exists unihub_auth_user on auth.users;
create trigger unihub_auth_user after insert or update of email on auth.users for each row execute function public.unihub_handle_user();
insert into public.unihub_profiles(id,email) select id,coalesce(email,'') from auth.users on conflict(id) do nothing;
create table if not exists public.unihub_institutions (
 id uuid primary key default gen_random_uuid(), slug text not null unique check(slug ~ '^[a-z][a-z0-9-]{1,31}$' and slug not like 'demo-%'),
 code text not null, name text not null, color text not null default '#2457e7', logo_url text not null default '',
 active boolean not null default true, student_module boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.unihub_memberships (
 institution_id uuid not null references public.unihub_institutions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'viewer' check(role in('unit_admin','viewer')),
 can_export boolean not null default false,
 primary key(institution_id,user_id)
);
create index if not exists unihub_memberships_user on public.unihub_memberships(user_id);
create table if not exists public.unihub_sources (
 id uuid primary key default gen_random_uuid(),institution_id uuid not null references public.unihub_institutions(id) on delete cascade,
 name text not null,kind text not null check(kind in('api','postgres','mssql','mysql')),
 enabled boolean not null default true,is_primary boolean not null default false,
 config jsonb not null default '{}',secret_cipher text,
 last_status text not null default 'unconfigured',last_checked_at timestamptz,last_error text,
 created_at timestamptz not null default now(), unique(institution_id,name)
);
create unique index if not exists unihub_primary_source on public.unihub_sources(institution_id) where is_primary;
create table if not exists public.unihub_audit_log (
 id bigint generated always as identity primary key,institution_id uuid references public.unihub_institutions(id) on delete set null,
 actor_id uuid references auth.users(id) on delete set null,action text not null,details jsonb not null default '{}',created_at timestamptz not null default now()
);
create index if not exists unihub_audit_unit_date on public.unihub_audit_log(institution_id,created_at desc);
create or replace function public.unihub_global_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.unihub_profiles where id=(select auth.uid()) and is_global_admin);
$$;
create or replace function public.unihub_member(unit uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.unihub_global_admin() or exists(select 1 from public.unihub_memberships where institution_id=unit and user_id=(select auth.uid()));
$$;
create or replace function public.unihub_manager(unit uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.unihub_global_admin() or exists(select 1 from public.unihub_memberships where institution_id=unit and user_id=(select auth.uid()) and role='unit_admin');
$$;
alter table public.unihub_profiles enable row level security;
alter table public.unihub_institutions enable row level security;
alter table public.unihub_memberships enable row level security;
alter table public.unihub_sources enable row level security;
alter table public.unihub_audit_log enable row level security;
drop policy if exists unihub_profile_read on public.unihub_profiles;
create policy unihub_profile_read on public.unihub_profiles for select to authenticated using(id=(select auth.uid()) or public.unihub_global_admin());
drop policy if exists unihub_unit_read on public.unihub_institutions;
create policy unihub_unit_read on public.unihub_institutions for select to authenticated using(public.unihub_member(id));
drop policy if exists unihub_members_read on public.unihub_memberships;
create policy unihub_members_read on public.unihub_memberships for select to authenticated using(user_id=(select auth.uid()) or public.unihub_manager(institution_id));
drop policy if exists unihub_audit_read on public.unihub_audit_log;
create policy unihub_audit_read on public.unihub_audit_log for select to authenticated using(public.unihub_manager(institution_id));
revoke all on public.unihub_profiles,public.unihub_institutions,public.unihub_memberships,public.unihub_sources,public.unihub_audit_log from anon,authenticated;
grant select on public.unihub_profiles,public.unihub_institutions,public.unihub_memberships,public.unihub_audit_log to authenticated;
grant all on public.unihub_profiles,public.unihub_institutions,public.unihub_memberships,public.unihub_sources,public.unihub_audit_log to service_role;
grant usage,select on sequence public.unihub_audit_log_id_seq to service_role;
-- Secrets/config writes and primary-source changes are an atomic server-only transaction.
create or replace function public.unihub_save_source(p_id uuid,p_unit uuid,p_actor uuid,p_data jsonb,p_cipher text) returns uuid language plpgsql security definer set search_path='' as $$begin
 if exists(select 1 from public.unihub_sources where id=p_id and institution_id<>p_unit) then raise exception 'Source unit mismatch';end if;
 if (p_data->>'is_primary')::boolean then update public.unihub_sources set is_primary=false where institution_id=p_unit and id<>p_id;end if;
 insert into public.unihub_sources(id,institution_id,name,kind,enabled,is_primary,config,secret_cipher)
 values(p_id,p_unit,p_data->>'name',p_data->>'kind',(p_data->>'enabled')::boolean,(p_data->>'is_primary')::boolean,p_data->'config',p_cipher)
 on conflict(id) do update set name=excluded.name,kind=excluded.kind,enabled=excluded.enabled,is_primary=excluded.is_primary,config=excluded.config,
 secret_cipher=coalesce(excluded.secret_cipher,public.unihub_sources.secret_cipher),last_status='unconfigured',last_checked_at=null,last_error=null;
 insert into public.unihub_audit_log(institution_id,actor_id,action,details) values(p_unit,p_actor,'source.saved',jsonb_build_object('source_id',p_id,'kind',p_data->>'kind'));
 return p_id;end;$$;
create or replace function public.unihub_user_by_email(p_email text) returns uuid language sql stable security definer set search_path='' as $$select id from auth.users where lower(email)=lower(p_email) limit 1;$$;
revoke execute on function public.unihub_handle_user(),public.unihub_save_source(uuid,uuid,uuid,jsonb,text),public.unihub_user_by_email(text) from public,anon,authenticated;
grant execute on function public.unihub_save_source(uuid,uuid,uuid,jsonb,text),public.unihub_user_by_email(text) to service_role;
revoke execute on function public.unihub_global_admin(),public.unihub_member(uuid),public.unihub_manager(uuid) from public,anon;
grant execute on function public.unihub_global_admin(),public.unihub_member(uuid),public.unihub_manager(uuid) to authenticated,service_role;
commit;

-- BOOTSTRAP (manual, after creating the first account in Supabase Authentication):
-- update public.unihub_profiles set is_global_admin=true where email='YOUR_ADMIN_EMAIL';
-- Never grant global-admin rights through user metadata or a public registration form.
