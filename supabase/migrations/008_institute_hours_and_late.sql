-- =============================================================================
-- ClassFlow — Institute Hours, Late Attendance (>3h after open), Admin-Only View
-- Migration: 008_institute_hours_and_late.sql
-- =============================================================================

-- 1. Add institute open/close hours & open toggle to settings
alter table public.settings
  add column if not exists open_time text not null default '09:00',
  add column if not exists close_time text not null default '17:00',
  add column if not exists is_open boolean not null default true;

-- 2. Allow 'late' status on staff_attendance
alter table public.staff_attendance
  drop constraint if exists staff_attendance_status_check;

alter table public.staff_attendance
  add constraint staff_attendance_status_check
  check (status in ('present', 'late', 'absent', 'half_day', 'leave'));

-- 3. Privacy rule: ONLY Admin can view staff_attendance (drop staff self-select)
drop policy if exists "staff_attendance_self_select" on public.staff_attendance;
