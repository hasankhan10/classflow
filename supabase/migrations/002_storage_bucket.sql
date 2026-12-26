-- =============================================================================
-- ClassFlow — Storage Bucket for Student Photos & Institute Logo
-- Migration: 002_storage_bucket.sql
-- =============================================================================

insert into storage.buckets (id, name, public)
values ('classflow-assets', 'classflow-assets', true)
on conflict (id) do nothing;

-- Public read for logos & student photos (bucket URLs use random UUID paths)
create policy "classflow_assets_public_read"
  on storage.objects for select
  to public
  using (bucket_id = 'classflow-assets');

-- Admin & Clerk can upload student photos; only Admin can overwrite institute logo
create policy "classflow_assets_staff_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'classflow-assets'
    and (
      public.is_admin()
      or (public.is_clerk() and name like 'students/%')
    )
  );

create policy "classflow_assets_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'classflow-assets' and public.is_admin())
  with check (bucket_id = 'classflow-assets' and public.is_admin());

create policy "classflow_assets_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'classflow-assets' and public.is_admin());
