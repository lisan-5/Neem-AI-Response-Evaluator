begin;
create table if not exists public.neem_sets (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  project text not null check(length(trim(project)) between 1 and 60),
  name text not null check(length(trim(name)) between 1 and 60),
  draft jsonb not null check(jsonb_typeof(draft)='object' and octet_length(draft::text)<=200000),
  updated_at timestamptz not null default now(),
  primary key(owner,id)
);
alter table public.neem_sets enable row level security;
revoke all on public.neem_sets from public,anon,authenticated;
grant select,insert,update,delete on public.neem_sets to authenticated;
create policy own_sets on public.neem_sets for all to authenticated
  using(owner=(select auth.uid())) with check(owner=(select auth.uid()));

create or replace function public.neem_usage() returns integer
language sql stable security definer set search_path='' as $$
  select coalesce((select requests from neem_private.daily_reviews
    where owner=auth.uid() and day=(now() at time zone 'UTC')::date),0)
$$;
revoke all on function public.neem_usage() from public,anon;
grant execute on function public.neem_usage() to authenticated;
commit;
