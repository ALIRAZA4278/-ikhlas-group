# IKHLAS changes, 19 December 2026

Everything changed since the 5 December zip.

**Please merge this into the live code, don't replace it.** The live site has changes that are not in this copy, such as the temporary password for new staff.

## What changed

### Leads section (admin)
1. Clicking a lead opens a pop-up with tabs: Details, Call / comment, Email, Admission form, History. The full page is still there.
2. Officers, managers and super admins can edit a lead's name, CNIC, phone, email and city. Every change is saved in the history.
3. Staff can add a call comment and change the lead status. There is a new "Spam" status.
4. Staff can write a reminder or a personal email from the pop-up. Until email sending is set up, it opens in their own email app.
5. Officers can see leads nobody is working on and pick them up. They only see a lead's form and documents after picking it up.
6. Only managers and super admins can delete leads, and they must give a reason. Deleted leads go to a "Deleted leads" page and can be restored. Nobody can delete one for good from the admin panel.

### Taking details on a call
7. Staff can fill in, edit or replace anything in the admission form, even after it is submitted. The program can't change after submission.
8. A "Move to" button moves the student to the next step, up to "Form submitted". It needs a CNIC, and submitting needs every required field and document.
9. Staff can upload or replace the photo and documents at any time, whether or not the form has been started. There is a new "Other document" slot.
10. Staff can upload or replace the fee receipt once the form is submitted. Accounts, a manager or a super admin still verifies it.

### Student passwords
11. Staff can see a student's login email, but never the password. Passwords are stored hashed, so nobody can read them.
12. Officers and managers can set a temporary password until the student first signs in. After that, only a super admin can change it.
13. A student with a temporary password must choose their own before using the portal. Changing a password signs them out everywhere.
14. The "portal is ready" email does not contain the password. Staff give it by phone or WhatsApp.

### Sign-up form
15. CNIC is now required.
16. "How did you hear about IKHLAS?" is now optional.

## For the developer: putting it live

### 1. Database
Back up first. Then run these from `supabase/migrations/`, in order:

| File | What it does |
|---|---|
| `20261219000010_lead_status_spam.sql` | Adds the `spam` lead status. Run it on its own, before the others. |
| `20261219000011_lead_tools.sql` | Edit, pick up, delete, restore and email logging |
| `20261219000012_phone_intake.sql` | Staff form editing, next step and student passwords |
| `20261219000013_staff_documents.sql` | Staff document and receipt uploads |

They add four columns to `applicants`: `deleted_at`, `deleted_by`, `delete_reason` and `must_change_password`. They don't delete any records.

**Check before running.** These already exist and will be overwritten. If the live versions were changed, merge them by hand:
- Functions: `staff_can_access`, `staff_log_activity`, `staff_assign_leads`, `admin_dashboard`, `mark_portal_activated`, `on_payment_submitted`
- Policies: `applicants_staff_read`, `payments_staff_read`

The files assume the live database is Supabase and already has migrations 1 to 9. They write to `auth.users`, `auth.identities`, `auth.sessions` and `auth.one_time_tokens`, and read `storage.objects`.

### 2. Server settings
- `RESEND_API_KEY` and `EMAIL_FROM` are needed to send emails from the admin panel. Without them everything else works.
- `NEXT_PUBLIC_SITE_URL` must be the live address, because it is used for the links in those emails.
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are needed as before.
- There are no new npm packages.

### 3. Code files
Deploy the code after the database update.

**New**
```
src/app/admin/(staff)/leads/LeadDialog.tsx
src/app/admin/(staff)/leads/LeadPopup.tsx
src/app/admin/(staff)/leads/deleted/page.tsx
src/app/admin/(staff)/leads/deleted/RestoreButton.tsx
src/app/admin/(staff)/leads/[id]/ApplicationForm.tsx
src/app/admin/(staff)/leads/[id]/DocumentUpload.tsx
src/app/admin/(staff)/leads/[id]/LeadTools.tsx
src/app/admin/(staff)/leads/[id]/PortalTools.tsx
src/app/admin/(staff)/leads/[id]/ReceiptUpload.tsx
src/app/admin/(staff)/leads/[id]/lead-data.ts
src/app/admin/(staff)/leads/[id]/panels.tsx
src/lib/email.ts
src/lib/lead-emails.ts
```

**Changed**
```
SETUP.md
src/app/(site)/apply/ApplyForm.tsx
src/app/(site)/apply/actions.ts
src/app/admin/(staff)/leads/LeadsTable.tsx
src/app/admin/(staff)/leads/actions.ts
src/app/admin/(staff)/leads/page.tsx
src/app/admin/(staff)/leads/query.ts
src/app/admin/(staff)/leads/[id]/LeadControls.tsx
src/app/admin/(staff)/leads/[id]/page.tsx
src/app/portal/welcome/page.tsx
src/lib/admin-labels.ts
src/lib/admin.ts
src/lib/form-config.ts
src/lib/portal.ts
```

### 4. Good to know
- Students who signed up without a CNIC show "Missing (required)". Staff must add it before using "Move to".
- Replaced documents stay in storage, and their old paths are in `audit_log`.
- To remove a deleted lead for good, see `SETUP.md`.

## What was tested
- The database rules passed 107 checks in a temporary database.
- In the browser, on the test database: the officer, student, super admin and accounts steps.
- Not tested in the browser: signing in as a manager, submitting a complete form as staff, and sending emails through Resend.
