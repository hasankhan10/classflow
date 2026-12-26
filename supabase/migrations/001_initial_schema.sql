-- =============================================================================
-- ClassFlow — Initial Database Schema & Row Level Security (RLS)
-- Migration: 001_initial_schema.sql
-- Supports: Home Tuitions | Coaching Institutes | Small-to-Mid Schools
-- =============================================================================

-- Enable pgcrypto for gen_random_uuid() (enabled by default on Supabase)
create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. TABLES
-- =============================================================================

-- 1.1 Institute white-label settings (single-row config per deployment)
create table if not exists public.settings (
  id uuid primary key default gen_random_uuid(),
  institute_name text not null default 'ClassFlow Academy',
  logo_url text,
  address text,
  phone text,
  upi_id text,
  theme_color text not null default '#4F46E5'
    check (theme_color ~ '^#[0-9A-Fa-f]{6}$'),
  mode text not null default 'coaching'
    check (mode in ('tuition', 'coaching', 'school')),
  modules jsonb not null default '{
    "parentPortal": true,
    "multiTeacher": true,
    "frontDesk": true,
    "mockTests": true,
    "enquiries": true
  }'::jsonb,
  updated_at timestamptz not null default now()
);

-- 1.2 Staff profiles (linked 1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text,
  role text not null default 'teacher'
    check (role in ('admin', 'teacher', 'clerk')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 1.3 Learning groups (Batches for coaching/tuition, Class & Section for schools)
create table if not exists public.learning_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  timing text,
  default_fee numeric(12, 2) not null default 0 check (default_fee >= 0),
  teacher_id uuid references public.profiles(id) on delete set null,
  status text not null default 'active'
    check (status in ('active', 'upcoming', 'archived')),
  created_at timestamptz not null default now()
);

-- 1.4 Students (with unique portal_token for zero-app parent/student magic link)
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  admission_no text unique,
  full_name text not null,
  photo_url text,
  phone text,
  guardian_name text,
  guardian_phone text,
  address text,
  join_date date not null default current_date,
  portal_token uuid not null unique default gen_random_uuid(),
  status text not null default 'active'
    check (status in ('active', 'inactive', 'archived')),
  created_at timestamptz not null default now()
);

-- 1.5 Enrollments (many-to-many: 1 student in multiple batches or 1 class)
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  group_id uuid not null references public.learning_groups(id) on delete cascade,
  custom_fee numeric(12, 2) check (custom_fee is null or custom_fee >= 0),
  joined_at date not null default current_date,
  status text not null default 'active'
    check (status in ('active', 'paused', 'completed', 'withdrawn')),
  unique (student_id, group_id)
);

-- 1.6 Attendance (one record per student per group per date)
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  group_id uuid not null references public.learning_groups(id) on delete cascade,
  date date not null,
  status text not null
    check (status in ('present', 'absent', 'late')),
  marked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint attendance_unique_student_group_date unique (student_id, group_id, date)
);

-- 1.7 Payments (fee receipts in INR)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  receipt_no text not null unique,
  student_id uuid not null references public.students(id) on delete restrict,
  group_id uuid references public.learning_groups(id) on delete set null,
  amount_paid numeric(12, 2) not null check (amount_paid > 0),
  payment_mode text not null
    check (payment_mode in ('cash', 'upi', 'bank')),
  payment_date date not null default current_date,
  notes text,
  collected_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 1.8 Expenses
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  amount numeric(12, 2) not null check (amount > 0),
  expense_date date not null default current_date,
  notes text,
  logged_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 1.9 Homework & Test Marks (scores JSONB maps student_id -> numeric score)
create table if not exists public.homework_and_marks (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.learning_groups(id) on delete cascade,
  type text not null
    check (type in ('homework', 'test_mark')),
  title text not null,
  max_marks numeric(8, 2) check (max_marks is null or max_marks > 0),
  scores jsonb not null default '{}'::jsonb,
  content text,
  due_date date,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 1.10 Enquiries / Admissions Pipeline
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  student_name text not null,
  phone text not null,
  interested_group text,
  source text,
  demo_date date,
  status text not null default 'new'
    check (status in ('new', 'demo_scheduled', 'admitted', 'closed')),
  notes text,
  created_at timestamptz not null default now()
);

-- =============================================================================
-- 2. INDEXES (query & RLS performance)
-- =============================================================================

