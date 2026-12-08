# EduCRM — CRM + LMS for universities, certifications and internships

A Salesforce-style CRM and learning portal for an edtech business that sells **UG, PG, B.Tech and MBA programs from partner universities, professional certifications, and student internships**.

Built with **Next.js 14 (App Router)** and **Neon Postgres**, so it runs on Vercel with no paid database plan (Neon's free tier is enough for 7,000+ clients, see "Capacity").

## What is inside

| Area | What it does |
|---|---|
| **Leads (CRM)** | Search, filter, sort, paginate; assign to counselors; pipeline stages (new → contacted → qualified → application → admitted / lost); activity timeline (notes, calls, emails, meetings); **bulk CSV import** (thousands of rows, duplicate emails skipped); one-click **convert lead → student** with optional program enrollment |
| **Students** | Student 360 view: profile, enrollments, payments, internship applications, activity log; admin can create a **portal login** with a one-time temporary password |
| **Universities & Programs** | Partner universities; programs typed UG / PG / BTech / MBA / Certification with fee, seats, duration, mode |
| **Enrollments & Payments** | Student ↔ program enrollment, batch, status, fee; payment ledger (paid / pending / failed / refunded) |
| **LMS** | Courses per program, ordered lessons (video / reading / quiz / assignment), student progress tracking |
| **Internships** | Internship postings, student applications, application pipeline (applied → shortlisted → interview → offered → joined) |
| **Tasks** | Follow-up tasks per staff member |
| **Dashboard** | Pipeline, lead sources, conversion rate, enrollments by program type, revenue by month, latest leads |
| **Student portal** | Students see their programs, lessons and progress, browse and apply to internships, view payments |
| **Users & roles** | `admin`, `counselor`, `faculty`, `student` (see permissions below) |
| **Export** | Admin-only CSV export of any list (with formula-injection protection) |

## Roles and permissions

| Role | Can do |
|---|---|
| admin | Everything, including users, payments, deletes, CSV export, creating student logins |
| counselor | Leads (own + unassigned), students, enrollments, internships and applications, tasks; reads payments and programs |
| faculty | Courses and lessons (create/edit), reads programs and students |
| student | Only their own portal: programs, lessons and progress, internships, own payments |

Permissions are defined once in `lib/resources.js` and enforced on the server for every request.

## Deploy in about 15 minutes

### 1. Free database (Neon)
1. Create a free project at <https://neon.tech> (or add Neon from the Vercel Marketplace, which sets `DATABASE_URL` for you).
2. Copy the connection string (looks like `postgresql://...neon.tech/neondb?sslmode=require`).

### 2. Run locally once to create tables and your admin
Requires Node 20.6 or newer.

```bash
npm install
cp .env.example .env.local        # then edit: DATABASE_URL and AUTH_SECRET
npm run migrate                   # creates all tables and indexes
ADMIN_EMAIL=you@company.com ADMIN_PASSWORD='a-long-password-here' npm run create-admin
npm run seed                      # optional: demo data incl. 7,000 sample leads
npm run dev                       # http://localhost:3000
```

Generate `AUTH_SECRET` with:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

(Instead of `npm run migrate` you can also paste `db/schema.sql` into Neon's SQL Editor.)

### 3. Deploy to Vercel
1. Push this folder to a GitHub repository, or run `npx vercel` from this folder.
2. In Vercel → Project → Settings → Environment Variables add **`DATABASE_URL`** and **`AUTH_SECRET`** (the same values as `.env.local`).
3. Deploy. Sign in with the admin you created.

> **Vercel plan note:** Vercel's free *Hobby* plan is restricted to personal, non-commercial use. If this app is used by a business, Vercel requires a paid plan for the hosting (the database can stay on Neon's free tier). For a no-cost commercial alternative, host on any Node 20 server with `npm run build && npm start`.

## Security design

- **Passwords** hashed with bcrypt (cost 10); minimum 10 characters; temporary student passwords are random and must be changed at first login.
- **Sessions**: signed JWT (HS256) in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie, 8-hour expiry. Every request re-checks the user in the database, so deactivating a user or changing a role takes effect immediately.
- **Login throttling**: 5 failed attempts per email + IP per 15 minutes; constant-time-style responses so unknown emails are not revealed.
- **Authorization on the server** for every API call, with per-role read / write / delete rules and row-level scoping (counselors only see their own and unassigned leads). Students can only reach `/api/portal/*`, which always filters by their own student id.
- **No SQL injection**: all values are passed as query parameters; table and column names come only from `lib/resources.js`, never from the request.
- **Input validation** per field type (email, phone, URL, number, date, enum, reference) before anything is written.
- **CSRF**: SameSite cookies plus an Origin check on every state-changing request.
- **Security headers**: CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, referrer and permissions policies (`next.config.js`).
- **Audit log** table records create / update / delete / export / login-management actions (who, what, when).
- **CSV export** is admin-only and neutralises spreadsheet formulas.

## Capacity: 7,000+ clients

- Lists are always **server-paginated** (25 per page, max 100) and use indexes; search uses trigram indexes (`pg_trgm`) so it stays fast as data grows.
- Bulk import inserts 1,000 rows per request with a single `unnest` statement.
- Neon free tier gives 0.5 GB of storage; 7,000 leads/students with their enrollments and payments use only a few MB. The app comfortably scales to hundreds of thousands of rows on the same design.
- Test it: `npm run seed -- --leads 20000`.

## How the code is organised

```
db/schema.sql              Tables, constraints and indexes
lib/resources.js           Every module's fields, permissions, filters (single source of truth)
lib/crud.js                Generic secure list / get / create / update / delete / export
lib/auth.js, middleware.js Sessions and route protection
app/api/...                REST endpoints (generic CRUD + auth + actions + portal)
app/(app)/...              Staff app pages and the student portal
components/                Table, form, detail, import and portal components
scripts/                   migrate, create-admin, seed
```

To add a field, edit its entry in `lib/resources.js` and add the column in `db/schema.sql` (`alter table ... add column ...`). To add a whole module, add a table and one entry in `lib/resources.js` plus a nav link in `lib/nav.js`.

## Known limits (good next steps)

- Payments are recorded manually; there is no payment-gateway integration yet.
- No email/SMS sending. Add a provider (Resend, Twilio, etc.) from a server action when needed.
- Quizzes and assignments are lesson types with a link/instructions; there is no auto-graded quiz engine.
- Lesson videos are links (YouTube, Vimeo, Drive); file uploads would need an object store such as Vercel Blob.
- The login throttle is per email + IP; add an edge rate limiter (e.g. Vercel Firewall) if you expect heavy attack traffic.
- Database changes are one idempotent `schema.sql`; adopt a migration tool if the schema starts changing often.
