# SubSave

**Stop paying for what you don’t use.** A React + Spring Boot application with real PostgreSQL persistence, private accounts, manual usage tracking, explainable waste analysis, and renewal reminders.

![Dashboard](docs/screenshots/dashboard.png)

## Repository safety and organization

See [SECURITY.md](SECURITY.md) for publication checks and deployment settings, and [the folder guide](docs/PROJECT_STRUCTURE.md) for the organized source layout.

```bash
npm run security:install-hooks
npm run check:publish
```

The project includes local pre-commit/pre-push secret checks, GitHub CI, and Dependabot configuration. All environment files, including `.env.example`, stay local and are excluded from Git. The local database, real environment files, keys, receipts, generated reports, and dependencies are excluded. No GitHub remote or automatic upload is configured.

## Run locally without Docker

Requires Java 21, Maven, Node 20.19+ or Node 22, and an internet connection for the first dependency download. Linux/macOS, non-root user. Chrome is used by browser tests.

```bash
npm run dev
```

Open **http://localhost:5173**. The optional local launcher downloads a real PostgreSQL binary, stores the development database and a generated JWT key under `.local/`, and starts the backend at **http://localhost:18080**. The backend and PostgreSQL bind to localhost; PostgreSQL uses port 55432 and a generated password kept privately in `.local/database-password`. Keep `.local/` out of Git and use the standard setup for public deployments. Stop with Ctrl+C. Restarting preserves data.

Choose **Try demo** on the landing page for an explicitly labeled, separate demo account, or register a clean personal account. Demo figures are calculated from illustrative records, not current verified service prices. Each demo launch creates a separate account. Demo mode is disabled by default outside the local launcher.

## Standard local setup

Create a PostgreSQL database named `subsave` and an application role with schema permissions. Set environment variables in the backend shell:

```bash
export DATABASE_URL=jdbc:postgresql://localhost:5432/subsave
export DATABASE_USER=subsave
export DATABASE_PASSWORD='your-database-password'
export JWT_SECRET="$(openssl rand -base64 48)"
export FRONTEND_ORIGIN=http://localhost:5173
cd backend
mvn spring-boot:run
```

In another terminal:

```bash
cd frontend
npm install
API_PROXY=http://localhost:8080 npm run dev
```

Flyway applies migrations automatically. The backend refuses to start without a database password and a JWT key of at least 32 bytes. `.env` is read by Docker Compose; Maven does not automatically load it. Export variables explicitly for the standard local setup.

## Docker Compose

```bash
touch .env
# Set DATABASE_USER=subsave, DATABASE_PASSWORD, and JWT_SECRET in .env locally.
# Environment files are not included in the repository; never commit them.
docker compose up --build
```

Open http://localhost:5173. Compose runs PostgreSQL 16, the Java backend, and nginx with the compiled React frontend. `docker compose down` keeps the volume; deleting the volume removes all data. Docker was unavailable in the implementation environment, so this path has not been executed here.

## Implemented workflows

- Public landing page, interactive savings calculator, FAQs, responsive layout, dark mode.
- Registration, BCrypt password hashing, login/logout, 15-minute JWT access cookies, seven-day rotating refresh cookies with hashed server-side storage, session revocation, auth rate limits, protected owner-scoped APIs.
- SMTP-configurable email verification and password reset, single-use expiring links, session revocation on reset. Verification status is visible but verification is not required to use a local account.
- Subscription creation/editing/deletion/archiving, catalog shortcuts, search, category/status filtering, cost/risk/renewal sorting, cards and table views, trial tracking, manual cancellation confirmation, and an expandable/collapsible sidebar.
- Recorded usage logs and last-used date, usage-frequency selection, billing-period cost per use without division by zero.
- Dynamic dashboard, normalized recurring costs, monthly budget utilization, recorded-payment trends, category allocation, upcoming renewals, usage check-ins.
- Transparent waste scoring with exclusive inactivity bands, unknown usage handling, category overlap, cost and renewal signals. Review deferrals and a read-only cancellation simulator.
- Monthly/weekly/list calendar with clickable subscription details and renewal totals.
- Deduplicated in-app renewal/trial notifications, read/unread controls and removal. Optional SMTP renewal reminders when enabled in account settings.
- Recorded payment history, date filters, separate projections and actual payments, subscription/payment CSV exports.
- Savings goals and user-confirmed avoided renewals. Only cancelled subscriptions can generate savings, on or after their scheduled renewal date; each service/date is unique and amounts cannot exceed one billing-period charge.
- PDF receipt text extraction, PNG/JPEG OCR through Tesseract, editable payment preview and manual fallback. Strict file size/type checks, no permanent receipt retention.
- Profile and budget changes, budget change history, full personal data export and account deletion.

