begin;
create extension if not exists pg_net with schema extensions;

create table public.neem_access_requests (
  email text not null,
  plan text not null check (plan in ('Pro','Team')),
  message text not null,
  requested_at timestamptz not null default now(),
  notification_id bigint,
  primary key(email,plan)
);
alter table public.neem_access_requests enable row level security;
revoke all on public.neem_access_requests from public,anon,authenticated;
create index access_recent on public.neem_access_requests(requested_at);

create table neem_private.access_recipient (
  singleton boolean primary key default true check(singleton),
  destination text not null
);
revoke all on neem_private.access_recipient from public,anon,authenticated;

create function public.request_neem_access(email text,plan text,message text default '')
returns boolean language plpgsql security definer set search_path='' as $$
declare
  address text := lower(trim(email));
  recipient text;
  delivery bigint;
begin
  if address is null or length(address)>254 or address !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
     or plan is null or plan not in ('Pro','Team') or length(coalesce(message,''))>600 then
    raise exception 'Invalid request' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(927414);
  if (select count(*) from public.neem_access_requests where requested_at>now()-interval '10 minutes')>=30 then
    return false;
  end if;
  insert into public.neem_access_requests(email,plan,message)
    values(address,plan,trim(coalesce(message,''))) on conflict do nothing;
  if not found then return true; end if;
  select destination into recipient from neem_private.access_recipient;
  if recipient is not null then
    begin
      select net.http_post(
        url:='https://formsubmit.co/ajax/'||recipient,
        headers:='{"Content-Type":"application/json","Accept":"application/json","Origin":"https://neem-ai.vercel.app","Referer":"https://neem-ai.vercel.app/"}'::jsonb,
        body:=jsonb_build_object('_subject','Neem early access request', 'Plan',plan,
          'Next step','Open neem_access_requests in the Neem Supabase dashboard to see the address and message.'),
        timeout_milliseconds:=15000
      ) into delivery;
      update public.neem_access_requests r set notification_id=delivery
        where r.email=address and r.plan=request_neem_access.plan;
    exception when others then
      raise warning 'Could not queue Neem notification';
    end;
  end if;
  return true;
end;
$$;
revoke all on function public.request_neem_access(text,text,text) from public;
grant execute on function public.request_neem_access(text,text,text) to anon,authenticated;
commit;
