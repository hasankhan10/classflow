-- =============================================================================
-- ClassFlow — Staff Payroll (connected to staff_attendance & expenses)
-- Migration: 009_staff_payroll.sql
-- =============================================================================

-- 1. Base monthly salary on staff profiles
alter table public.profiles
  add column if not exists monthly_salary numeric(12,2) not null default 0;

-- 2. Monthly staff payroll records (Admin-only)
create table if not exists public.staff_payroll (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  base_salary numeric(12,2) not null default 0,
  present_days integer not null default 0,
  late_days integer not null default 0,
  half_days integer not null default 0,
  absent_days integer not null default 0,
  leave_days integer not null default 0,
  bonus numeric(12,2) not null default 0,
  deduction numeric(12,2) not null default 0,
  net_pay numeric(12,2) not null default 0,
  status text not null default 'paid' check (status in ('paid')),
  payment_mode text not null default 'bank' check (payment_mode in ('cash', 'upi', 'bank')),
  paid_at timestamptz not null default now(),
  paid_by uuid references public.profiles(id) on delete set null,
  expense_id uuid references public.expenses(id) on delete set null,
  notes text,
  unique (staff_id, month)
);

create index if not exists idx_staff_payroll_month on public.staff_payroll(month);
create index if not exists idx_staff_payroll_staff on public.staff_payroll(staff_id);

alter table public.staff_payroll enable row level security;

drop policy if exists "staff_payroll_admin_all" on public.staff_payroll;
create policy "staff_payroll_admin_all" on public.staff_payroll
  for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
        and p.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
        and p.is_active = true
    )
  );