create index if not exists idx_learning_groups_teacher_id on public.learning_groups (teacher_id);
create index if not exists idx_students_portal_token on public.students (portal_token);
create index if not exists idx_students_status on public.students (status);
create index if not exists idx_enrollments_student_id on public.enrollments (student_id);
create index if not exists idx_enrollments_group_id on public.enrollments (group_id);
create index if not exists idx_attendance_group_date on public.attendance (group_id, date desc);
create index if not exists idx_attendance_student_date on public.attendance (student_id, date desc);
create index if not exists idx_payments_student_id on public.payments (student_id);
create index if not exists idx_payments_group_id on public.payments (group_id);
create index if not exists idx_payments_date on public.payments (payment_date desc);
create index if not exists idx_expenses_date on public.expenses (expense_date desc);
create index if not exists idx_homework_marks_group_id on public.homework_and_marks (group_id, created_at desc);
create index if not exists idx_enquiries_status on public.enquiries (status);

-- =============================================================================
-- 3. TRIGGERS (updated_at & auto-profile provisioning)
-- =============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_settings_updated_at on public.settings;
create trigger trg_settings_updated_at
  before update on public.settings
  for each row execute function public.set_updated_at();

-- Automatically create a profiles row when a new auth.users record is created.
-- Defaults to least-privilege role 'teacher' unless a valid role is explicitly set
-- in raw_app_meta_data (admin-only metadata in Supabase Auth).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_full_name text;
begin
  v_role := coalesce(new.raw_app_meta_data ->> 'role', 'teacher');
  if v_role not in ('admin', 'teacher', 'clerk') then
    v_role := 'teacher';
  end if;

  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, 'User'), '@', 1)
  );

  insert into public.profiles (id, full_name, email, phone, role, is_active)
  values (
    new.id,
    v_full_name,
    coalesce(new.email, ''),
    new.raw_user_meta_data ->> 'phone',
    v_role,
    true
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- 4. RLS HELPER FUNCTIONS (SECURITY DEFINER, recursion-safe)
-- =============================================================================

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid()
    and p.is_active = true
  limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'teacher', false);
$$;

create or replace function public.is_clerk()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'clerk', false);
$$;

create or replace function public.teacher_owns_group(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.learning_groups lg
    where lg.id = target_group_id
      and lg.teacher_id = auth.uid()
      and public.is_teacher()
  );
$$;

create or replace function public.teacher_has_student(target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.enrollments e
    join public.learning_groups lg on lg.id = e.group_id
    where e.student_id = target_student_id
      and lg.teacher_id = auth.uid()
      and public.is_teacher()
  );
$$;

revoke all on function public.current_user_role() from public, anon;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_teacher() from public, anon;
revoke all on function public.is_clerk() from public, anon;
revoke all on function public.teacher_owns_group(uuid) from public, anon;
revoke all on function public.teacher_has_student(uuid) from public, anon;

grant execute on function public.current_user_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_teacher() to authenticated;
grant execute on function public.is_clerk() to authenticated;
grant execute on function public.teacher_owns_group(uuid) to authenticated;
grant execute on function public.teacher_has_student(uuid) to authenticated;

-- =============================================================================
-- 5. ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- =============================================================================

alter table public.settings enable row level security;
alter table public.profiles enable row level security;
alter table public.learning_groups enable row level security;
alter table public.students enable row level security;
alter table public.enrollments enable row level security;
alter table public.attendance enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.homework_and_marks enable row level security;
alter table public.enquiries enable row level security;

-- =============================================================================
-- 6. RLS POLICIES
-- Note: Parent/Student portal reads bypass RLS safely on the server ONLY via
--       the service role key inside /api/portal/[token] after validating token.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 6.1 settings
-- Admin: full CRUD | Clerk: read-only (for branding/UPI receipts) | Teacher: NO access
-- -----------------------------------------------------------------------------
create policy "settings_admin_all"
  on public.settings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "settings_clerk_select"
  on public.settings for select
  to authenticated
  using (public.is_clerk());

-- -----------------------------------------------------------------------------
-- 6.2 profiles
-- Admin: full CRUD | Teacher: own row | Clerk: own row + teacher roster (read)
-- -----------------------------------------------------------------------------
create policy "profiles_admin_all"
  on public.profiles for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "profiles_self_select"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

create policy "profiles_clerk_select_teachers"
  on public.profiles for select
  to authenticated
  using (public.is_clerk() and role = 'teacher');

-- -----------------------------------------------------------------------------
-- 6.3 learning_groups
-- Admin: full CRUD | Teacher: assigned only (read) | Clerk: all (read)
-- -----------------------------------------------------------------------------
create policy "learning_groups_admin_all"
  on public.learning_groups for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "learning_groups_teacher_select"
  on public.learning_groups for select
  to authenticated
  using (public.is_teacher() and teacher_id = auth.uid());

