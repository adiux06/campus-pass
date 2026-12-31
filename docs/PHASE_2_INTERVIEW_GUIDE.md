# Campus Pass · Phase 2 interview guide

## A short project walkthrough

“I kept the Spring Boot application as one deployable service. I split identity, events and booking into modules, then moved ticket ownership from the browser to PostgreSQL. The hardest part was protecting both existing reservations and the final seat when two users book simultaneously. I tested the migration with a preexisting anonymous ticket and tested locking with two transactions against real PostgreSQL.”

Use the example only after you can explain what each line means. Start the walkthrough as a visitor, book after verifying a synthetic account, reopen the account in another browser and cancel. Show the two migration scripts and the race test.

## How the pieces work

1. **Spring Security.** A request enters a chain of filters before a controller. SecurityConfig restores the identity from the HTTP session, checks account status, session version, roles and expiry, then enforces the endpoint rules. Spring also validates CSRF for writes. AuthController explicitly saves the new security context after a successful login.
2. **Authentication and authorization.** Login establishes who is making a request. Authorization asks what that identity can do. A student can call the cancellation endpoint, but BookingRepository still has to match the ticket's user_id.
3. **Password hashing.** AuthService uses BCrypt with a work factor of 12. The encoder generates a salt and includes it in the stored hash. At login, matches checks the supplied password against that hash. The service rejects passwords longer than 72 UTF-8 bytes to avoid ambiguous BCrypt inputs.
4. **Sessions and cookies.** The server stores the security context. The browser returns an opaque CAMPUS_SESSION cookie. HttpOnly prevents JavaScript from reading it. SameSite=Lax limits cross-site transmission. Secure is enabled for HTTPS deployment. Login replaces the old session, and logout invalidates it.
5. **Sessions and JWT.** One origin and one application make server-side sessions easy to manage. There is no browser refresh-token lifecycle. A signed JWT could remain valid until expiry unless revocation was added. Here session_version lets a password reset revoke other sessions on their next API call. Multiple servers would need shared session storage or deliberate routing.
6. **CSRF.** A browser may send a cookie with a request initiated elsewhere. The application also requires a value read from /api/auth/csrf in a custom header. A foreign page cannot normally read this same-origin response. CSRF protection does not solve malicious JavaScript running within the application.
7. **Email verification.** Registration creates a pending user. Tokens generates 32 random bytes, sends the raw value in a private link and saves a SHA-256 digest with an expiry. Verification deletes and retrieves the matching unexpired row in the same transaction as activation. The local preview proves the workflow, not control of a real university inbox.
8. **DTOs.** Forms.Register has explicitly allowed fields. StudentDetails is shared with profile editing and excludes roles, status, account ID and email. Unknown fields are rejected. Profile contains display information without password hashes or recovery secrets.
9. **Controller, service and repository.** BookingController maps HTTP requests to Java arguments. BookingService decides eligibility and transaction order. BookingRepository executes parameterized SQL. That separation lets the race test invoke a real service from two threads without simulating two browsers.
10. **Flyway.** A new database receives V1 and V2. A compatible legacy database is marked at V1 before V2 runs. The history table records which changes ran. An application restart should not replay migrations. A changed requirement gets a later migration.
11. **Foreign keys and indexes.** A non-null tickets.user_id must reference a real user. The unique index on user_id and event_id also helps list one account's tickets. A unique roll number catches simultaneous signups. Extra indexes cost storage and additional work during writes.
12. **Transactions.** The Spring proxy starts the transaction when the controller calls BookingService.reserve. The event lock, insert and seat decrement use the same transaction. A runtime failure rolls the work back. Calling another method on the same object directly can bypass proxy advice.
13. **Concurrency.** SELECT FOR UPDATE serializes decisions for a particular event. If one seat remains, the first request decrements to zero and commits. The waiting transaction then sees zero. A capacity check alone would not prevent both requests reading the earlier value.
14. **Ownership.** Identity comes from the server session. A user cannot choose a different owner by sending a JSON email or user ID. Listing, cancellation and cancellation history use the authenticated UUID. Anonymous historical rows stay unclaimed.
15. **React and Spring.** HashRouter controls pages. TanStack Query fetches profiles, events and tickets. web/api.ts obtains a CSRF value before mutation. After successful writes the client invalidates affected queries. A fresh GET reads the committed result. Theme preference is the only new browser-persisted UI value.

## Twenty technical questions and answers

### 1. Why use a modular monolith?

Identity and booking share a small relational model. A single JVM gives simple deployment and local transactions. Packages isolate responsibilities while avoiding distributed failure handling, network retries and distributed locks. If a module later has independent scaling requirements, its service boundary provides a starting point.

### 2. Why keep Spring JDBC?

