-- =============================================================================
-- ClassFlow — Realistic Indian Sample Seed Data
-- Run after supabase/migrations/001_initial_schema.sql
-- Safe to re-run (uses fixed UUIDs + ON CONFLICT DO NOTHING)
-- =============================================================================
--
-- TIP: After creating users in Supabase Auth (Authentication → Users),
-- assign their roles in `profiles`:
--   update public.profiles set role = 'admin'   where email = 'admin@classflow.in';
--   update public.profiles set role = 'teacher' where email = 'rohan.k@classflow.in';
--   update public.profiles set role = 'clerk'   where email = 'desk@classflow.in';
--
-- And assign the teacher to learning groups:
--   update public.learning_groups
--   set teacher_id = (select id from public.profiles where email = 'rohan.k@classflow.in')
--   where name in ('Batch A - Physics', 'Foundation 9A');
-- =============================================================================

-- 1. White-Label Settings
insert into public.settings (
  id,
  institute_name,
  logo_url,
  address,
  phone,
  upi_id,
  theme_color,
  mode,
  modules
) values (
  '00000000-0000-4000-8000-000000000001',
  'ClassFlow Academy',
  null,
  '402, Sapphire Heights, FC Road, Shivajinagar, Pune, Maharashtra 411005',
  '+91 98201 44000',
  'classflowacademy@icici',
  '#4F46E5',
  'coaching',
  '{
    "parentPortal": true,
    "multiTeacher": true,
    "frontDesk": true,
    "mockTests": true,
    "enquiries": true
  }'::jsonb
) on conflict (id) do nothing;

-- 2. Learning Groups (Batches / Classes)
insert into public.learning_groups (id, name, timing, default_fee, teacher_id, status)
values
  ('10000000-0000-4000-8000-000000000001', 'Batch A - Physics',       'Mon, Wed, Fri • 04:30 PM – 06:00 PM', 4500.00, null, 'active'),
  ('10000000-0000-4000-8000-000000000002', 'Batch B - NEET Biology',  'Tue, Thu, Sat • 05:00 PM – 06:30 PM', 5000.00, null, 'active'),
  ('10000000-0000-4000-8000-000000000003', 'Class 10 - A',            'Mon–Fri • 09:00 AM – 10:30 AM',       3200.00, null, 'active'),
  ('10000000-0000-4000-8000-000000000004', 'Foundation 9A',           'Tue, Thu • 03:30 PM – 05:00 PM',      2800.00, null, 'active')
on conflict (id) do nothing;

-- 3. Students (with deterministic portal_token UUIDs for testing /api/portal/[token])
insert into public.students (
  id, admission_no, full_name, phone, guardian_name, guardian_phone, address, join_date, portal_token, status
) values
  ('20000000-0000-4000-8000-000000000001', 'CF-2026-001', 'Aarav Verma',       '+91 98201 44120', 'Suresh Verma',       '+91 98201 44121', 'Kothrud, Pune',              '2026-06-05', 'aaaaaaaa-0000-4000-8000-000000000001', 'active'),
  ('20000000-0000-4000-8000-000000000002', 'CF-2026-002', 'Diya Sharma',       '+91 98112 78204', 'Meera Sharma',       '+91 98112 78205', 'Baner, Pune',                '2026-06-08', 'aaaaaaaa-0000-4000-8000-000000000002', 'active'),
  ('20000000-0000-4000-8000-000000000003', 'CF-2026-003', 'Kabir Iyer',        '+91 99401 30519', 'Ramesh Iyer',        '+91 99401 30520', 'Deccan Gymkhana, Pune',      '2026-06-10', 'aaaaaaaa-0000-4000-8000-000000000003', 'active'),
  ('20000000-0000-4000-8000-000000000004', 'CF-2026-004', 'Anika Patel',       '+91 97250 11890', 'Hitesh Patel',       '+91 97250 11891', 'Aundh, Pune',                '2026-06-12', 'aaaaaaaa-0000-4000-8000-000000000004', 'active'),
  ('20000000-0000-4000-8000-000000000005', 'CF-2026-005', 'Vihaan Reddy',      '+91 90001 67234', 'Kavita Reddy',       '+91 90001 67235', 'Wakad, Pune',                '2026-07-01', 'aaaaaaaa-0000-4000-8000-000000000005', 'active'),
  ('20000000-0000-4000-8000-000000000006', 'CF-2026-006', 'Meera Krishnan',    '+91 94440 52910', 'Arjun Krishnan',     '+91 94440 52911', 'Model Colony, Pune',         '2026-07-04', 'aaaaaaaa-0000-4000-8000-000000000006', 'active'),
  ('20000000-0000-4000-8000-000000000007', 'CF-2026-007', 'Dev Malhotra',      '+91 98104 90421', 'Nitin Malhotra',     '+91 98104 90422', 'Viman Nagar, Pune',          '2026-07-10', 'aaaaaaaa-0000-4000-8000-000000000007', 'active'),
  ('20000000-0000-4000-8000-000000000008', 'CF-2026-008', 'Ishita Chatterjee', '+91 98301 22876', 'Subrata Chatterjee', '+91 98301 22877', 'Kalyani Nagar, Pune',        '2026-07-14', 'aaaaaaaa-0000-4000-8000-000000000008', 'active'),
  ('20000000-0000-4000-8000-000000000009', 'CF-2026-009', 'Reyansh Kulkarni',  '+91 98500 33219', 'Prakash Kulkarni',   '+91 98500 33220', 'Sadashiv Peth, Pune',        '2026-08-02', 'aaaaaaaa-0000-4000-8000-000000000009', 'active'),
  ('20000000-0000-4000-8000-000000000010', 'CF-2026-010', 'Saanvi Nair',       '+91 98901 55432', 'Vikram Nair',        '+91 98901 55433', 'Prabhat Road, Pune',         '2026-08-18', 'aaaaaaaa-0000-4000-8000-000000000010', 'inactive')
