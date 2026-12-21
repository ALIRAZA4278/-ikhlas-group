# IKHLAS Group of Colleges — Website, Admission Portal & Admin CRM

One Next.js app, one Supabase back end, three front ends. Every Apply Now signup creates an
applicant account AND a lead in the same transaction. Applicant, officers and management all
work from that one record. Never copy data between systems by hand.

## Stack (do not swap without asking)
- Next.js 16 (App Router, TypeScript, Server Actions), Tailwind CSS, shadcn/ui, lucide-react
- Supabase: Auth (email link + password), Postgres, Storage (private buckets), Edge Functions
- Email: Nodemailer over SMTP (cPanel mailbox on mail.ikhlasedu.com), sent from admissions@ikhlasedu.com
- Forms: react-hook-form + zod (same zod schema validates client and server)
- Charts: Recharts. PDFs (voucher, application, confirmation letter): @react-pdf/renderer
- Hosting: Vercel. Package manager: npm (pnpm not installed on this machine)

## Route groups
| Group | Path | Who |
|---|---|---|
| (site) | `/`, `/about`, `/programs/dpt`, `/programs/bs-nursing`, `/admissions`, `/faculty`, `/management`, `/campus-life`, `/contact` | Public |
| (apply) | `/apply`, `/login`, `/set-password`, `/reset-password` | Public |
| (portal) | `/portal/**` | Logged-in applicants only |
| (admin) | `/admin/**` | Staff only, gated by role |

Middleware protects `/portal` (must have an `applicants` row) and `/admin` (must have an active `staff_users` row).

## Institution facts (use exactly)
- Name: IKHLAS Group of Colleges. Address: Plot B-41, Block 4-A, Gulshan-e-Iqbal, Karachi.
- Phone/WhatsApp: 0345 9599914 · Admission office: 0313-2324388, 021-37120936 · admission@ikhlasedu.com · Mon–Fri 8:00–4:00
- Affiliations: JSMU (Jinnah Sindh Medical University), PPTA (Pakistan Physical Therapy Association), LUMHS (Liaquat University of Medical & Health Sciences)
- Recognitions: STS (Sindh Testing Service), HEC, Pharmacy Council of Pakistan, Pakistan Nursing Council
- Programs:
  - `DPT` — Doctor of Physical Therapy, 5 years / 10 semesters, 175 credit hours, morning, run by KIPRS. Eligibility: 60%+ HSSC Pre-Medical or equivalent.
  - `BSN` — BS Nursing, 4 years / 8 semesters, 135 credit hours + 1-year mandatory internship, leads to PNC licensure. Eligibility: HSSC Pre-Medical 50%+, age 16–35, migration certificate if board is outside Karachi.
- Fees, bank details, deadlines, test dates, seats: NEVER hard-code. Read from `settings`.

## Two separate status tracks
**Application stage** (system-driven, enum `stage`) — changes from applicant actions, except the three marked (staff):
`signed_up → portal_activated → form_in_progress → form_submitted → fee_submitted → fee_verified (staff) → test_interview (staff) → admission_confirmed (staff)`

**Lead status** (officer-driven, enum `lead_status`):
`new → attempted_contact → contacted → interested → follow_up_scheduled → converted`
Closing: `not_interested`, `not_reachable`, `not_eligible`, `joined_elsewhere`.

A rejected document or payment does NOT move the stage back; it flags the item for re-upload.
Every stage change writes a `type='system'` row to `lead_activities`.

## Roles (enum `staff_role`)
- `super_admin` — everything incl. users, settings, fees, bank details, email templates
- `manager` — all leads, assign/reassign, any status, verify docs & payments, confirm admission, all reports
- `officer` — ONLY leads where `assigned_officer_id = self`; notes, follow-ups, lead status, request re-uploads
- `accounts` — payment verification queue only
- `viewer` — dashboard and reports, read-only

