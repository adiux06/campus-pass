# Campus Pass

Your Campus. Every Experience.


An independent student event platform prototype. KIIT is the intended first pilot, with no official affiliation, integration or identity assurance. The starter events are fictional. Use synthetic data for development.

## Local Windows setup

1. Install JDK 21 or 25, Maven 3.9, PostgreSQL and VS Code's Java Extension Pack. Java targets release 21. Adjust javaExec in .vscode/launch.json if your JDK location differs. There is no Maven wrapper in the repository.
2. Stop the old app with Shift+F5. Before the first upgrade take a backup of **campus** in pgAdmin. Keep it outside the repository. The campus owner needs CREATE in public and permission to ALTER events and tickets. Use only a dedicated campus database. No superuser is needed for normal operation.
3. Open this folder, select **Campus Pass (local)** and press F5. The masked prompt sets POSTGRES_PASSWORD in the launched process. The local profile binds to 127.0.0.1 on port 8080. Flyway inspects the schema before upgrading. Review any migration error before retrying. Never reset a real database to fix migration history.
4. Open http://127.0.0.1:8080/ and choose Sign in → Create account. Use a fictional identifier at the configured domain. The email domain is checked, while roll number and department are self-declared. For a completely isolated demonstration use the test runner below.
5. In File Explorer open **%USERPROFILE%\.campus-pass-mail**. Sort by date and privately open the newest text file for your address. Paste its complete link in the same browser and click Verify email. Return to the original tab to sign in. Password recovery uses a separate link in this directory. These files contain private links. Delete consumed or expired previews. They are never served over HTTP. Local mode sends no SMTP mail.
6. Book an event, sign in from a second browser and open My tickets. Cancel once and check the history. Sign out from Profile. Stop Spring with Shift+F5.

Command-line builds use mvn package. The runnable file is target/campus-pass-1.0.0.jar. A second JVM on the same port will fail. The local app and the packaged app use the same bundled UI.

## Schema and recovery

The local Git tag **phase-1-local** is a code checkpoint. Inspect it with git show or use git worktree add --detach ../campus-phase1 phase-1-local for a separate copy. A Git checkout does not undo database migrations. Do not point the old application at migrated data because its cancellation endpoint predates account ownership.

- Startup SQL initialization is off. Flyway owns public.flyway_schema_history. V1 contains the original schema and three demo rows for empty databases.
- For a nonempty unversioned schema, config/Migrations requires the two original tables, expected columns and ticket uniqueness. It marks V1 as already present and applies V2. It stops on unexpected table sets. The check is a compatibility guard, not a full schema comparison. Flyway clean is disabled.
- V2 adds universities, departments, users, student_profiles, roles, user_roles, email_verification_tokens, password_reset_tokens and booking_history. It extends events and tickets without replacing legacy rows. New event times use timestamptz. Unknown schedules, organizers, photos and legacy booking times stay null. Creation timestamps for old events indicate the migration time.
- New tickets reference users. Existing anonymous tickets retain null user_id and keep their seats. Matching an email never gives control of a previous ticket. An existing registration may therefore block booking that event again. Reconciliation requires a separately reviewed proof-of-ownership process. The new UI ignores old browser ticket references.
- For recovery preserve the failed database, restore a verified backup to an isolated environment and investigate. Never edit released migrations or delete Flyway history. Use a new migration for further schema or institution changes.

## Structure

    React / TypeScript → TanStack Query → Spring Security → controllers
                                                   ↓
                                      services and transactions
                                                   ↓
                                       JDBC repositories → PostgreSQL

    universities 1 ── * departments 1 ── * student_profiles 1 ── 1 users
    users * ── user_roles ── * roles
    users 1 ── 0..1 verification token and 0..1 reset token
    users 1 ── * tickets * ── 1 events
    users 1 ── * booking_history * ── 1 events

The auth module handles passwords, links and sessions. user owns profiles, event handles public reads and booking controls reservations. security checks access before controllers. common carries the session identity, config handles migration and exception maps failures to JSON. The browser keeps the theme preference locally. Accounts and tickets come from the server.

## Authentication and authorization

