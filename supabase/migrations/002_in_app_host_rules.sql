-- UNIHUB V1.1.1: run after 001. No source credentials are modified.
create table if not exists public.unihub_host_rules (
 institution_id uuid not null references public.unihub_institutions(id) on delete cascade,
 kind text not null check (kind in ('api','db')),
 hostname text not null check (length(hostname) between 1 and 253),
 allow_private boolean not null default false,
 created_at timestamptz not null default now(),
 primary key (institution_id, kind, hostname)
);
alter table public.unihub_host_rules enable row level security;
revoke all on public.unihub_host_rules from public, anon, authenticated;
grant all on public.unihub_host_rules to service_role;
-- Server APIs enforce unit scope; only global administrators may add/remove hosts.
-- Old UNIHUB_ALLOWED_* / UNIHUB_ALLOW_PRIVATE_HOSTS environment values are no longer used.
-- Add approved hosts per institution in the app before reading an existing source.