on conflict (id) do nothing;

-- 4. Enrollments (Aarav is enrolled in TWO batches to demonstrate M:N support)
insert into public.enrollments (id, student_id, group_id, custom_fee, joined_at, status)
values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', null,    '2026-06-05', 'active'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 2800.00, '2026-06-20', 'active'),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', null,    '2026-06-08', 'active'),
  ('30000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', null,    '2026-06-10', 'active'),
  ('30000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 4000.00, '2026-06-12', 'active'),
  ('30000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000004', null,    '2026-07-01', 'active'),
  ('30000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000002', null,    '2026-07-04', 'active'),
  ('30000000-0000-4000-8000-000000000008', '20000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000003', null,    '2026-07-10', 'active'),
  ('30000000-0000-4000-8000-000000000009', '20000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000004', null,    '2026-07-14', 'active'),
  ('30000000-0000-4000-8000-000000000010', '20000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000001', null,    '2026-08-02', 'active')
on conflict (student_id, group_id) do nothing;

-- 5. Attendance (recent December 2026 sessions)
insert into public.attendance (student_id, group_id, date, status)
values
  -- Batch A - Physics (Dec 21 & Dec 23)
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '2026-12-21', 'present'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', '2026-12-21', 'present'),
  ('20000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000001', '2026-12-21', 'late'),
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '2026-12-23', 'present'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', '2026-12-23', 'present'),
  ('20000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000001', '2026-12-23', 'absent'),

  -- Batch B - NEET Biology (Dec 22 & Dec 24)
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', '2026-12-22', 'present'),
  ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000002', '2026-12-22', 'present'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', '2026-12-24', 'late'),
  ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000002', '2026-12-24', 'present'),

  -- Class 10 - A (Dec 23 & Dec 24)
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', '2026-12-23', 'present'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', '2026-12-23', 'absent'),
  ('20000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000003', '2026-12-23', 'present'),
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', '2026-12-24', 'present'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', '2026-12-24', 'present'),
  ('20000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000003', '2026-12-24', 'late'),

  -- Foundation 9A (Dec 22)
  ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000004', '2026-12-22', 'present'),
  ('20000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000004', '2026-12-22', 'present')
on conflict (student_id, group_id, date) do nothing;