Public registrations receive STUDENT only. A verification link activates a PENDING account. DISABLED prevents login and invalidates sessions on their next API request. Status changes are operator-controlled in this phase. When disabling an account, also increment users.session_version to prevent reuse after reactivation. ORGANIZER and FACULTY have dedicated role-protected APIs for event management and approval. ADMIN functionality remains planned. Unlisted API paths are denied. Profile edits only accept fullName, department, branch and graduationYear.

Passwords require at least 12 characters and at most 72 UTF-8 bytes. BCrypt cost is 12. Random verification and reset tokens are hashed in the database, replaced on reissue and consumed once. Verification lasts 24 hours and reset lasts 20 minutes. Links use the hash route to keep secrets out of request URLs. Reset increments the session version. Login rotates the session and CSRF state. Cookies are HttpOnly and SameSite=Lax. HTTP is allowed for loopback development. Production uses Secure cookies. Sessions expire after 30 minutes without requests, with an eight-hour upper bound checked on API access. Polling counts as activity.

The in-memory per-minute limits cover registration, login and mail requests. Counts reset on restart. A multi-instance deployment would need shared session and rate-limit storage and trusted proxy configuration. Mail delivery is synchronous. Generic recovery responses do not equalize response time. Protect preview files and use a private OS account. This is a prototype requiring review before real enrollment.

## API

All paths below start at /api. Keep the session cookie. Before each write fetch GET /auth/csrf and send its token in X-CSRF-TOKEN. Use application/json for request bodies. GET /auth/me returns 401 for a visitor. Errors include status and message. Validation failures use 400, access failures 401/403, absent or unowned resources 404, conflicts 409 and throttling 429.

| Method and path | Input or result |
|---|---|
| GET /auth/csrf | token and domain |
| POST /auth/register | email, rollNumber, password, confirmPassword, details object with the four editable fields. Returns 201 |
| POST /auth/login | email and password. Saves the session |
| POST /auth/logout | Invalidates the session |
| GET /auth/me or /users/me | Authenticated profile and roles |
| PATCH /users/me | Complete set of four editable fields. Returns updated profile |
| POST /auth/verify-email | token |
| POST /auth/resend-verification or /auth/forgot-password | email. Generic response |
| POST /auth/reset-password | token, password and confirmPassword |
| GET /events or /events/{id} | Public published, cancelled and closed event data and bookable flag |
| POST /events/{id}/tickets | No body required. Session determines identity. Returns 201 with id and eventId |
| GET /tickets/me | Current and cancelled bookings for this account |
| DELETE /tickets/{id} | Owner only. Returns 204 including retries by the same owner |


## Phase 3 - Event Management

The event management backend introduces an approval workflow:

DRAFT -> PENDING_APPROVAL -> PUBLISHED or REJECTED

- Organizers can create, edit and submit their own events.
- Faculty can approve or reject submitted events.
- Rejection requires a reason.
- Self-review is prohibited.
- Conditional database updates prevent duplicate reviews.
- Unapproved events are hidden from public listings.
- Flyway V3 extends the event schema with ownership and review metadata.

### Event management APIs

| Method and path | Purpose |
|---|---|
| GET /api/organizer/events | List owned events |
| POST /api/organizer/events | Create draft |
| PUT /api/organizer/events/{id} | Edit draft or rejected event |
| POST /api/organizer/events/{id}/submit | Submit for review |
| GET /api/faculty/events/pending | List pending requests |
| GET /api/faculty/events/reviewed | List recorded reviews |
| POST /api/faculty/events/{id}/approve | Approve and publish |
| POST /api/faculty/events/{id}/reject | Reject with reason |

### Development status

- Student authentication and ticket management implemented.
- Responsive student interface implemented.
- Organizer creation, editing and submission manually tested.
- Faculty access restrictions manually tested.
- Faculty approval and rejection backend implemented; end-to-end testing pending.
- Organizer and faculty dashboards planned.
- QR attendance, waitlists and admin management planned.

This project is an independent university event management prototype, not an official KIIT service.

## Environment and deployment

