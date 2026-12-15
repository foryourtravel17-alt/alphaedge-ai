-- Secure bearer-token storage for AlphaEdge client dashboard links.
-- Client tokens are never stored in plaintext.
alter table public.ae_clients
  add column if not exists access_token_hash text;

update public.ae_clients
set access_token_hash = '1efdf4a70a2c6770464e1198dfe2796582ebccd1a46a54242ad4c5924a56d10b'
where id = 'CL-4471' and access_token_hash is null;

update public.ae_clients
set access_token_hash = 'b4070eece5123142175fe4b2206a6c051d246253514caa3680a932b9c97c31c7'
where id = 'CL-4482' and access_token_hash is null;

insert into public.ae_clients
(id,name,phone,plan,access,capital,status,win_rate,trades,pnl_today,joined,ticket,curve,access_token_hash)
values
('CL-4471','Rahul K.','9876543210','STARTER',false,0,'AWAITING_PAYMENT',0,0,0,'2026-12-15','AE-TK-4471','[]'::jsonb,
 '1efdf4a70a2c6770464e1198dfe2796582ebccd1a46a54242ad4c5924a56d10b'),
('CL-4482','Sneha D.','9876501234','PRIME',true,4500,'ACTIVE',78.4,126,184.5,'2026-12-10','AE-TK-4482',
 '[4200,4218,4209,4240,4232,4265,4254,4280,4272,4298,4310,4302,4335,4320,4350,4342,4368,4380,4372,4405,4390,4420,4412,4445,4432,4460,4452,4480,4470,4500]'::jsonb,
 'b4070eece5123142175fe4b2206a6c051d246253514caa3680a932b9c97c31c7')
on conflict (id) do update
set access_token_hash = coalesce(public.ae_clients.access_token_hash, excluded.access_token_hash);
