create table if not exists public.ae_paper_worker_lock (
 id boolean primary key default true check(id=true), lock_token uuid, locked_until timestamptz, updated_at timestamptz not null default now()
);
insert into public.ae_paper_worker_lock(id) values(true) on conflict(id) do nothing;
alter table public.ae_paper_worker_lock enable row level security;
revoke all on public.ae_paper_worker_lock from anon,authenticated;

create table if not exists public.ae_paper_trade_events (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 event_key text not null,
 event_type text not null check(event_type in ('OPEN','CLOSE')),
 symbol text not null check(symbol in ('NIFTY','BANKNIFTY','BTCUSDT','ETHUSDT')),
 timeframe text not null check(timeframe in ('15m','1h','1d')),
 bar_time bigint not null,
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 created_at timestamptz not null default now(),
 constraint ae_paper_trade_events_user_event_unique unique(user_id,event_key)
);
create index if not exists ae_paper_trade_events_user_created_idx on public.ae_paper_trade_events(user_id,created_at desc);
alter table public.ae_paper_trade_events enable row level security;
revoke all on public.ae_paper_trade_events from anon,authenticated;
grant select on public.ae_paper_trade_events to authenticated;
create policy ae_paper_trade_events_owner_read on public.ae_paper_trade_events
 for select to authenticated using(user_id=(select auth.uid()));

create or replace function public.ae_paper_worker_claim(p_lease_seconds integer default 90)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_token uuid := null;
begin
 if p_lease_seconds<15 or p_lease_seconds>300 then raise exception 'invalid_lease'; end if;
 update public.ae_paper_worker_lock set lock_token=gen_random_uuid(),locked_until=now()+make_interval(secs=>p_lease_seconds),updated_at=now()
 where id=true and (locked_until is null or locked_until<now()) returning lock_token into v_token;
 return v_token;
end; $$;
revoke all on function public.ae_paper_worker_claim(integer) from public,anon,authenticated;
grant execute on function public.ae_paper_worker_claim(integer) to service_role;

create or replace function public.ae_paper_worker_commit(p_lock_token uuid,p_user_id uuid,p_expected_updated_at timestamptz,p_state jsonb,p_events jsonb default '[]'::jsonb)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_account public.ae_paper_accounts%rowtype;
begin
 if jsonb_typeof(p_state)<>'object' or jsonb_typeof(p_state->'positions')<>'array' or jsonb_typeof(p_state->'history')<>'array'
 or jsonb_typeof(p_state->'lastBar')<>'object' or jsonb_array_length(p_state->'positions')>3
 or jsonb_array_length(p_state->'history')>100 or pg_column_size(p_state)>262144 or jsonb_typeof(p_events)<>'array'
 then raise exception 'invalid_paper_state'; end if;
 perform 1 from public.ae_paper_worker_lock where id=true and lock_token=p_lock_token and locked_until>now() for update;
 if not found then return false; end if;
 select * into v_account from public.ae_paper_accounts where user_id=p_user_id for update;
 if not found or v_account.updated_at is distinct from p_expected_updated_at then return false; end if;
 if jsonb_array_length(p_events)>200 then raise exception 'too_many_paper_events'; end if;
 if exists (
  select 1 from jsonb_array_elements(p_events) e
  where jsonb_typeof(e)<>'object'
   or jsonb_typeof(e->'event_key')<>'string'
   or length(btrim(coalesce(e->>'event_key','')))=0
   or length(e->>'event_key')>256
   or e->>'event_type' not in ('OPEN','CLOSE')
   or e->>'symbol' not in ('NIFTY','BANKNIFTY','BTCUSDT','ETHUSDT')
   or e->>'timeframe' not in ('15m','1h','1d')
   or jsonb_typeof(e->'bar_time')<>'number'
   or (e->>'bar_time') !~ '^[0-9]{1,18}
 update public.ae_paper_accounts set state=p_state,updated_at=now() where user_id=p_user_id;
 return true;
end; $$;
revoke all on function public.ae_paper_worker_commit(uuid,uuid,timestamptz,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.ae_paper_worker_commit(uuid,uuid,timestamptz,jsonb,jsonb) to service_role;

create or replace function public.ae_paper_worker_release(p_lock_token uuid)
returns boolean language sql security definer set search_path=''
as $$ update public.ae_paper_worker_lock set lock_token=null,locked_until=null,updated_at=now() where id=true and lock_token=p_lock_token returning true; $$;
revoke all on function public.ae_paper_worker_release(uuid) from public,anon,authenticated;
grant execute on function public.ae_paper_worker_release(uuid) to service_role;
comment on table public.ae_paper_trade_events is 'Append-only idempotent ledger for illustrative paper trades; not broker execution or audited financial records.';

   or (e->>'bar_time')::numeric<=0
   or jsonb_typeof(e->'payload')<>'object'
 ) then raise exception 'invalid_paper_event'; end if;
 insert into public.ae_paper_trade_events(user_id,event_key,event_type,symbol,timeframe,bar_time,payload)
 select p_user_id,e->>'event_key',e->>'event_type',e->>'symbol',e->>'timeframe',(e->>'bar_time')::bigint,e->'payload'
 from jsonb_array_elements(p_events) e
 on conflict(user_id,event_key) do nothing;
 update public.ae_paper_accounts set state=p_state,updated_at=now() where user_id=p_user_id;
 return true;
end; $$;
revoke all on function public.ae_paper_worker_commit(uuid,uuid,timestamptz,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.ae_paper_worker_commit(uuid,uuid,timestamptz,jsonb,jsonb) to service_role;

create or replace function public.ae_paper_worker_release(p_lock_token uuid)
returns boolean language sql security definer set search_path=''
as $$ update public.ae_paper_worker_lock set lock_token=null,locked_until=null,updated_at=now() where id=true and lock_token=p_lock_token returning true; $$;
revoke all on function public.ae_paper_worker_release(uuid) from public,anon,authenticated;
grant execute on function public.ae_paper_worker_release(uuid) to service_role;
comment on table public.ae_paper_trade_events is 'Append-only idempotent ledger for illustrative paper trades; not broker execution or audited financial records.';
