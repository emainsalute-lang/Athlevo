# Athlevo

A multi-sport academy application built with Next.js 16, React 19, TypeScript, Zod, and a Hono API. Records persist in SQLite locally and Cloudflare D1 when hosted. The application supports a single academy, with staff management, online registration, and linked parent and player accounts.

## Deploy on Vercel

The Vercel deployment includes a same-origin API at `/api/*` and uses a persistent Turso/libSQL database. A static frontend export alone cannot serve login or save records.

1. Create a Turso database and its database authentication token. In Vercel → Project → Settings → Environment Variables, add `TURSO_DATABASE_URL` (the `libsql://` database URL) and `TURSO_AUTH_TOKEN`. Keep both server-side; never prefix the token with `NEXT_PUBLIC_` or commit it.
2. Set `PUBLIC_APP_URL` to your production origin, for example `https://aathlevo.vercel.app`. This is also used for account invitations and email links.
3. Import this repository using the Next.js framework preset. The tracked `vercel.json` sets the build command to `npm run build:vercel` and output directory to `.next`. Remove any old dashboard override that publishes `out` as a static website, then redeploy.
4. Open `/api/auth/session` to verify a JSON response. On a fresh database, open the portal and create the administrator account. Existing databases retain their accounts and records. Administrators assign staff teams under Settings → Staff access.

The API applies the numbered SQL migrations transactionally on a database's first use. The database persists independently of Vercel function restarts. The application never stores production records in Vercel's temporary filesystem. Missing or unavailable database settings return a JSON setup error rather than an HTML 404. Optional email/SMS settings from `.env.example` also belong in Vercel's server environment. Timed communication jobs still require an external scheduler; the local timer and Sites Worker scheduler do not run inside Vercel functions.

`npm run build` retains the static frontend plus Cloudflare/Sites Worker output for the existing Sites deployment. `npm run build:vercel` produces the Next.js server deployment instead.

## Run locally

Use Node.js 22.13 or newer (Node.js 24 recommended), then:

```sh
npm.cmd install
npm.cmd run dev:api
```

In a second terminal:

```sh
npm.cmd run dev
```

Open http://127.0.0.1:3000. The API runs on port 8787, restarts automatically when its TypeScript code changes, and initializes the local database at `outputs/academy.sqlite`. Do not delete that file unless you intend to erase local records. The local API listens only on loopback. On first use, create your administrator account in the portal. There is no built-in username or password. Passwords require at least 12 characters; local sessions expire after 8 hours. Restart both servers after updating the source so database migrations and authentication changes take effect.

## Sign-in and staff access

Local runs use email/password accounts, salted PBKDF2-SHA-256 password hashes, HttpOnly session cookies, and server-side session revocation. Hosted runs retain the Sites sign-in integration and verified platform identities; the local password endpoints are disabled there. The first authorized hosted visitor becomes the administrator. Staff added under Settings must also be allowed by the site?s sharing settings and use the same verified email. Direct staff account creation does not send email; the invitation flow supports secure links and optional email delivery.

Administrators manage sports, academy settings, staff, and records. Coaches manage athletes, teams, training, attendance, and video links. Viewers can read and export records but cannot modify them. Password changes invalidate other local sessions. Local password recovery supports expiring links and optional Resend email delivery; see Phase 2 onboarding below.

## Sport workspaces

After signing in, choose the sport you want to work on. The portal shows only that sport?s athletes or players, teams, categories, sessions, and videos. Use Change sport in the sidebar to switch. The selection is stored per account and restored on refresh; a new local sign-in asks for a sport again. Selecting a sport is a view preference within the academy, not a replacement for staff permissions.

Registration forms use the selected sport?s categories and positions or disciplines. Football and futsal include a preferred-foot field. Exports contain the selected sport?s records. Restoring a sport backup preserves other sports? records. Restart the API after updating so migration 0003 creates the sport preference table and scoped activity field.

## Features

