# ExamForge — Full-Stack CBT Mock Exam Platform

ExamForge is a production-ready, multi-page Computer-Based Test (CBT) mock exam platform inspired by JEE Main and NEET online testing interfaces. Built with **Next.js 14 (App Router, TypeScript)**, **Tailwind CSS**, **PostgreSQL + Prisma ORM**, **NextAuth.js (Google OAuth)**, and **JWT Admin Authentication**.

---

## Multi-Page Architecture

### Public & Student Routes
| Route | Purpose |
| :--- | :--- |
| `/` | Platform landing page with Admin & Student entry points |
| `/dashboard` | Student dashboard showing test history, scores, and percentiles |
| `/test/[id]` | **Page 1:** Test landing page with metadata & Google Sign-In |
| `/test/[id]/check` | **Page 2:** Eligibility & 1-attempt-per-email verification |
| `/test/[id]/instructions` | **Page 3:** Mandatory scroll-to-read rules, agreement checkbox, fullscreen launch |
| `/test/[id]/exam` | **Page 4:** CBT exam interface (palette, subject tabs, server-synced timer, soft proctoring) |
| `/test/[id]/submit` | **Page 5:** Pre-submission summary counts & confirmation |
| `/test/[id]/result` | **Page 6:** Instant scorecard, percentile, rank, section/question breakdown, PDF export |
| `/test/[id]/leaderboard` | Top scorers leaderboard (when enabled by admin) |

### Admin / Conductor Routes
| Route | Purpose |
| :--- | :--- |
| `/admin/login` | Separate Admin login & signup (Email + Password JWT) |
| `/admin/dashboard` | Overview metrics & recent tests |
| `/admin/tests/new` | Create New Test (PDF AI extraction, Answer Key cross-check, CSV import, manual editor) |
| `/admin/tests` | My Tests list (status, toggle active, copy link, QR code modal, edit, delete) |
| `/admin/tests/[id]/edit` | Edit existing test & questions |
| `/admin/tests/[id]/analytics` | Attempts table, CSV/Excel export, score distribution, percentile curve, extend-time accommodation |
| `/admin/settings` | Soft proctoring defaults, branding, and email notification settings |

---

## Local Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
```

Required variables:
- `DATABASE_URL`: PostgreSQL connection string (local Postgres, Supabase, or Neon).
- `NEXTAUTH_URL`: `http://localhost:3000` (or your production domain).
- `NEXTAUTH_SECRET`: Random 32+ character secret (`openssl rand -base64 32`).
- `ADMIN_JWT_SECRET`: Separate random 32+ character secret for Admin JWT cookies.
- `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`: From Google Cloud Console.

Optional variables:
- `GEMINI_API_KEY` or `OPENAI_API_KEY`: Enables AI LLM structured MCQ extraction from uploaded PDFs (falls back to built-in regex/heuristic parser if omitted).
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: Enables submission confirmation emails.

### 3. Google OAuth 2.0 Setup
1. Open [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services** → **Credentials**.
2. Create an **OAuth 2.0 Client ID** (Web application).
3. Add **Authorized JavaScript origins**: `http://localhost:3000`
4. Add **Authorized redirect URIs**: `http://localhost:3000/api/auth/callback/google`
5. Copy the Client ID and Client Secret into `.env`.

### 4. Database Setup & Seed
```bash
npx prisma generate
npx prisma db push
npm run db:seed
```
The seed script creates:
- **Demo Admin:** `admin@examforge.local` / `Admin@123456`
- **Sample Live Test:** `/test/jee-main-sample-mock` (6 JEE Main Physics, Chemistry, and Mathematics questions)

### 5. Run Development Server
```bash
npm run dev
```
Open `http://localhost:3000`.

---

## Deployment (Vercel + Managed PostgreSQL)
1. Provision a PostgreSQL database (Supabase, Neon, or Railway) and copy the connection string.
2. Push the project to GitHub and import into **Vercel**.
3. Add all `.env` variables in Vercel Project Settings (update `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` to your `https://your-domain.vercel.app` and add `https://your-domain.vercel.app/api/auth/callback/google` to Google Cloud Console).
4. Run `npx prisma db push` against your production `DATABASE_URL`.
5. Deploy!

---

## Security & Proctoring Notes
- **Server-Side Timer Validation:** Remaining time and elapsed duration are always computed on the server from `Attempt.startedAt` + `Test.durationMinutes` + `Attempt.extraTimeMinutes`.
- **One-Attempt-Per-Email Enforcement:** Enforced at the PostgreSQL level via `@@unique([testId, email, attemptNumber])`.
- **Soft Proctoring:** Fullscreen enforcement, Page Visibility API, window blur, right-click disable, copy-paste block, and DevTools shortcut deterrence are implemented as browser-level deterrents. Browsers cannot block OS/device-level interruptions such as phone calls or external cameras.
