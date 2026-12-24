\set ON_ERROR_STOP on
insert into auth.users(id,email) values ('11111111-1111-4111-8111-111111111111','foryourtravel17@gmail.com');
insert into public.ae_paper_accounts(user_id,client_id,state,updated_at)
values ('11111111-1111-4111-8111-111111111111',null,'{"positions":[],"history":[],"lastBar":{},"auto":true}'::jsonb,clock_timestamp()-interval '2 seconds');
grant select on public.ae_paper_worker_lock,public.ae_paper_trade_events to service_role;
set role service_role;

-- Null and out-of-range leases fail closed.
do $$ begin
 begin perform public.ae_paper_worker_claim(null); raise exception 'null_lease_was_accepted';
 exception when others then if sqlerrm<>'invalid_lease' then raise; end if; end;
 begin perform public.ae_paper_worker_claim(301); raise exception 'oversized_lease_was_accepted';
 exception when others then if sqlerrm<>'invalid_lease' then raise; end if; end;
end $$;

-- A valid lease is exclusive until it expires or is released.
select public.ae_paper_worker_claim(90) as worker_token \gset
do $$ begin
 if public.ae_paper_worker_claim(90) is not null then raise exception 'worker_lock_not_exclusive'; end if;
end $$;

-- A valid snapshot and OPEN event commit atomically.
select updated_at as initial_version from public.ae_paper_accounts where user_id='11111111-1111-4111-8111-111111111111' \gset
select public.ae_paper_worker_commit(
 :'worker_token'::uuid,
 '11111111-1111-4111-8111-111111111111',
 :'initial_version'::timestamptz,
 '{"positions":[],"history":[],"lastBar":{"NIFTY:1h":3600},"auto":true}'::jsonb,
 '[{"event_key":"owner:NIFTY:1h:3600:OPEN","event_type":"OPEN","symbol":"NIFTY","timeframe":"1h","bar_time":3600,"payload":{"qty":1}}]'::jsonb
) as first_commit \gset
\if :first_commit
\else
  \echo 'first valid worker commit failed'
  \quit 1
\endif

-- Retrying the same event key is idempotent and updates only the current account version.
select updated_at as second_version from public.ae_paper_accounts where user_id='11111111-1111-4111-8111-111111111111' \gset
select public.ae_paper_worker_commit(
 :'worker_token'::uuid,
 '11111111-1111-4111-8111-111111111111',
 :'second_version'::timestamptz,
 '{"positions":[],"history":[],"lastBar":{"NIFTY:1h":3600},"auto":true}'::jsonb,
 '[{"event_key":"owner:NIFTY:1h:3600:OPEN","event_type":"OPEN","symbol":"NIFTY","timeframe":"1h","bar_time":3600,"payload":{"qty":1}}]'::jsonb
) as retry_commit \gset
\if :retry_commit
\else
  \echo 'idempotent retry failed'
  \quit 1
\endif
do $$ begin
 if (select count(*) from public.ae_paper_trade_events where event_key='owner:NIFTY:1h:3600:OPEN')<>1 then raise exception 'ledger_retry_not_idempotent'; end if;
end $$;

-- A stale expected version cannot overwrite the latest account snapshot.
do $$ begin
 if public.ae_paper_worker_commit(
  (select lock_token from public.ae_paper_worker_lock where id=true),
  '11111111-1111-4111-8111-111111111111',
  '2000-01-01T00:00:00Z'::timestamptz,
  '{"positions":[],"history":[],"lastBar":{},"auto":true}'::jsonb,
  '[]'::jsonb
 ) then raise exception 'stale_compare_and_swap_was_accepted'; end if;
end $$;

-- Invalid event types and overlarge batches fail atomically.
do $$ declare v_token uuid; v_version timestamptz; v_events jsonb;
begin
 select lock_token into v_token from public.ae_paper_worker_lock where id=true;
 select updated_at into v_version from public.ae_paper_accounts where user_id='11111111-1111-4111-8111-111111111111';
 begin
  perform public.ae_paper_worker_commit(v_token,'11111111-1111-4111-8111-111111111111',v_version,
   '{"positions":[],"history":[],"lastBar":{},"auto":true}'::jsonb,
   '[{"event_key":"bad","event_type":"INVALID","symbol":"NIFTY","timeframe":"1h","bar_time":3600,"payload":{}}]'::jsonb);
  raise exception 'invalid_event_was_accepted';
 exception when others then if sqlerrm<>'invalid_paper_event' then raise; end if; end;
 select jsonb_agg(jsonb_build_object('event_key','batch:'||i,'event_type','OPEN','symbol','NIFTY','timeframe','1h','bar_time',3600+i,'payload','{}'::jsonb)) into v_events from generate_series(1,201) i;
 begin
  perform public.ae_paper_worker_commit(v_token,'11111111-1111-4111-8111-111111111111',v_version,
   '{"positions":[],"history":[],"lastBar":{},"auto":true}'::jsonb,v_events);
  raise exception 'oversized_event_batch_was_accepted';
 exception when others then if sqlerrm<>'too_many_paper_events' then raise; end if; end;
 if (select count(*) from public.ae_paper_trade_events)<>1 then raise exception 'invalid_batch_partially_inserted'; end if;
end $$;
reset role;

-- Only the exact designated owner can read the snapshot through RLS.
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","email":"foryourtravel17@gmail.com","role":"authenticated"}',false);
do $$ begin
 if (select count(*) from public.ae_paper_accounts)<>1 then raise exception 'owner_cannot_read_own_account'; end if;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","email":"other@example.com","role":"authenticated"}',false);
do $$ begin
 if (select count(*) from public.ae_paper_accounts)<>0 then raise exception 'non_owner_can_read_account'; end if;
end $$;
reset role;

-- A mismatched token cannot release the worker lock; the live token can.
set role service_role;
do $$ declare v_token uuid;
begin
 select lock_token into v_token from public.ae_paper_worker_lock where id=true;
 if public.ae_paper_worker_release('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') then raise exception 'foreign_token_released_lock'; end if;
 if not public.ae_paper_worker_release(v_token) then raise exception 'owner_release_failed'; end if;
end $$;
reset role;
