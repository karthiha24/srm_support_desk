-- AI provider settings for Support Desk
-- Run this in the Supabase SQL Editor.

begin;

create table public.ai_providers (
  name text primary key,
  address text not null,
  model text not null,
  secret text not null,
  hint text not null,
  active boolean not null default false
);

-- Row level security: enabled with no policies, so only service_role
-- (which bypasses RLS) can read or write this table.
alter table public.ai_providers enable row level security;

revoke all on table public.ai_providers from public, anon, authenticated;

grant select, insert, update, delete on table public.ai_providers
  to service_role;

commit;
