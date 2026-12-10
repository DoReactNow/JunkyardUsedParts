# Deploying junkyardusedparts.com (Hostinger VPS)

Same shape as Junkyard Gold: everything heavy runs on GitHub's servers, the VPS only runs the finished image.
Push to `main` → GitHub Actions (`.github/workflows/deploy.yml`):

1. **Quality check** (GitHub): lint, typecheck, tests and a full build against a throwaway Postgres.
2. **Build** (GitHub): Docker image → `ghcr.io/doreactnow/junkyardusedparts:latest` and `:<commit sha>`.
3. **Deploy** (only when the repository variable `DEPLOY_ENABLED` is `true`): decrypt the catalog, copy it and
   `docker-compose.prod.yml` to `/opt/junkyard_used_parts`, then over SSH: memory check (refuses to start JUP if the
   VPS has under 700 MB free) → database backup → write `.env` from GitHub secrets → pull the image → `docker compose up -d`
   → wait for `/api/health` → import the catalog if it changed.

**Memory caps** (docker-compose.prod.yml): app 900 MB / 1.5 CPU, database 384 MB. The catalog import runs inside the
app container with a 384 MB heap and low priority, so JUP can never push the other apps on the VPS out of memory.
(A first attempt built the image on the VPS itself; that needed ~2 GB and pushed the server out of memory on
2026-12-10. Never build on the VPS.)

**Catalog**: the plain files (`data/catalog/*.gz`) contain supplier SKUs and are never committed. `scripts/pack-catalog.sh`
encrypts them into `data/catalog.tar.gz.enc` (committed) with the passphrase in `.catalog-key` (git-ignored, keep a copy in
your password manager) = GitHub secret `CATALOG_KEY`.

## One-time setup

### 1. DNS
A records for `junkyardusedparts.com` and `www` → `82.29.165.21`. Traefik gets the Let's Encrypt certificate on the first visit.

### 2. Deploy key
The private key whose public half is in root's `~/.ssh/authorized_keys` on the VPS goes in `VPS_SSH_KEY`.

### 3. GitHub secrets (Settings → Secrets and variables → Actions → Secrets)
| Secret | Required | Value |
|---|---|---|
| `VPS_HOST` | yes | `82.29.165.21` |
| `VPS_USER` | yes | `root` |
| `VPS_SSH_KEY` | yes | private deploy key |
| `CATALOG_KEY` | yes | contents of `.catalog-key` (decrypts the catalog) |
| `DB_PASSWORD` | yes | new random password for JUP's own database: `openssl rand -hex 24` |
| `ADMIN_PASSWORD` | yes | staff inbox login at `/admin` |
| `SESSION_SECRET` | yes | `openssl rand -hex 32` |
| `RINGCENTRAL_CLIENT_ID` / `_CLIENT_SECRET` / `_JWT` | for texting | RingCentral app with JWT auth for the user that owns (847) 929-8958 |
| `RINGCENTRAL_WEBHOOK_TOKEN` | for texting | `openssl rand -hex 24` |
| `SMTP_PASS` | for email alerts | app password of the mailbox in `SMTP_USER` |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | for online payments | Stripe dashboard |
| `ANTHROPIC_API_KEY` | optional | AI-drafted replies in the inbox |
| `STAFF_ALERT_PHONE` | optional | staff cell texted on every new lead, e.g. `+19045550100` |
| `CONNECT_LEAD_WEBHOOK_URL` / `CONNECT_LEAD_SECRET` | optional | Connect lead sync (see CONNECT_INTEGRATION.md) |

Anything optional left empty runs in demo mode (texts simulated in the inbox, no emails, "Buy" asks the
customer to call or text). Use secrets made of letters, numbers, `-` and `_` (avoid `$`, quotes, backticks).

### 4. GitHub variables (same page → Variables)
| Variable | Value |
|---|---|
| `DEPLOY_ENABLED` | `true` (add last, when you're ready to go live) |
| `SMTP_USER` | mailbox that sends lead alerts, e.g. `support@junkyardusedparts.com` |
| `SMTP_HOST` / `SMTP_PORT` | only if not Gmail (`smtp.gmail.com` / `587`); Hostinger email: `smtp.hostinger.com` / `465` |
| `NOTIFY_TO` | who receives lead alerts (default `support@junkyardusedparts.com`) |
| `STAFF_NAMES` | optional, comma-separated staff names for lead assignment |
| `GTM_ID` | optional Google Tag Manager container for this site (`GTM-XXXXXXX`) |
| `REVIEW_URL` | optional Google review link for post-sale review texts |
| `TRAEFIK_NETWORK` / `TRAEFIK_ENTRYPOINT` / `TRAEFIK_CERTRESOLVER` | only if your Traefik setup differs from the defaults above |

### 5. Go live
Actions → "Build & Deploy Junkyard Used Parts" → **Run workflow** (or push to `main`). When it's green, open
https://junkyardusedparts.com and https://junkyardusedparts.com/admin. The first deploy also loads the full catalog.

## Everyday updates
Every push to `main` deploys automatically. To refresh the catalog: re-run the scrape + normalize scripts locally
(README), run `scripts/pack-catalog.sh`, commit the new `data/catalog.tar.gz.enc`, push. The deploy notices the change and re-imports (about a minute;
product URLs stay the same, removed units are marked sold). To force a re-import: **Run workflow** with
"Re-import the catalog" ticked.

## Rollback and backups
On the VPS: set `IMAGE_TAG=<older commit sha>` in `/opt/junkyard_used_parts/.env`, then
`docker compose -f docker-compose.prod.yml up -d app`. Database backups (last 14 deploys) are in
`/opt/junkyard_used_parts/backups/`. Logs: `docker logs -f jup_app`.

## RingCentral setup (once)
1. developers.ringcentral.com → Console → Create App → REST API App, server-side, **JWT auth flow**,
   permissions **SMS**, **Read Messages**, **Webhook Subscriptions**.
2. Create a JWT credential for the RingCentral user that owns (847) 929-8958, and check the number is SMS-enabled.
3. Register the number for business texting (10DLC) using the site's `/terms` and `/privacy` pages; the consent
   wording is in `src/lib/consent.ts`.
4. Add the secrets and deploy. The app creates and renews the incoming-text webhook itself.
