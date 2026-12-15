-- Limit client table SELECT access to display fields only; token hashes stay server-side.
revoke select on public.ae_clients from authenticated;
grant select (
  id,name,phone,plan,access,capital,status,win_rate,trades,pnl_today,
  joined,ticket,curve,created_at,updated_at
) on public.ae_clients to authenticated;
