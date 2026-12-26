-- =============================================================================
-- ClassFlow — Notices / Circular Board
-- Migration: 004_notices.sql
-- =============================================================================

create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  category text not null default 'general'
    check (category in ('general', 'holiday', 'exam', 'ptm')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.notices enable row level security;

create policy "notices_admin_clerk_all"
  on public.notices for all
  to authenticated
  using (public.is_admin() or public.is_clerk())
  with check (public.is_admin() or public.is_clerk());

create policy "notices_teacher_select"
  on public.notices for select
  to authenticated
  using (public.is_teacher());