- 38 editable sport templates, plus custom sports, age categories, and disciplines.
- Athlete profiles, divisions, competition levels, classifications, guardian contacts, and coach notes.
- Team rosters restricted to compatible sports and categories.
- Training sessions and present/absent/excused attendance.
- Athlete video links, JSON backup/restore, CSV export, and import from the earlier browser workspace.
- Server validation, revision-based conflict detection, and a database audit history.
- Searchable, paginated athlete register, programme overview, squad roster register, training agenda, and video records.
- Login, logout, staff creation, role permissions, and local password changes.

Category templates are starting points, not official federation rules. Video files remain at the linked provider. A fresh database contains sport templates and no invented athlete records.

## Registration and family access

Open **Registrations** in the staff sidebar. Administrators can enable the public application form under its **Settings** tab. The form is available at `/register/`; no account is required to apply. Applications remain pending until reviewed. Full age groups use the waiting list, and staff must free a place before approving an application. Duplicate candidates are shown before approval; bulk imports skip duplicates when requested.

Registration settings include per-age-group capacity, sport-specific custom fields, consent forms, and renewal reminders. The **Registration details** tab holds emergency contacts, renewal dates, trial evaluations, private photos and identification, shared development reports, and team transfer history. Existing profile dialogs also link to these details. Transfer history records changes made after this feature is installed, rather than inventing past transfers.

Use **Family access** to create a parent account linked to one or more children, or a player account linked to one registration. New accounts receive access only to the records explicitly selected by an administrator. Local accounts use an initial password shared privately; hosted accounts require the same verified email and site access. Direct account creation does not send invitations. Use the invitation panel to generate a secure account link or send it by email when delivery is configured. Links can be edited or cleared to revoke record access.

The default minimum age for player accounts is **13**. Players can view their own schedule and published reports and submit availability and absence requests. Parents manage contact details and consent for under-18s. Players aged 18 or older can manage their own contacts and consent. Age and linkage checks run on the server. Family accounts cannot access staff workspace, audit, account-management, or application-review endpoints. Private coach notes, trial notes, other players? details, and other players? attendance are excluded from family responses.

Families sign consent forms using a typed name and an explicit agreement. Receipts retain the authenticated signer ID, registration, timestamp, form version, and the exact signed text. Editing a consent form creates a new version without changing old receipts. Family reports remain private until staff explicitly share them. Approved absence requests set only that player?s attendance to Excused.

Renewal reminders appear **inside the staff and family portals**, using the configured lead time. They do not send email or SMS. Approved renewals extend the existing registration instead of creating another player.

CSV and Excel `.xlsx` imports support up to **250 rows** and **50 columns**, with a **2 MB** file limit and a preview before saving. The first worksheet is used; formulas must be replaced with values. Use ISO dates (YYYY-MM-DD). Custom-field columns can use the field label or `custom:<field-id>`. A CSV template is available in the Import tab.

Photos accept JPEG, PNG, and WebP. Identification also accepts PDF. Files are limited to **512 KB each**, stored privately in SQLite/D1, and require authenticated record access to download. Applications accept up to two files and registrations hold up to 20 documents. Public registration submissions are limited to 10 per hour per connection.

Migration `0004_registration_family.sql` adds the enrollment, family-link, private-document, and transfer-history tables without replacing existing players, staff, or sessions. The local API applies it on restart. The matching hosted migration is `drizzle/0003_registration_family.sql`. Workspace JSON exports retain their previous format; applications, documents, family links, and signed forms require a database backup.

## Player profiles and photos

The Add/Edit Player form includes preferred name, player phone and email, school and class, city/area, home address, up to four parent or guardian contacts, and up to five emergency contacts. Each parent contact can include a relationship, main phone, alternative phone, and email. These fields are optional for existing records; a contact that is entered needs a name and phone number.

A profile photo can be selected in the same form. JPEG, PNG, and WebP camera photos up to 10 MB are accepted by the staff form and resized in the browser to fit the private document limit of 512 KB. The player record, contact details and photo are committed together. No image data is embedded in the workspace JSON. Selecting Use initials instead clears the displayed profile picture while retaining previously uploaded private documents.