create policy "learning_groups_clerk_select"
  on public.learning_groups for select
  to authenticated
  using (public.is_clerk());

-- -----------------------------------------------------------------------------
-- 6.4 students
-- Admin: full CRUD | Clerk: full CRUD | Teacher: enrolled in assigned groups (read)
-- -----------------------------------------------------------------------------
create policy "students_admin_all"
  on public.students for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "students_clerk_all"
  on public.students for all
  to authenticated
  using (public.is_clerk())
  with check (public.is_clerk());

create policy "students_teacher_select_assigned"
  on public.students for select
  to authenticated
  using (public.teacher_has_student(id));

-- -----------------------------------------------------------------------------
-- 6.5 enrollments
-- Admin: full CRUD | Clerk: full CRUD | Teacher: assigned groups (read)
-- -----------------------------------------------------------------------------
create policy "enrollments_admin_all"
  on public.enrollments for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "enrollments_clerk_all"
  on public.enrollments for all
  to authenticated
  using (public.is_clerk())
  with check (public.is_clerk());

create policy "enrollments_teacher_select_assigned"
  on public.enrollments for select
  to authenticated
  using (public.teacher_owns_group(group_id));

-- -----------------------------------------------------------------------------
-- 6.6 attendance
-- Admin: full CRUD | Teacher: SELECT/INSERT/UPDATE for assigned groups | Clerk: read
-- -----------------------------------------------------------------------------
create policy "attendance_admin_all"
  on public.attendance for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "attendance_teacher_select_assigned"
  on public.attendance for select
  to authenticated
  using (public.teacher_owns_group(group_id));

create policy "attendance_teacher_insert_assigned"
  on public.attendance for insert
  to authenticated
  with check (
    public.teacher_owns_group(group_id)
    and marked_by = auth.uid()
  );

create policy "attendance_teacher_update_assigned"
  on public.attendance for update
  to authenticated
  using (public.teacher_owns_group(group_id))
  with check (
    public.teacher_owns_group(group_id)
    and marked_by = auth.uid()
  );

create policy "attendance_clerk_select"
  on public.attendance for select
  to authenticated
  using (public.is_clerk());

-- -----------------------------------------------------------------------------
-- 6.7 payments
-- Admin: full CRUD | Clerk: SELECT/INSERT/UPDATE (NO DELETE) | Teacher: NO access
-- -----------------------------------------------------------------------------
create policy "payments_admin_all"
  on public.payments for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "payments_clerk_select"
  on public.payments for select
  to authenticated
  using (public.is_clerk());

create policy "payments_clerk_insert"
  on public.payments for insert
  to authenticated
  with check (
    public.is_clerk()
    and (collected_by is null or collected_by = auth.uid())
  );

create policy "payments_clerk_update"
  on public.payments for update
  to authenticated
  using (public.is_clerk())
  with check (public.is_clerk());

-- -----------------------------------------------------------------------------
-- 6.8 expenses
-- Admin: full CRUD | Clerk: full CRUD | Teacher: NO access
-- -----------------------------------------------------------------------------
create policy "expenses_admin_all"
  on public.expenses for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "expenses_clerk_all"
  on public.expenses for all
  to authenticated
  using (public.is_clerk())
  with check (public.is_clerk());

-- -----------------------------------------------------------------------------
-- 6.9 homework_and_marks
-- Admin: full CRUD | Teacher: CRUD on assigned groups | Clerk: NO access
-- -----------------------------------------------------------------------------
create policy "homework_and_marks_admin_all"
  on public.homework_and_marks for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "homework_and_marks_teacher_select"
  on public.homework_and_marks for select
  to authenticated
  using (public.teacher_owns_group(group_id));

create policy "homework_and_marks_teacher_insert"
  on public.homework_and_marks for insert
  to authenticated
  with check (
    public.teacher_owns_group(group_id)
    and created_by = auth.uid()
  );

create policy "homework_and_marks_teacher_update"
  on public.homework_and_marks for update
  to authenticated
  using (public.teacher_owns_group(group_id))
  with check (public.teacher_owns_group(group_id));

create policy "homework_and_marks_teacher_delete"
  on public.homework_and_marks for delete
  to authenticated
  using (public.teacher_owns_group(group_id));

-- -----------------------------------------------------------------------------
-- 6.10 enquiries
-- Admin: full CRUD | Clerk: full CRUD | Teacher: NO access
-- -----------------------------------------------------------------------------
create policy "enquiries_admin_all"
  on public.enquiries for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "enquiries_clerk_all"
  on public.enquiries for all
  to authenticated
  using (public.is_clerk())
  with check (public.is_clerk());