-- 6. Payments (INR fee receipts)
insert into public.payments (
  id, receipt_no, student_id, group_id, amount_paid, payment_mode, payment_date, notes
) values
  ('40000000-0000-4000-8000-000000000001', 'RCP-2026-1001', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 13500.00, 'upi',  '2026-12-05', 'Q3 Physics fee (3 months) via GPay'),
  ('40000000-0000-4000-8000-000000000002', 'RCP-2026-1002', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003',  2800.00, 'upi',  '2026-12-05', 'Dec Class 10 fee'),
  ('40000000-0000-4000-8000-000000000003', 'RCP-2026-1003', '20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 15000.00, 'bank', '2026-12-08', 'NEFT Q3 NEET Biology installment'),
  ('40000000-0000-4000-8000-000000000004', 'RCP-2026-1004', '20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 12000.00, 'upi',  '2026-12-10', 'Scholarship rate (₹4,000/mo × 3)'),
  ('40000000-0000-4000-8000-000000000005', 'RCP-2026-1005', '20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000004',  2800.00, 'cash', '2026-12-12', 'Dec monthly fee paid at front desk'),
  ('40000000-0000-4000-8000-000000000006', 'RCP-2026-1006', '20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000002', 10000.00, 'upi',  '2026-12-15', 'Two-month installment via PhonePe'),
  ('40000000-0000-4000-8000-000000000007', 'RCP-2026-1007', '20000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000004',  8400.00, 'bank', '2026-12-18', 'Quarterly Foundation 9A fee'),
  ('40000000-0000-4000-8000-000000000008', 'RCP-2026-1008', '20000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000001',  4500.00, 'cash', '2026-12-20', 'Dec Physics monthly fee')
on conflict (receipt_no) do nothing;

-- 7. Expenses (INR operational costs)
insert into public.expenses (id, title, category, amount, expense_date, notes)
values
  ('50000000-0000-4000-8000-000000000001', 'Classroom Rent — December',       'Rent',        38000.00, '2026-12-01', 'Floor 4, Sapphire Heights'),
  ('50000000-0000-4000-8000-000000000002', 'MSEDCL Electricity Bill',         'Utilities',    6420.00, '2026-12-06', 'Includes AC usage for 3 classrooms'),
  ('50000000-0000-4000-8000-000000000003', 'Mock Test Question Paper Prints', 'Stationery',   2850.00, '2026-12-14', '200 sets printed at Joshi Xerox'),
  ('50000000-0000-4000-8000-000000000004', 'Fiber Broadband Renewal',         'Utilities',    1199.00, '2026-12-16', '300 Mbps office connection'),
  ('50000000-0000-4000-8000-000000000005', 'Whiteboard Markers & Cleaning',   'Maintenance',  1450.00, '2026-12-21', 'Monthly consumables')
on conflict (id) do nothing;

-- 8. Homework & Test Marks
insert into public.homework_and_marks (
  id, group_id, type, title, max_marks, scores, content, due_date
) values
  (
    '60000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'test_mark',
    'Electrostatics & Gauss Law Mock Test #4',
    100,
    '{
      "20000000-0000-4000-8000-000000000001": 89,
      "20000000-0000-4000-8000-000000000004": 94,
      "20000000-0000-4000-8000-000000000009": 72
    }'::jsonb,
    'JEE Main pattern — 25 numerical & MCQ problems.',
    '2026-12-18'
  ),
  (
    '60000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    'homework',
    'Capacitance Practice Sheet 03',
    null,
    '{}'::jsonb,
    'Solve HC Verma Ch. 31 Exercise Q1–Q18 and bring derivations to Friday''s class.',
    '2026-12-27'
  ),
  (
    '60000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000002',
    'test_mark',
    'Human Physiology Unit Test',
    180,
    '{
      "20000000-0000-4000-8000-000000000002": 162,
      "20000000-0000-4000-8000-000000000006": 154
    }'::jsonb,
    'NCERT line-by-line evaluation (Breathing, Circulation, Excretion).',
    '2026-12-20'
  ),
  (
    '60000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000003',
    'homework',
    'Trigonometry Identities Worksheet',
    null,
    '{}'::jsonb,
    'Complete Board PYQs from 2021–2025 (Questions 1–12).',
    '2026-12-28'
  )
on conflict (id) do nothing;

-- 9. Enquiries / Admissions Pipeline
insert into public.enquiries (
  id, student_name, phone, interested_group, source, demo_date, status, notes
) values
  ('70000000-0000-4000-8000-000000000001', 'Riya Deshpande',  '+91 98220 11042', 'Batch A - Physics',      'Walk-in',  '2026-12-28', 'demo_scheduled', 'Requested evening timing; father will attend counseling.'),
  ('70000000-0000-4000-8000-000000000002', 'Siddharth Rao',   '+91 99801 77421', 'Batch B - NEET Biology', 'Referral', null,         'new',            'Referred by Diya Sharma''s parent.'),
  ('70000000-0000-4000-8000-000000000003', 'Tanvi Kapoor',    '+91 98111 33902', 'Class 10 - A',           'Website',  '2026-12-26', 'demo_scheduled', 'Needs CBSE Maths + Science revision batch.'),
  ('70000000-0000-4000-8000-000000000004', 'Arnav Mehta',     '+91 98712 45601', 'Foundation 9A',          'WhatsApp', '2026-12-12', 'admitted',       'Admission completed; fee receipt pending.'),
  ('70000000-0000-4000-8000-000000000005', 'Kunal Joshi',     '+91 97650 88210', 'Batch A - Physics',      'Instagram', null,        'closed',         'Opted for morning batch elsewhere.')
on conflict (id) do nothing;