Circular photos appear in the player register and profile header. Clicking the circle in the player list opens the player profile with school, address, parents and emergency details. Linked families can view the same profile from the Profile tab or by clicking the child’s circular photo. Player details and photos remain subject to the existing family-link access checks. Photos uploaded through Registration details also update the current profile picture.

Parent contact details are records, not sign-in accounts. Creating or editing these contacts does not create family accounts or grant access; administrators still manage those links under Registrations > Family access. JSON backups include profile fields and image references, but private image files require a database backup.

## Session coaches and comments

New sessions record the signed-in creator and creation time on the server. The planner also has a separate coach-name field, prefilled with the signed-in name. Editing a session does not change its creator; older sessions without creation metadata display Not recorded.

Linked player and parent accounts can open Schedule > Comments in the family portal. Comments are visible only to coaching staff and accounts linked to that registration. Staff can record athlete feedback in the session attendance dialog. Each comment records its authenticated author, role, and timestamps; staff-recorded feedback is labeled Recorded by. Each author can update their own entry for a registration and session. Comments are limited to 2,000 characters and stored separately from the workspace so attendance or session edits do not overwrite them. They are not included in workspace JSON exports.

Migration `0005_session_comments.sql` adds the comment table; the local API applies it on restart. The matching hosted migration is `drizzle/0004_session_comments.sql`.

## Code structure

- `app/`: Next.js App Router pages and styles.
- `components/`: React application views and reusable typed forms.
- `lib/`: shared types, Zod validation, sport templates, and API client.
- `server/`: Hono API, local SQLite adapter, and hosted Worker entrypoint.
- `migrations/`: schema for local SQLite initialization.
- `drizzle/`: matching hosted D1 migration and journal.
- `tests/`: TypeScript domain and SQLite-backed API checks.
- `legacy/`: preserved source from the earlier prototype for reference.

## Validate and build

```sh
npm run typecheck
npm test
npm run build
```

Next.js builds the React application into `out/`. The hosting build bundles those generated assets and the API into `dist/server/index.js`. Generated HTML is a normal framework build output; the application source is React/TypeScript. `.openai/hosting.json` declares the D1 binding. The Sites publication workflow applies hosted migrations and preserves private access. Local and hosted databases are separate.

Workspace requests are capped at 2 MB. The current API commits a validated workspace document in one optimistic transaction; larger deployments should move to paginated record-level endpoints. Site access controls protect the hosted single academy. A public multi-academy SaaS launch still needs tenant isolation, account-recovery workflows, and appropriate video file storage.

## Daily workspace

The Overview starts with today's training and shortcuts to pending applications, absence requests and attendance follow-up. Staff see sessions needing attendance. Counts follow the selected sport; registration counts show a dash until loaded and offer Retry on failure.

Navigation groups existing screens into People, Coaching, Operations and Administration. Attendance supports roster search, one-tap status selection and marking only unrecorded current roster members present. Filtering does not remove hidden players' marks, and historical attendance remains intact. Tap a selected status again to clear it, then use Save attendance to persist changes.

The family overview highlights unsigned current consent forms, upcoming renewals and the latest shared development report. Upcoming sessions are ordered by date and time.

## Phase 2 onboarding

Administrators of an empty academy enter a five-step setup guide: academy and sport, team, player import, staff invitations, and first session. Progress is saved in the workspace and can be resumed after signing in again. Continue later opens the normal portal; use the Overview reminder or Settings > Academy details > Open setup guide to return. Existing academies keep their records and can open the guide from Settings. Imported players are added to the setup team only when the roster checkbox is selected and their sport and age group match.

### Player imports

Registrations > Import now accepts arbitrary spreadsheet headings. Choose a CSV or Excel file, match source columns to player fields, review validation and duplicates, then import selected rows. Invalid rows cannot be selected. Duplicate rows are initially unselected; the server checks duplicates again when saving. Download issues to correct the original file, or return to column mapping. School, address, player phone and guardian name/phone/email columns are supported, along with configured custom fields. Existing limits remain 250 rows, 50 columns, and 2 MB. Formulas are rejected.