| Setting | Purpose |
|---|---|
| DATABASE_URL | JDBC URL, defaults to jdbc:postgresql://localhost:5432/campus |
| POSTGRES_USER, POSTGRES_PASSWORD | Default user campus. Supply password privately |
| UNIVERSITY_DOMAIN | Lowercase student domain, defaults to kiit.ac.in. Set before first migration |
| SPRING_PROFILES_ACTIVE | local for loopback preview, prod for SMTP |
| CAMPUS_URL | Trusted origin without trailing slash. Defaults to http://127.0.0.1:8080 |
| CAMPUS_PREVIEW | Optional private local directory outside web roots and source control |
| MAIL_FROM, SPRING_MAIL_HOST, SPRING_MAIL_PORT, SPRING_MAIL_USERNAME, SPRING_MAIL_PASSWORD | Required SMTP configuration for deployment. Use STARTTLS, typically on port 587 |

The default nonlocal configuration requires HTTPS and configured SMTP. No SMTP credentials are included. Never enable local in a deployment. Compose uses the prod profile and a separate PostgreSQL volume. Configure the environment above and an HTTPS reverse proxy in front of its loopback port before docker compose up --build. Stop with docker compose down. Keep the existing database password for an existing volume. Do not use real mail during local development.

## Frontend and tests

In web/ use npm ci, then npm run dev for Vite with an API proxy or npm run bundle to type-check, build and copy the UI into Spring static resources. Rebuild the Java package afterwards. Node 22.12+ is recommended. For account flows use the bundled origin so preview links and sessions match.

Docker is unnecessary. The Windows runner creates a temporary PostgreSQL cluster bound to 127.0.0.1:55483 with a random password and a dedicated campus_phase2_test database. It uses local mail previews, a synthetic example.edu domain and removes its temporary cluster on normal shutdown. Run each command separately from the repository root. Do not dot-source the script. Override -PgBin if PostgreSQL 19 is installed elsewhere.

    powershell.exe -NoProfile -File tests/isolated.ps1
    powershell.exe -NoProfile -File tests/isolated.ps1 -Legacy
    cd web
    npm ci
    npx playwright install chromium --only-shell
    cd ..
    powershell.exe -NoProfile -File tests/isolated.ps1 -Browser

The first two runs execute JUnit, MockMvc and PostgreSQL tests. Legacy starts with one anonymous reservation. The race test uses two competing service transactions. Normal Maven builds skip the isolated suite unless launched by this runner. Browser mode packages the app on port 18082, runs Chromium against real HTTP endpoints and saves screenshots in target. It checks the account workflow at 390px and exercises navigation, search, filtering, theme persistence, login, registration layout, event details, expanded passes and profile widths at 320, 375, 390, 430, 768, 1024, 1366, 1440 and 1920 CSS pixels. Reduced motion is requested at 375px.

## Frontend design

The sticky header and theme controls live in web/Shell.tsx. Discover.tsx and EventPage.tsx share the same API event data, card grid and artwork. BookingDialog.tsx handles confirmation and cancellation. Account.tsx and Fields.tsx handle student forms. Wallet.tsx renders the profile, ticket details and cancellation history. Reusable components and motion presets live in ui.tsx. The CSS entry point is style.css with design tokens in styles/base.css and layout styles split by feature.

The current campus panorama and event artwork are original AI-generated illustrations of fictional scenes. They are not documentary photographs of KIIT. The ticket mark is an original SVG. Manrope and Instrument Serif are served locally under their SIL Open Font Licenses in web/public/manrope-license.txt and web/public/art/serif-license.txt. The UI uses current API fields when present, without invented dates, fabricated admission checks or QR codes.

If the new UI appears but sign-in fails with 404, check the server version. An unauthenticated request to /api/auth/me should return 401. A previously running Phase 1 process can pick up new static files while still running old Java classes. Stop it, back up campus before the first upgrade and use the masked F5 configuration.

See [the interview guide](docs/PHASE_2_INTERVIEW_GUIDE.md). The earlier Phase 2 interface in the comparison captures used illustrative photos from Unsplash [concert](https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3), [audience](https://images.unsplash.com/photo-1506157786151-b8491531f063), [electronics](https://images.unsplash.com/photo-1518770660439-4636190af475) and [cinema](https://images.unsplash.com/photo-1489599849927-2ee91cede3ba).
