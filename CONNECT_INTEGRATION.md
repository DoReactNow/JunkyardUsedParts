# Connect lead sync (jdconnect.in)

Sends every Junkyard Gold lead to **Connect** (JD Fusion's team app) and keeps the two in step, following
the Connect contract "Lead sync v1" (websites ⇄ Connect). **Connect wins on conflict.**

- **Site → Connect:** new leads, status / assignee / follow-up changes, and staff replies are posted to
  Connect, signed with a shared secret.
- **Connect → site:** Connect posts status, assignee, follow-up date and notes to
  `https://junkyardgold.com/api/connect/sync`; the site applies them to that one lead.

## Settings

| Variable | What it is |
|---|---|
| `CONNECT_LEAD_WEBHOOK_URL` | Connect's URL for this site, e.g. `https://app.jdconnect.in/api/hooks/leads/src_junkyardgold` |
| `CONNECT_LEAD_SECRET` | Shared secret for this site only (64 hex characters). The same value is saved in Connect. |

On the live server both come from GitHub secrets of the same names (Settings → Secrets and variables →
Actions); the deploy writes them into the server's `.env`. Locally, put them in `.env` (see `.env.example`).

## Turning it on and off

- **On:** add both GitHub secrets, then deploy (push to `main` or run the workflow).
- **Off:** delete either secret (or leave it empty) and deploy again.

While either value is empty the integration is completely inert: nothing is written to the outbox table,
nothing is sent, and `/api/connect/sync` answers `404`. Customers and staff see no difference either way.

## How it works

1. When something happens to a lead, the site saves an event row in the `ConnectOutbox` table (one quick
   database insert; errors are logged, never shown to the customer or staff).
2. The event is sent **after** the response has gone back to the customer / staff member, and the
   every-minute background worker (`src/instrumentation.ts`) sends anything still waiting.
3. The `lead` object is built from the lead's current row at send time. `message` is only the customer's
   own note from the form; the lead's "Internal notes" are never sent. **Card data is never sent**: checkout
   keeps card details out of the event entirely, and anything that looks like a card number, CVV or expiry
   is removed from `message` too.
4. Events for the same lead go in order. If Connect is down (network error, `5xx`, `429`, and also
   `401`/`404`, which usually mean a wrong secret or URL that can be fixed), the event is retried after
   1, 2, 5, 10 and 30 minutes, then hourly, for 24 hours, and then marked failed with an error log.
   A `422` (Connect rejected the body) is marked failed straight away.
5. Changes that arrive from Connect are **not** sent back (no loops).

### What `/api/connect/sync` does

Checks the signature and the timestamp (within 5 minutes, constant-time compare) → `401` if wrong. Finds the
lead → `404` if unknown. Sets status, assignee and follow-up date on **that lead only**; a status change runs
the same side effects as a staff change (won/lost stops the automatic follow-up texts, won queues the review
text). Each note is added once to the lead's text conversation as a staff note ending in `[connect:<note id>]`
(for checkout leads, which have no text conversation, it is added to the lead's Internal notes). Replies
`200 {"ok":true}`.

## Checking it works

Watch the app logs on the server: `docker logs -f junkyard_gold_app 2>&1 | grep '\[connect\]'`

| Log line | Meaning |
|---|---|
| `[connect] queued lead.created for lead <id>` | event saved |
| `[connect] sent lead.created for lead <id> (HTTP 200)` | Connect accepted it |
| `[connect] lead.updated for lead <id> failed (HTTP 503 …); retry in 5 min` | will retry |
| `[connect] gave up on … after N attempt(s): …` | failed for good (24 h, or a `422`) |
| `[connect] sync applied to lead <id>: status, assignedTo, 1 note(s) added` | Connect → site sync worked |

Quick test: submit the quote form on the site → a `queued` and a `sent` line appear, and the lead shows up in
Connect. Change its status in Connect → a `sync applied` line appears and `/admin/leads/<id>` shows the change.

To see the queue directly (on the server):
`docker exec -it $(docker ps -qf label=com.docker.compose.service=db) psql -U junkyard junkyard -c 'SELECT id, event, "leadId", attempts, "sentAt", "failedAt", "lastError" FROM app."ConnectOutbox" ORDER BY id DESC LIMIT 20;'`

Automated tests (no database needed): `npm test`.

## Which texts are leads (owner's rule, 2026-11-24 — same method as Tagore Fusion)

The text number 847-874-5972 gets lots of direct texts that are not leads. **Only texts sent from the website
count.** Every "Text us" link on the site pre-fills **"Hi Junkyard Gold, …"** (`withGreeting` / `smsWithBody` in
`src/lib/business.ts`), and part/unit texts carry a `JG-` reference (`mentionsWebsite` in `src/lib/inbound-rules.ts`).

| Way in | Lead? | Sent to Connect |
|---|---|---|
| Quote / "text me my options" form | yes | `lead.created` kind `quote` |
| Checkout order form | yes | `lead.created` kind `checkout` |
| Website text (greeting "Hi Junkyard Gold" or a JG- ref), no open lead | yes | `lead.created` kind `inbound_text` |
| Website text from a customer with an open lead | no, added to that lead | — |
| Website text after a lead won in the last 7 days | no (post-sale chat) | — |
| **Direct text from an unknown number** (no greeting, no JG- ref) | **no — ignored: not stored, no alert, no AI draft** | — |
| Direct text from a known customer (has a lead, or staff texted them) | no new lead; stored in their conversation as before | — |
| STOP / START / HELP | no | — |
| Phone calls / voicemail, emails to the business inbox | not seen by the site | — |

Safety net: every minute (7-day look-back at start-up) a website text that somehow has no lead gets one.
One-time clean-up at start-up: leads wrongly created from direct texts on 2026-11-24 (still new, no staff text,
no Connect note, no follow-up — an assignee alone doesn't count, Connect assigns every lead) are removed and Connect gets `lead.deleted`; their messages stay.

## Where events are sent from

| Event | Code | When |
|---|---|---|
| `lead.created` (kind `quote`) | `src/app/api/leads/route.ts` | website "text me my options" / quote form creates a lead |
| `lead.created` (kind `checkout`) | `src/app/api/checkout/submit/route.ts` | checkout order form creates a lead |
| `lead.created` (kind `inbound_text`) | `src/lib/inbound.ts` → `ensureInboundLead` | a website text (greeting / JG- ref) from a customer with no open lead (webhook and the every-minute RingCentral check) |
| `lead.deleted` | `src/lib/inbound.ts` → `removeDirectTextLeads` | one-time clean-up of 2026-11-24's direct-text leads |
| `lead.created` (kind `inbound_text`) | `src/lib/inbound.ts` → `sweepTextsWithoutLead` | safety net, every minute (and a 7-day look-back at start-up): any website text with no lead at all |
| `lead.updated` | `src/app/admin/actions.ts` → `sendReply` | a staff text moves open leads to "quoted" / assigns them to the sender |
| `lead.updated` | `src/app/admin/actions.ts` → `setLeadStatus` | Inbox status buttons (one event per lead of that conversation that changed) |
| `lead.updated` | `src/app/admin/actions.ts` → `updateLead` | lead page form: status, assigned to, follow-up date |
| `lead.updated` | `src/app/admin/actions.ts` → `quickAction` | Assign to me, I called them, follow-up tomorrow / 3 days / a week / clear |
| `lead.updated` | `src/app/api/stripe/webhook/route.ts` | Stripe payment marks the customer's leads "won" |
| `lead.replied` (channel `sms`) | `src/app/admin/actions.ts` → `sendReply` | staff text sent from the Inbox or a lead page (open leads of that conversation) |
| `lead.replied` (channel `call`) | `src/app/admin/actions.ts` → `quickAction` "logged-call" | staff pressed "I called them" |

Not sent: automatic texts (the instant confirmation, follow-ups, review request, STOP/HELP replies) and AI
drafts. `lead.deleted` is supported by the sender but this site never deletes lead rows today. Saving only
the sale amount or internal notes doesn't send `lead.updated` (the contract covers status, assignee and
follow-up only).

The code: `src/lib/connect.ts` (settings, signing, payload, outbox), `src/lib/lead-status.ts` (status side
effects shared by staff actions and the sync), `src/app/api/connect/sync/route.ts`, `prisma/schema.prisma`
(`ConnectOutbox`), migration `prisma/migrations/20261124120000_connect_outbox`, tests in `tests/connect.test.ts`.