### Secure invitations

Settings > Staff access and Registrations > Family access include invitation panels. Invitations create inactive accounts; recipients choose their own password on local installations. Hosted recipients must sign in with the invited verified email and also have site sharing access. Administrators can copy links privately, reissue invitations, or revoke links. Reissuing invalidates the previous invitation. Parent/player invitations retain explicit record links and the minimum player age checks. Direct account creation remains available for existing workflows.

Invitation tokens contain 256 random bits, are stored only as SHA-256 hashes, expire after 48 hours, and can be redeemed once. Token links use the browser fragment so tokens are not included in normal page requests. Password reset links expire after 30 minutes; resetting a password revokes existing sessions and outstanding links. Normal password changes also invalidate outstanding recovery links. Access-token metadata is kept separately from workspace JSON exports.

### Email delivery and password recovery

Without email configuration, administrators can create and privately share invitation or recovery links. To enable automatic email delivery, copy .env.example to .env for the local API and configure:

- PUBLIC_APP_URL: the frontend origin recipients should open, such as http://127.0.0.1:3000 for local development or your HTTPS production origin.
- RESEND_API_KEY: your server-side Resend API key.
- EMAIL_FROM: a sender address authorized in your Resend account.

The local dev:api command loads .env when it exists. Restart the API after configuration. For hosted deployments, set these as server bindings/secrets; never expose the API key through NEXT_PUBLIC variables. The email adapter uses Resend's POST /emails endpoint with an idempotency key (https://resend.com/docs/api-reference/emails/send-email). Accepted for delivery is not a delivery receipt; provider failures remain visible in the administrator panel and the private link can still be copied. No live provider email is sent by the automated test suite.

The local sign-in screen has Forgot password. Recovery responses do not reveal whether an email exists and requests are rate limited. With no email configuration, users ask an administrator to create a recovery link from an invitation panel. If the sole local administrator is locked out, a trusted operator with database access can run npm run recover:admin -- administrator@example.com to generate a private single-use recovery link. Hosted accounts recover their passwords through their sign-in provider.

### Separate demo

Open /demo/ from the sign-in page or setup guide. It uses fictional football and basketball players, teams, sessions, development goals, assessments. Visitors can explore profiles and try attendance. Demo changes exist only in the page's React state, reset on exit or refresh, and make no academy API requests. No demo data is inserted into SQLite/D1.

### Migration and verification

Restart the local API to apply migrations/0006_account_access.sql (user_version 6). Existing accounts are activated by default and keep their credentials and sessions. The matching hosted D1 migration is drizzle/0005_account_access.sql. Workspace onboarding progress uses an optional schema field and does not replace existing records. Apply the hosted migration before publishing the new API.

Run npm run typecheck, npm test and npm run build. scripts/phase2-browser-check.mjs covers the demo, phone layouts, full setup, mapped import and coach invitation acceptance against a separate local QA database and browser profile. Its expected preview ports are 3003 (frontend), 8789 (API), and 9223 (browser debugging); it requires a fresh outputs/phase2-qa.sqlite and outputs/phase2-import.csv fixtures. Test results and screenshots are under outputs/.

## Phase 3 communication (payments excluded)

Fees & payments navigation, overdue dashboard shortcuts, fee permissions in the interface, and revenue metrics are hidden. Existing fee/invoice data and backup compatibility are preserved. No payment gateway, new payment tables, installment plan or payment reminder automation is added in this phase.

### Messages and family inbox

Communication now includes Messages, New message, and administrator Reminders & delivery tabs. Coaches and administrators can address all active families in a sport, one team, or selected players' families. Messages target activated family accounts explicitly linked to the chosen players. A single message supports up to 100 linked accounts. Families have a Messages tab and an inbox summary on their home screen. Read receipts are created only when a recipient selects Mark as read; email tracking pixels are not used. Revoking account links removes access to old messages and cancels unsent deliveries for that recipient. Viewers cannot send messages.

