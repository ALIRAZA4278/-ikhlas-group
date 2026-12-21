# IKHLAS — local setup & Supabase checklist

## Run locally
```
npm install
npm run dev -- --port 3000
```
`.env.local` already holds the Supabase URL and publishable key for project **ikhlas-admissions** (`fxtxdmirlbzfandieyzp`, Mumbai).

## Database
Migrations live in `supabase/migrations/` and are already applied to the project:
1. `core_schema` — enums + 12 tables
2. `functions_triggers` — applicant numbers (IGC-26-0001), sign-up trigger, round-robin officer assignment, stage/audit logging, column guard
3. `rls_storage` — row-level security + private `photos` / `documents` / `receipts` buckets
4. `function_grants` — locks function execute rights down
5. `form_progress` — per-step completion, required-document rules, submit and fee-receipt stage changes
6. `my_progress` — read-only progress for the logged-in applicant
7. `storage_lock` — after submission, documents/photo are read-only; receipts can be uploaded but not deleted or replaced once attached to a payment
8. `admin_crm` — staff RPCs (log activity, assign leads, review documents/payments, move stage), staff account linking, dashboard function, applicant re-upload of flagged documents
9. `dashboard_sources` — lead sources grouped case-insensitively

## Admin portal / CRM (`/admin`)
- Staff sign in at `/admin/login` (password or email link). An applicant account cannot sign in there.
- A staff member is a row in `staff_users`. Add new staff from **Admin → Staff** (super admin). They sign in with the email link the first time and set a password under **My account**. Email links need the custom SMTP below.
- Roles: super admin (everything), manager (all leads, assign, verify, confirm admission), officer (only their assigned leads), accounts (payment queue), viewer (read-only dashboard).
- Stage moves by staff: verify payment → Fee verified → Test / interview → Admission confirmed (lead status becomes Converted).

## Lead tools and phone intake (Dec 19)
Applied to the test project on Dec 19. **The live database still needs them**, in this order: `20261219000010_lead_status_spam.sql`, `20261219000011_lead_tools.sql`, `20261219000012_phone_intake.sql`. Run 10 on its own first, and back up before starting.
- **Staff document uploads:** `20261219000013_staff_documents.sql` comes after 12. Applied to the test project on Dec 19. **The live database still needs it**; until then, staff uploads there fail with an error. Officers can upload or replace the photo and documents on leads they've picked up, before or after the form is started or submitted. They can also upload or replace the fee receipt once the form is submitted; accounts or a manager still verifies it. Replaced files stay in Storage; their paths are in `audit_log`.
- Officers work the leads they've picked up: edit details, fill in the admission form, move it as far as "Form submitted" (needs a CNIC and every required field and document).
- Portal passwords: officers and managers can set one until the student first signs in. After that only a super admin can. Passwords are stored hashed, so nobody can view one. The student must choose their own at next sign-in.
- The "portal is ready" email never contains the password. Staff pass it on by phone or WhatsApp.
- Emails from the admin go out with Nodemailer through the cPanel mailbox. Set `SMTP_HOST` (mail.ikhlasedu.com), `SMTP_PORT` (465), `SMTP_USER`, `SMTP_PASS` and `EMAIL_FROM` on the server.
- Deleted leads stay in the database. To clear one for good, delete the person in Supabase → Authentication → Users and the row in `applicants`, plus their files in Storage.

## Before launch
- [ ] Delete the demo leads: `delete from applicants where email like '%@demo.ikhlas.test';` (their auth users too, if any)
- [ ] Deactivate or delete the `@ikhlas.test` staff accounts and create real staff.

## Sign-up flow (live)
Apply Now → server action checks duplicates → `signInWithOtp` creates the auth user with applicant metadata → DB trigger creates the applicant, application row and activity log, and assigns an officer → email link → `/auth/callback` → `/portal/welcome` (set password, stage → `portal_activated`) → `/portal`.

## Do these in the Supabase dashboard before real students sign up
- [ ] **Custom SMTP (cPanel mailbox)** — Authentication → Emails → SMTP: host mail.ikhlasedu.com, port 465, the same mailbox login. The built-in mailer only sends to your own Supabase team emails and ~2 emails/hour.
- [ ] **URL configuration** — Authentication → URL Configuration: Site URL = production domain; add `http://localhost:3000/**` and `https://<domain>/**` to Redirect URLs.
- [ ] **Email templates (required — makes links work in any browser)** — Authentication → Emails → Templates. Replace the link `{{ .ConfirmationURL }}` with:
  - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next={{ .RedirectTo }}`
  - Magic Link: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next={{ .RedirectTo }}`
  - Reset Password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next={{ .RedirectTo }}`
  - Keep `next` last. `{{ .RedirectTo }}` carries the destination each flow asked for (staff → `/admin/account`, applicants → `/portal/welcome`, reset → `/portal/welcome?reset=1`); `/auth/confirm` unwraps it and only accepts our own origin.
  - Site URL (URL Configuration) must be the production domain (`https://ikhlasedu.com`) on the live project; use `http://localhost:3000` only on a test project.
- [ ] **Service role key** — copy from Project Settings → API Keys into `SUPABASE_SERVICE_ROLE_KEY` (needed for the admin dashboard and the first super-admin).
- [ ] Move the project into an IKHLAS-owned organization before handover (currently in "Pet Stories").

## Known limits
- Until the email templates above are changed, links go through `/auth/callback` (PKCE) and only work in the browser the student signed up in. `/auth/confirm` is already built for the template change.
- Test logins are in `TEST_ACCOUNTS.local.md` (git-ignored).
- The rate limiter in `apply/actions.ts` is in-memory per server instance.
