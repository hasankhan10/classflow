-- =============================================================================
-- ClassFlow — Staff Attendance Register (with monthly salary summary support)
-- Migration: 005_staff_attendance.sql
-- =============================================================================

create table if not exists public.staff_attendance (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles(id) on delete cascade,
  date date not null,
  status text not null
    check (status in ('present', 'absent', 'half_day', 'leave')),
  marked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint staff_attendance_unique_staff_date unique (staff_id, date)
);

create index if not exists idx_staff_attendance_date on public.staff_attendance (date);
create index if not exists idx_staff_attendance_staff_date on public.staff_attendance (staff_id, date desc);

alter table public.staff_attendance enable row level security;

-- Admin: full CRUD
create policy "staff_attendance_admin_all"
  on public.staff_attendance for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Clerk: view & mark staff attendance
create policy "staff_attendance_clerk_all"
  on public.staff_attendance for all
  to authenticated
  using (public.is_clerk())
  with check (public.is_clerk());

-- Teacher: read own attendance only
create policy "staff_attendance_teacher_select"
  on public.staff_attendance for select
  to authenticated
  using (public.is_teacher() and staff_id = auth.uid());
