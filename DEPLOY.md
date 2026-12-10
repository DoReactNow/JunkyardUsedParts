# Deploying junkyardusedparts.com (Hostinger VPS)

Push to `main` → GitHub Actions (`.github/workflows/deploy.yml`) runs on the **self-hosted runner on the VPS**
(`jup-vps`, labels `self-hosted, jup`, user `ghrunner`, installed as a service in `/home/ghrunner/actions-runner`).
It uses no GitHub Actions minutes, and the repo can stay private.

1. **Quality check**: lint, typecheck and tests in a throwaway `node:22` container.
2. **Build**: `docker build` on the VPS → local image `junkyardusedparts:<commit sha>` (no registry).
3. **Deploy** (only when the repository variable `DEPLOY_ENABLED` is `true`), in `/opt/junkyard_used_parts`:
   database backup → write `.env` from GitHub secrets → `docker compose -f docker-compose.prod.yml up -d`
   → wait for `/api/health` → import the catalog if `data/catalog/*.gz` changed since the last deploy
   → keep the 3 newest images for rollback.

The stack is its own Docker Compose project (`junkyard_used_parts`: containers `jup_app` + `db`, volumes for the
database and uploads), next to Junkyard Gold on the same VPS without touching it. HTTPS comes from the Traefik
proxy already on the VPS (network `root_default`, entrypoint `websecure`, resolver `mytlschallenge`).

## One-time setup

### 1. DNS
A records for `junkyardusedparts.com` and `www` → `82.29.165.21`. Traefik gets the Let's Encrypt certificate on the first visit.

### 2. Runner (done 2026-12-11)
As root: create user `ghrunner` (in the `docker` group), give it `/opt/junkyard_used_parts`, then as `ghrunner`
download and configure the runner from repo Settings → Actions → Runners → New self-hosted runner with
`--labels jup`, and install it as a service with `./svc.sh install ghrunner && ./svc.sh start` (as root).
If it ever shows Offline: `cd /home/ghrunner/actions-runner && ./svc.sh status` / `./svc.sh start`.

### 3. GitHub secrets (Settings → Secrets and variables → Actions → Secrets)
| Secret | Required | Value |
|---|---|---|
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
(README), commit the new `data/catalog/*.gz`, push. The deploy notices the change and re-imports (about a minute;
product URLs stay the same, removed units are marked sold). To force a re-import: **Run workflow** with
"Re-import the catalog" ticked.

## Rollback and backups
On the VPS (`docker images junkyardusedparts` lists the kept versions): set `IMAGE_TAG=<older commit sha>` in `/opt/junkyard_used_parts/.env`, then
`docker compose -f docker-compose.prod.yml up -d app`. Database backups (last 14 deploys) are in
`/opt/junkyard_used_parts/backups/`. Logs: `docker logs -f jup_app`.

## RingCentral setup (once)
1. developers.ringcentral.com → Console → Create App → REST API App, server-side, **JWT auth flow**,
   permissions **SMS**, **Read Messages**, **Webhook Subscriptions**.
2. Create a JWT credential for the RingCentral user that owns (847) 929-8958, and check the number is SMS-enabled.
3. Register the number for business texting (10DLC) using the site's `/terms` and `/privacy` pages; the consent
   wording is in `src/lib/consent.ts`.
4. Add the secrets and deploy. The app creates and renews the incoming-text webhook itself.