## Financial rules

All persisted currency values are PostgreSQL `NUMERIC`; calculations use Java `BigDecimal`. This version supports **INR only**, avoiding invalid addition across currencies. Monthly normalization: weekly ×52÷12, quarterly ÷3, half-yearly ÷6, yearly ÷12, custom interval amount ×365÷(days×12). Per-service monthly estimates are rounded to two decimal places before summation. Annual estimates are monthly estimates ×12, so minor rounding differences from direct annual arithmetic are possible.

Inactivity contributes 15 points at 7–14 days, 30 at 15–29 days, or 50 at 30+ days. Missing usage contributes no inactivity points. Self-reported rare usage adds 20, an active service in the same category adds 15, monthly cost ≥₹1,000 adds 10, and renewal in 0–3 days adds 5. Score is capped at 100. Low <30, medium <60, high <80, critical ≥80. Potential savings sum high/critical active subscriptions; they are not realized savings or guaranteed redundant services. Health is 100 minus average risk.

Usage is manual. Cost per use uses sessions in the interval immediately before the stored renewal date. Record payments separately; projected renewals do not fabricate payment history. For active services with auto-renew enabled, the scheduler advances overdue renewal dates using an anchor day, preserving month-end and leap-year behavior. It never creates payment records from this projection. Future renewals, external cancellations, and savings are never silently assumed.

## Email and receipt dependencies

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM`. SMTP uses STARTTLS and timeouts. Enable renewal email in Settings; in-app delivery remains functional without SMTP. Delivery failures are recorded as failed and do not prevent in-app reminders. Failed renewal emails are not automatically retried, avoiding uncertain duplicate sends.

For local image OCR, install the `tesseract` executable and English language data. The backend Dockerfile includes it. Text PDFs work without OCR. Scanned PDFs currently use manual fallback; convert a receipt page to PNG/JPEG for OCR. Extraction suggests an amount and shows raw text; other fields remain editable and require confirmation. Provider/date/currency inference is intentionally conservative.

## Tests

```bash
mvn -f backend/pom.xml test
npm --prefix frontend run build
# With npm run dev running:
npm --prefix frontend run test:e2e
```

Backend tests start an isolated real PostgreSQL instance through Zonky Embedded Postgres. They cover finance rules, registration, owner isolation, CRUD, usage, payments, simulator non-mutation, cancellation estimates, refresh/logout, validation, and duplicate reminders. No Docker is needed. Browser tests use a real API and database and cover demo navigation, simulator, theme, mobile overflow, registration, subscription creation/editing/usage/deletion. Set `CHROME_PATH` if Chrome is installed elsewhere. Browser test demo requests require `DEMO_ENABLED=true` (the local launcher enables it).

## API documentation

Local launcher: http://localhost:18080/swagger-ui/index.html and `/v3/api-docs`. Compose: http://localhost:5173/swagger-ui/index.html. Import `docs/api/SubSave.postman_collection.json` for examples. Browser sessions use HttpOnly cookies; mutating protected requests must include the configured `Origin` and `X-Requested-With: XMLHttpRequest`. The frontend adds these automatically. Cookie credentials are never stored in localStorage; only theme preference is stored there.

## Deployment

For deployment, set `SPRING_PROFILES_ACTIVE=production` and `API_DOCS_ENABLED=false` in addition to the settings below. See [SECURITY.md](SECURITY.md) for the runtime boundaries and GitHub settings.

Use managed PostgreSQL with backups; deploy the containers behind HTTPS, set `FRONTEND_ORIGIN` to the exact public origin and `SECURE_COOKIE=true`, set a strong unique JWT key through your secret manager, and keep `DEMO_ENABLED=false`. Use same-origin `/api` routing. Restrict database network access and use a dedicated non-superuser application role. Pin images to tested digests, configure SMTP, and run the tests against the target deployment. Add centralized monitoring and a distributed rate limiter before running multiple backend replicas. This implementation uses an in-memory per-IP, per-minute authentication limiter for a single instance; configure trusted proxy handling deliberately.

## Scope and remaining work

This is a working application, not a claim that every item in the supplied production brief is finished. The current backend uses parameterized Spring JDBC rather than JPA/Hibernate and has a compact controller/service structure. Frontend modules separate pages, common components, charts, layout, API services, formatting helpers, and constants. Remaining brief items include category-specific budgets, user timezones/multiple currencies and FX, configurable multiple reminder intervals, full historical spending comparisons, payment editing, goal editing, richer duplicate comparisons, integration hooks, scanned-PDF OCR, and exhaustive component/Mockito/Testcontainers suites. Tests use real embedded PostgreSQL rather than Testcontainers. No external automatic usage integrations or subscription cancellation are performed.
# SubSave
