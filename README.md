# ClassFlow — White-Label Student Management System

One single Next.js + Supabase codebase built to power **Home Tuitions**, **Coaching Institutes**, and **Small-to-Mid Schools** with dynamic terminology, brand accent colors, feature flags, strict Row Level Security (RLS), and a zero-app Parent/Student magic-link portal.

## Stack

- **Next.js 16 (App Router, TypeScript)** + **Tailwind CSS v4**
- **shadcn/ui (Radix Primitives)** + **Lucide Icons** + **Recharts**
- **Supabase** (PostgreSQL, Auth, Storage, RLS)
- **Zod + React Hook Form** for validation
- **jsPDF** (printable fee receipts), **qrcode** (dynamic UPI QR), **PapaParse** (CSV bulk import/export)

## Free Bundled Public Website

Every client deployment automatically includes a white-label public website synced live to their Supabase `settings` and `learning_groups` tables:

- `/` — Home (hero, live trust stats, active programs, pillars, testimonials, CTA)
- `/about` — About Us & Director's Message
- `/programs` — Live Batches / Classes & Fee Schedule
- `/results` — Academic Outcomes & Roll of Honor
- `/admissions` — Live Admission / Free Demo Enquiry Form (`POST /api/enquiries` → Clerk Kanban board)
- `/contact` — Address, Phone, WhatsApp Chat, Office Hours & Staff Login

## Role-Based Experiences

| Role | Default Route | Locked Primary Tabs |
| :--- | :--- | :--- |
| **Admin / Owner** | `/admin` | `Dashboard`, `Students & Fees`, `Settings` |
| **Teacher / Faculty** | `/teacher` | `My Batches/Classes`, `Attendance`, `Marks & Homework` |
| **Clerk / Front Desk** | `/clerk/enquiries` | `Enquiries & Admissions`, `Fee Collection & Dues`, `Daily Cash & Expenses` |
| **Parent / Student** | `/portal/[token]` | `Overview & Attendance`, `Fees & Receipts`, `Homework & Marks` *(no login required)* |

---

## Deploy a Fresh Client Instance in Under 10 Minutes

### 1. Create a Supabase Project (2 min)
1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Open **SQL Editor** and run these files in order:
   - `supabase/migrations/001_initial_schema.sql` — creates all 10 tables, triggers, indexes, and strict RLS policies.
   - `supabase/migrations/002_storage_bucket.sql` — creates the `classflow-assets` bucket for logos & student photos.
   - *(Optional)* `supabase/seed.sql` — loads realistic Indian sample data for demos.

### 2. Create the Initial Admin Login (1 min)
1. Go to **Authentication → Users → Add User** in Supabase.
2. Create your admin account (e.g., `admin@institute.in`), then run in SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'admin@institute.in';
   ```
3. You can then add **Teacher** and **Clerk** logins directly inside **Admin → Settings → Staff Management**.

### 3. Configure Environment Variables (1 min)
Copy `.env.example` to `.env.local` (for local dev) or paste these into Vercel / Render:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# Optional white-label defaults (overridden by the `settings` table)
NEXT_PUBLIC_INSTITUTE_NAME=ClassFlow Academy
NEXT_PUBLIC_INSTITUTE_MODE=coaching
NEXT_PUBLIC_BRAND_COLOR=#4F46E5
```

> **Security Note:** Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser. It is used strictly server-side inside `/portal/[token]`, `/api/portal/[token]`, and `/api/admin/staff`.

### 4. Deploy to Vercel or Render (3 min)
- **Vercel:** Import this GitHub repo → paste the `.env` variables above → click **Deploy**.
- **Render:** Create a **Web Service** → Build command: `npm install && npm run build` → Start command: `npm start` → paste `.env` variables → click **Deploy**.

### 5. White-Label a New Client (2 min)
Sign in at `/login` as **Admin**, open **`/admin/settings`**, and configure:
1. Institute Name, Address, Phone, Logo, and **UPI ID** (powers dynamic QR codes & PDF receipts).
2. Brand Accent Color (live CSS custom property across the whole UI).
3. Operating Mode (`Tuition` / `Coaching` / `School`) — instantly switches UI labels (`Batch`/`Faculty`/`Mock Test` vs `Class & Section`/`Teacher`/`Exam`).
4. Feature Module Toggles (`Parent Portal`, `Multi-Teacher Roster`, `Front Desk Role`, `Assessments & Tests`, `Enquiry Pipeline`).

---

## Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

When Supabase keys are not yet filled in, ClassFlow gracefully runs in **Demo Preview Mode** using local seeded data so every screen—including `/admin`, `/teacher`, `/clerk/enquiries`, `/login`, and `/portal/aaaaaaaa-0000-4000-8000-000000000001`—can be explored immediately.

## Production Verification

```bash
npm run lint
npx next typegen
npx tsc --noEmit
npm run build
```
