-- =============================================================================
-- ClassFlow — Subjects & Weekly Routine / Timetable
-- Migration: 003_subjects_and_routines.sql
-- =============================================================================

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  code text,
  created_at timestamptz not null default now()
);

create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.learning_groups(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid references public.profiles(id) on delete set null,
  day_of_week text not null
    check (day_of_week in ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')),
  start_time text not null,
  end_time text not null,
  room text,
  created_at timestamptz not null default now()
);

create index if not exists idx_routines_group_day on public.routines (group_id, day_of_week, start_time);

alter table public.subjects enable row level security;
alter table public.routines enable row level security;

-- Subjects: Admin & Clerk full CRUD; Teacher read-only
create policy "subjects_admin_clerk_all"
  on public.subjects for all
  to authenticated
  using (public.is_admin() or public.is_clerk())
  with check (public.is_admin() or public.is_clerk());

create policy "subjects_teacher_select"
  on public.subjects for select
  to authenticated
  using (public.is_teacher());

-- Routines: Admin & Clerk full CRUD; Teacher read own assigned periods
create policy "routines_admin_clerk_all"
  on public.routines for all
  to authenticated
  using (public.is_admin() or public.is_clerk())
  with check (public.is_admin() or public.is_clerk());

create policy "routines_teacher_select"
  on public.routines for select
  to authenticated
  using (public.is_teacher() and teacher_id = auth.uid());
