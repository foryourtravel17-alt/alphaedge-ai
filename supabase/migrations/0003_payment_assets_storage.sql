-- // FILE: supabase/migrations/0003_payment_assets_storage.sql
insert into storage.buckets (id, name, public)
values ('payment-assets', 'payment-assets', true)
on conflict (id) do update set public = true;

create policy "payment assets public read"
on storage.objects for select
to public
using (bucket_id = 'payment-assets');

create policy "payment assets admin insert"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'payment-assets'
  and exists (
    select 1 from public.ae_profiles p
    where p.user_id = auth.uid() and p.role = 'admin'
  )
);

create policy "payment assets admin update"
on storage.objects for update
to authenticated
using (
  bucket_id = 'payment-assets'
  and exists (
    select 1 from public.ae_profiles p
    where p.user_id = auth.uid() and p.role = 'admin'
  )
)
with check (
  bucket_id = 'payment-assets'
  and exists (
    select 1 from public.ae_profiles p
    where p.user_id = auth.uid() and p.role = 'admin'
  )
);

create policy "payment assets admin delete"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'payment-assets'
  and exists (
    select 1 from public.ae_profiles p
    where p.user_id = auth.uid() and p.role = 'admin'
  )
);
