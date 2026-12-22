# Security and publication

Secrets and personal data belong in ignored local files or a deployment secret manager. This repository contains application source and empty configuration examples; the development database is not part of the project to upload.

## Before committing

```bash
npm run security:install-hooks
npm run check:publish
python3 -m unittest discover -s scripts/security -p 'test_*.py'
```

The local Git hooks check staged blobs before committing and current tracked files plus available Git history before pushing. This catches a staged secret even when the working file has subsequently been cleaned. The scanner uses pinned Gitleaks v8.30.1; the downloaded archive is checksum-verified, and findings are redacted. Linux x64 downloads the scanner into ignored `.local/tools/`; on another platform install Gitleaks or set `GITLEAKS_BIN`.

Publication checks reject environment files other than an empty `.env.example`, private keys, credentials folders, database files/backups, uploads, local state, build outputs, symlinks, and oversized files. Do not bypass those checks or force-add private files. Hooks are local configuration: each clone must run `npm run security:install-hooks`. GitHub CI provides a separate scan after upload; local checks are what catch mistakes before upload. No scanner guarantees that every possible credential format or private document will be recognized.

The exact integration-test JWT fixture is intentionally public and only used with disposable test databases. It has a narrow scanner exemption. Real provider tokens and private keys are still checked in test sources.

## Files that remain private

- `.env`, `.env.*` other than `.env.example`, and any SMTP/database credentials.
- `.local/`, including the persistent PostgreSQL database, generated JWT key, and generated local database password.
- Private certificates/keys, database exports, uploaded receipts, logs, and reports containing personal information.

Never put a secret in a `VITE_` variable: Vite embeds those values in public browser code. `VITE_API_URL` is a public endpoint, not a credential. Vite configuration rejects other `VITE_` variables so secret-shaped settings cannot silently be embedded. The website font and generated illustration are bundled locally, so rendering the home page does not request third-party image/font servers.

## Runtime protections

- BCrypt password hashes, short-lived signed access tokens, hashed rotating refresh sessions, HttpOnly/SameSite cookies, and per-resource ownership checks.
- Central Origin and request-marker validation on API writes, with CORS restricted to the configured frontend origin.
- Parameterized database queries, input validation, receipt type/size validation, and no permanent receipt-file retention.
- SMTP STARTTLS is required when email delivery is configured.
- The development launcher binds the backend and database to localhost and stores generated credentials in owner-only local files. Persistent development PostgreSQL connections require a password. Keep `.local/` intact to retain data and credentials.
- The nginx configuration denies dotfiles, disables framing, limits upload size, and sets a content security policy. Swagger documentation can be disabled with `API_DOCS_ENABLED=false`.

## Production configuration

Use HTTPS with `SECURE_COOKIE=true`, `DEMO_ENABLED=false`, `API_DOCS_ENABLED=false`, and `SPRING_PROFILES_ACTIVE=production`. Configure the exact `FRONTEND_ORIGIN`, a dedicated database role, private database networking, backups, and secrets outside source control. The local launcher is for development and uses a PostgreSQL administrative role; production must use the standard backend/container setup and its dedicated role.

Authentication throttling currently lives in memory for one backend instance. Use shared throttling and monitoring before deploying multiple instances. Email verification is implemented but is not yet mandatory for account access. The application has not received an independent security audit.

## GitHub settings

After creating the remote repository, enable GitHub secret scanning and push protection where available. Protect `main` with required pull-request review and passing `Project checks` CI. Dependabot configuration is included for npm, Maven, and GitHub Actions. These are remote repository settings and cannot be enabled in a local repository without a remote and appropriate GitHub access.

If a real credential is ever committed, rotate/revoke it first; deleting it in a later commit does not remove it from Git history. Remove it from history before uploading. If it was already uploaded, treat it as exposed even if the repository is private.

## Reporting a vulnerability

Use the repository's private GitHub security advisory reporting once a remote has been created and private reporting enabled. Do not put credentials, user exports, or sensitive receipts in public issues or pull requests.
