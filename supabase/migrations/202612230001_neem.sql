begin;
create table public.neem_runs (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null check(id ~ '^run-[0-9-]{1,60}$'),
  name text not null check(length(name) between 1 and 60),
  snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=2000000),
  updated_at timestamptz not null default now(),
  primary key(owner,id)
);
alter table public.neem_runs enable row level security;
revoke all on public.neem_runs from public,anon,authenticated;
grant select,insert,update,delete on public.neem_runs to authenticated;
create policy own_runs on public.neem_runs for all to authenticated
  using(owner=(select auth.uid())) with check(owner=(select auth.uid()));

create schema if not exists neem_private;
revoke all on schema neem_private from public,anon,authenticated;
create table neem_private.daily_reviews (
  owner uuid not null references auth.users(id) on delete cascade,
  day date not null,
  requests int not null,
  primary key(owner,day)
);
create function public.claim_neem_review() returns boolean
language plpgsql security definer set search_path='' as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'UTC')::date;
begin
  if uid is null or coalesce(auth.jwt()->>'is_anonymous','false') <> 'false' then return false; end if;
  perform pg_advisory_xact_lock(927413);
  if (select sum(requests) from neem_private.daily_reviews where day=today)>=100 then return false; end if;
  insert into neem_private.daily_reviews as counts values(uid,today,1)
    on conflict(owner,day) do update set requests=counts.requests+1 where counts.requests<5;
  return found;
end;
$$;
revoke all on function public.claim_neem_review() from public,anon;
grant execute on function public.claim_neem_review() to authenticated;
commit;
