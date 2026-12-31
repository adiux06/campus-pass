# Campus Pass

**Your Campus. Every Experience.**

An independent university event discovery and booking demo designed with Bhubaneswar in mind. The three events are fictional. This is not an official university service. Use synthetic addresses only.

## Run on Windows

Open this directory in VS Code with the Java Extension Pack installed. Start PostgreSQL on localhost port 5432. The campus user needs permission to create tables in the campus database. Choose **Campus Pass (local)** and press F5. Enter the local database password in the masked prompt. The debugger supplies POSTGRES_PASSWORD to the process. Update javaExec in .vscode/launch.json if the Temurin 25 installation moves.

Open http://127.0.0.1:8080/ and stop with Shift+F5. Use the same browser and hostname every time. Localhost and 127.0.0.1 have separate browser storage. If an older ticket was saved at http://localhost:8080/ use that address.

Spring Boot 3.5.7 serves a bundled React application, so normal startup needs no separate frontend server. The Java target is 21. Use a JDK supporting release 21 and Maven 3.9 for terminal builds.

    mvn package

The runnable JAR is target/campus-pass-1.0.0.jar. Spring reads DATABASE_URL (default jdbc:postgresql://localhost:5432/campus), POSTGRES_USER (default campus) and POSTGRES_PASSWORD (required). Supply secrets through the environment. On startup schema.sql creates missing tables and inserts missing demo IDs without replacing existing rows.

## Phase 1 design and architecture

    Browser → React Router → TanStack Query / fetch → Spring MVC → JdbcTemplate → PostgreSQL
       └── localStorage keeps this browser's ticket references and theme

- Discover.tsx renders the featured carousel, category choices, search results and cards. The first featured event follows API order. Hash routes let Spring serve a single HTML entry point even when a detail page is reloaded. Search and filters are encoded in the URL.
- main.tsx connects the theme, routes, event details, native modal dialogs and tickets. Tailwind utilities handle layout alongside shared CSS variables for ink, surface, border and accent colors. Manrope, green and mint accents, Lucide icons and restrained motion replace the earlier canvas hero.
- api.ts centralizes the HTTP contract. GET /api/events refreshes on focus when stale, every 30 seconds in active tabs and after mutations. Polling can briefly show stale availability. The server makes the final booking decision.
- POST /api/events/{id}/tickets receives a JSON email. A transaction locks the event row with FOR UPDATE before checking availability. The normalized email and event form a unique pair. Ticket creation and decrement commit together. Invalid addresses return 400, duplicates and sellouts return 409.
- DELETE /api/tickets/{uuid} locks the event and restores a seat only when one ticket row was removed. Retrying cancellation returns 204 without increasing capacity twice.

## Edit the interface

Use Node 22.12+ or a newer compatible release. With Spring running, from web/ run

    npm ci
    npm run dev

Vite proxies /api/ to 127.0.0.1:8080. After editing, run the following from web/ and restart Spring Boot.

    npm run bundle

This type-checks the frontend, builds dist and merges it into src/main/resources/static. It preserves unrelated resources and older hashed files. Check in the new index and referenced assets together. A client-only build can report ignored use-client directives from third-party libraries.

## Repeatable checks

Use an idle local demo with event 1 available. From the repository root run

    node --test tests/booking.mjs

This checks email validation, booking, duplicate rejection, seat accounting and repeated cancellation. From web/ after npm ci run

    npx playwright install chromium --only-shell
    npm run check

Chromium checks the home and details layouts at 320, 390, 768 and 1360 CSS pixels, filters, switches theme and searches. Screenshots go to target/. To also submit and cancel a synthetic booking after reloading the ticket, use PowerShell in web/

    $env:BOOK='1'
    npm run check
    Remove-Item Env:BOOK

Only run write tests against your local demo. Both use random example.org addresses and clean up their own tickets. Maven packaging does not execute these Node tests.

## Optional Docker environment

Set POSTGRES_PASSWORD in the shell before starting Compose. For an existing volume use its original password. Changing the variable does not reset it. Stop the local server first or set CAMPUS_PORT to a free port.

    docker compose up --build

Compose uses its own db service and named volume. With the Compose app running, python tests/last_seat.py creates a temporary one-seat event, races two requests, checks repeated cancellation and removes its fixture. Only use this test against Compose. Stop with docker compose down. The named volume retains bookings.

## Scope and assets

Ticket references are cancellation credentials. Keep them private. There is no verified identity, account recovery, cross-device sync or email delivery. Clearing storage loses the local reference. Do not use real student data. The current API has no dates, organizers or ranking data. Calendar, society management, personalization and live notifications are outside this phase.

The illustrative event photos are not KIIT campus photography. Local WebP files under web/public/images use the source identifiers from Unsplash. Sources are [concert](https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3), [audience](https://images.unsplash.com/photo-1506157786151-b8491531f063), [electronics](https://images.unsplash.com/photo-1518770660439-4636190af475) and [cinema](https://images.unsplash.com/photo-1489599849927-2ee91cede3ba). Replace with authorized institution material before an official pilot. The Manrope license is bundled with the font.
