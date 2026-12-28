-- =============================================================================
-- ClassFlow — QR Staff Attendance (replaces manual-only v1)
-- Migration: 007_staff_qr_attendance.sql
-- =============================================================================

-- Cleanly replace previous staff_attendance table
drop table if exists public.staff_attendance cascade;

create table public.staff_attendance (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles(id) on delete cascade,
  date date not null,
  status text not null
    check (status in ('present', 'absent', 'half_day', 'leave')),
  method text not null default 'manual'
    check (method in ('qr', 'manual')),
  checked_in_at timestamptz,
  marked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint staff_attendance_unique_staff_date unique (staff_id, date)
);

create index idx_staff_attendance_date on public.staff_attendance (date);
create index idx_staff_attendance_staff_date on public.staff_attendance (staff_id, date desc);

alter table public.staff_attendance enable row level security;

create policy "staff_attendance_admin_all"
  on public.staff_attendance for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "staff_attendance_self_select"
  on public.staff_attendance for select
  to authenticated
  using (staff_id = auth.uid());

-- Permanent wall-poster QR token on settings (Admin can regenerate anytime)
alter table public.settings
  add column if not exists attendance_qr_token uuid unique default gen_random_uuid();

update public.settings
  set attendance_qr_token = gen_random_uuid()
  where attendance_qr_token is null;