The key operations are short SQL queries that depend on PostgreSQL row locks and DELETE RETURNING. JDBC exposes their exact behavior. DataClassRowMapper maps read models to records. The trade-off is maintaining SQL and column names explicitly when the schema changes.

### 3. Why check for duplicates twice?

The service gives a clear conflict message. A database unique constraint still protects the invariant if a future code path omits the service check. Legacy tickets retain the original event and email uniqueness, and account-linked rows gain event and user uniqueness.

### 4. Can a visitor submit someone else's email to reserve a seat?

The filter chain requires STUDENT. BookingController accepts only the event ID and authenticated Identity. BookingService gets the verified email from that principal. The integration test supplies a stranger's email and checks that the stranger has no resulting ticket.

### 5. What happens if two cancellation requests arrive together?

Both must lock the same event. The SQL moves only a deleted ticket into history and increments availability only when one row was moved. A retry can find that account's history and return 204. Another account sees a generic missing ticket response.

### 6. What is the difference between hashing passwords and hashing link tokens?

People choose predictable passwords. BCrypt deliberately adds work and salts each hash. A 256-bit random link already has high entropy, so a deterministic digest allows a database lookup without storing the live link. The original link still needs confidential delivery and a short lifetime.

### 7. How do you prevent a reset link from being used twice?

Tokens.consume deletes a matching unexpired row and returns its user ID in one SQL statement. Only one concurrent transaction can consume that row successfully. Password validation and update are transactional, so failure rolls back consumption as well.

### 8. How does logout differ from resetting a password?

Logout invalidates the current session. Password reset also increments a database version. The security filter compares each session's recorded version with the current one, rejecting sessions created before the reset. This includes a browser on another device.

### 9. How do you avoid exposing whether an account exists during recovery?

The controller returns the same successful response for an absent address and an eligible address. Only an eligible account receives a link. Rate limits reduce repeated requests. Synchronous mail still creates timing differences, so a deployment should consider asynchronous delivery through a transactional outbox.

### 10. What stops a student from promoting themselves?

The registration repository inserts STUDENT explicitly. Neither registration nor profile DTO accepts role fields. A submitted roles array is rejected with 400. Stored authorities are checked against current roles on subsequent API requests. Future privileged endpoints will also need resource-level permissions.

### 11. Why can a correct password still fail to sign in?

The account may still be pending or disabled. Pending users must verify the inbox first. Disabled accounts cannot sign in. Repeated attempts can also hit a rate limit. Separate status checks make it possible to revoke access without deleting bookings.

### 12. Why rotate the session after login?

A session that existed while browsing anonymously should not become a permanent key to an authenticated identity. The login controller invalidates the earlier session and saves the security context in a new one. The frontend obtains a fresh CSRF token before the next write.

### 13. Why keep legacy tickets unassigned?

A stored email in the original demo was self-reported. Assigning every matching reservation would let a later registrant take control without proving who made the booking. The migration preserves the row and seat count, leaving future recovery to an explicitly reviewed process.

### 14. Why add a history table?

Phase 1 deleted a ticket to release the unique seat registration. Moving the deleted row to history preserves that behavior, lets the student book again and records the cancellation. The profile can show genuine cancelled bookings without claiming attendance.

### 15. How do you know the migration preserves data?

The isolated runner can initialize the original schema, insert an anonymous reservation and decrement its event's count. The legacy test confirms the same count and anonymous row after migration. It also registers a matching address and checks that the new account receives no inherited ticket. Production still needs a backup and a schema review.

### 16. Why use PostgreSQL for the integration test?

Row locks, timestamp types, data-modifying common table expressions and UUID mapping are database-specific. The runner creates a disposable native PostgreSQL cluster on a separate port. This tests the actual engine without using development records or requiring Docker.

### 17. What does the concurrent test prove?

Two independent users wait at a barrier and then reserve the same one-seat event through the transactional service. The assertions require one success, one conflict, one ticket and zero seats left. This checks a specific race. It does not establish throughput or behavior under hundreds of requests.

### 18. How do you handle stale seat counts?

The browser polls and refreshes after booking or cancellation. Another user can take the final seat between refreshes. The server therefore repeats eligibility and capacity checks under the event lock. The UI displays the conflict and refreshes the list.

### 19. How would you explain the HTTP errors?

400 indicates invalid fields, 401 usually means a missing or invalid login, 403 covers a forbidden action or failed CSRF validation, 404 avoids exposing another person's ticket, 409 denotes state conflicts and 429 requests a pause. The error body contains a status and safe message. Clients should not receive raw SQL or stack traces.

### 20. What remains before a real university pilot?

Verify institution-specific policies, use authorized SMTP and TLS, review account recovery and legacy claims, configure managed backups and data retention, and test deployment and load. Self-declared profile data is not official university enrollment. The role model reserves future permissions, while society assignment and event approval belong to the next phase.