Messages can be immediate or scheduled. New messages are stored separately from the workspace document and are not included in workspace JSON backups. Earlier communication records remain available as legacy records with no verified delivery claim. Cancellation hides an in-app message and cancels unsent deliveries; an external message already sent cannot be recalled.

### Email and SMS setup

Resend email uses the server-side RESEND_API_KEY and EMAIL_FROM from Phase 2. SMS uses the Twilio Messages API (https://www.twilio.com/docs/messaging/api/message-resource). Configure TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and either TWILIO_FROM_NUMBER or TWILIO_MESSAGING_SERVICE_SID on the API server. Restart the local API after changing .env. Provider accounts, authorized senders, billing, and supported destinations must be configured with the provider before live use; automated checks mock all provider calls.

SMS phone numbers must be international E.164 numbers beginning with +. For parents, a guardian contact email must match the invited family account email; its phone number is used. A matching registration contact email/phone is also supported. For player accounts, the player email must match the account email before the player phone is used. A different parent's phone is never chosen as a fallback. Missing destinations or provider credentials produce Blocked deliveries. SMS subjects and messages together are limited to 1,500 characters.

Delivery states distinguish Pending, Processing, Accepted by provider, Delivered, Failed, Blocked, Unknown, and Cancelled. A provider accepting an API request does not prove delivery. Network timeouts are Unknown and are not blindly retried. Check provider records before sending a new message. Failed/blocked deliveries allow manual retry with a maximum of three provider attempts; blocked configuration checks do not count as provider attempts. A single send request processes one external delivery immediately; the scheduler drains the remaining queue.

For confirmed delivery status, expose signed callback endpoints to the provider:

- Twilio: the application sets https://your-origin/api/webhooks/twilio?delivery=... using PUBLIC_APP_URL. Requests are validated using Twilio's HMAC-SHA1 signature and configured account SID (https://www.twilio.com/docs/usage/security).
- Resend: configure https://your-origin/api/webhooks/resend in the provider dashboard and set RESEND_WEBHOOK_SECRET. Delivered, bounced, failed and suppressed events are verified against the raw body using Svix HMAC-SHA256 signatures and a five-minute timestamp tolerance (https://docs.svix.com/receiving/verifying-payloads/how-manual).

A hosting access gate must allow provider requests to these signed endpoints. Without callbacks, successful external requests remain Accepted rather than Delivered. The existing site audience is not changed by this implementation.

### Schedule and renewal reminders

Administrators can enable alerts for training changes/cancellations, reminders before sessions (1 to 72 hours), and registration renewals. In-app delivery is included; email and SMS can be selected independently. All automations start disabled. Configure the academy time zone (Africa/Tripoli by default) so reminders use the academy's schedule rather than the server's local clock. The renewal lead time comes from Registration settings. Reminders are deduplicated across scheduler runs. Schedule-change alerts are committed only with a successful workspace save; stale saves cannot create alerts.

The local API processes reminders and the delivery queue every minute while running. The hosted Worker exports a scheduled handler; configure a hosted cron trigger (for example every minute) to call it. Defining this handler does not activate a hosted schedule. Administrators can also use Process reminders now for a manual check.

### Migration and validation

Restart the local API to apply migrations/0007_operations.sql (user_version 7). The matching hosted migration is drizzle/0006_operations.sql. It adds only communication settings, messages, recipients, deliveries, provider events and reminder deduplication tables. Back up the database to retain inboxes and delivery history. Apply the hosted migration before deploying the new API.

Run npm run typecheck, npm test and npm run build. Communication tests cover linked-record privacy, read acknowledgements, scheduling, cancellation, unavailable providers, email/SMS adapters, queue concurrency, stale-save isolation, time zones, reminder deduplication and signed webhooks. Payment visibility checks verify that the interface hides financial navigation and metrics while retaining historical records.

## Planned Phase 4: Player development advantage

Progress charts, seasonal assessments, video evidence, development plans, and branded PDF reports for parents allow academies to demonstrate the value of their coaching.

## Planned Phase 5: Commercial launch readiness

Isolated academy accounts, subscription plans, tested backup restoration, support tools, and performance checks will let independent academies and teams use the service securely.