## Data model (Postgres, `supabase/migrations`)
- `staff_users` id, auth_user_id, name, email, phone, role, programs text[], is_active, in_round_robin
- `applicants` id, applicant_no (`IGC-26-0001`), auth_user_id, full_name, email (unique), mobile (unique), city, cnic, program, how_heard, utm_source, utm_medium, utm_campaign, utm_content, fbclid, gclid, landing_page, referrer, device, stage, lead_status, assigned_officer_id, last_contacted_at, next_follow_up_at, created_at
- `applications` applicant_id, personal jsonb, contact jsonb, steps_completed int[], percent_complete, declaration_accepted, submitted_at, locked
- `academic_records` applicant_id, level (matric/inter/diploma/other), board, board_city, year, roll_no, marks_obtained, total_marks, percentage (generated), result_awaited
- `employment_records` applicant_id, organization, position, duration, responsibilities
- `documents` applicant_id, doc_type, file_path, status (uploaded/approved/reupload_requested), reviewer_id, review_note, reviewed_at
- `payments` applicant_id, fee_type, amount_due, amount_paid, transaction_id, bank, paid_on, receipt_path, status (submitted/verified/rejected), verified_by, verified_at, reject_reason
- `lead_activities` applicant_id, staff_id, type (call/whatsapp/email/walk_in/note/status_change/system), outcome, note, follow_up_at, created_at
- `assignments` applicant_id, from_officer, to_officer, assigned_by, assigned_at
- `email_log` applicant_id, template, sent_at, status, provider_id
- `audit_log` actor_id, entity, entity_id, action, from_value, to_value, created_at
- `settings` single row: session_name, programs, fee per program, bank (title, bank, account, IBAN), deadlines, test dates, auto_assign, reminder timings

## Security rules (non-negotiable)
- RLS ON for every table. Applicants read/write only their own rows, and only while `applications.locked = false`.
- Storage buckets `photos`, `documents`, `receipts` are PRIVATE. Staff view via signed URLs (≤10 min). Never public URLs.
- Uploads: PDF/JPG/PNG only, ≤5 MB, validate MIME server-side. Path = `{applicant_id}/{doc_type}-{timestamp}.{ext}`.
- Service-role key only in server code / edge functions. Never in the client bundle.
- No passwords in emails. Use Supabase magic/recovery links (24h expiry).
- Rate-limit `/apply` submit and "resend email" (e.g. 3 per 10 min per IP + email).
- Duplicate email or mobile on signup → show "already registered" with Login / Reset. Never create a second record.

## Automated emails (templates in `emails/`, timings editable in settings)
| Trigger | To applicant | Also notify |
|---|---|---|
| Signup | Welcome + set-password link | Assigned officer |
| No login 24h | Reminder + fresh link | — |
| Form idle 3 days | "You're X% done" | Officer |
| Form submitted | Received + fee, bank details, voucher | Officer |
| Submitted, no receipt 48h | Payment reminder | Officer |
| Receipt uploaded | Under verification | Accounts / manager |
| Doc re-upload / payment rejected | Reason + portal link | — |
| Fee verified | Next steps (test/interview, verification day) | Officer |
| Admission confirmed | Congrats + confirmation letter PDF | Manager |
| Deadline −7d / −1d | Reminder to all not yet submitted | — |
Log every send in `email_log`. Scheduled reminders run as a Supabase cron edge function.

## Design system
- Clinical-premium. Base deep navy `#0B2545` / teal `#0F766E`; one warm accent `#F59E0B` reserved for CTAs only.
- Lots of white space, rounded-2xl cards, subtle scroll-in motion (respect `prefers-reduced-motion`).
- Type: a modern sans pairing (e.g. Plus Jakarta Sans headings, Inter body) via next/font.
- Mobile-first: most traffic arrives from Instagram/Facebook ads on phones. Test at 375px.
- Real campus photos only, no stock-doctor imagery. Placeholders go in `public/placeholders/` and are listed in `TODO-assets.md`.
- Admin UI: plain shadcn, dense tables, same palette, no marketing flourishes.

## Tracking
- Store UTM params, fbclid, gclid, landing page, referrer in localStorage on first landing; attach to the signup.
- GA4 + Meta Pixel: `Lead` on signup, `CompleteRegistration` on form submit, `Purchase`-style custom event on fee verified (server-side if possible).

## Environment (.env.local)
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SMTP_HOST=mail.ikhlasedu.com
SMTP_PORT=465
SMTP_USER=admissions@ikhlasedu.com
SMTP_PASS=
EMAIL_FROM="IKHLAS Admissions <admissions@ikhlasedu.com>"
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_GA4_ID=
NEXT_PUBLIC_META_PIXEL_ID=
NEXT_PUBLIC_WHATSAPP_NUMBER=923459599914
```

## Conventions
- Server Actions for mutations, zod-validated; return typed `{ ok, error }`.
- All DB access through `lib/supabase/{server,client,admin}.ts`.
- Dates stored UTC, displayed Asia/Karachi.
- Phone format `03XXXXXXXXX`; CNIC 13 digits, numbers only.
- After each feature: run `npm run lint && npx tsc --noEmit`, and list anything that needs manual setup.
- Ask before adding a new dependency or changing the schema of an existing table.
