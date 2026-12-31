-- =============================================================================
-- ClassFlow — Saved Marksheets (Term 1, 2, 3) with Final Auto-Calculation
-- Migration: 010_marksheets.sql
-- =============================================================================

create table if not exists public.marksheets (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  group_id uuid not null references public.learning_groups(id) on delete cascade,
  session text not null,
  term text not null check (term in ('term1', 'term2', 'term3')),
  entries jsonb not null default '[]'::jsonb,
  total_obtained numeric(10,2) not null default 0,
  total_max numeric(10,2) not null default 0,
  percentage numeric(5,2) not null default 0,
  grade text not null default 'E',
  remarks text,
  created_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (student_id, group_id, session, term)
);

create index if not exists idx_marksheets_group_session_term
  on public.marksheets(group_id, session, term);
create index if not exists idx_marksheets_student
  on public.marksheets(student_id);

alter table public.marksheets enable row level security;

drop policy if exists "marksheets_admin_clerk_all" on public.marksheets;
create policy "marksheets_admin_clerk_all" on public.marksheets
  for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'clerk')
        and p.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'clerk')
        and p.is_active = true
    )
  );
