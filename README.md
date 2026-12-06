# Projease

Project and task management for teams: workspaces, projects, tasks, a per-project calendar and analytics, a team page, and email reminders.

**Stack (unchanged):** React 19 + Vite + Tailwind 4 + Redux Toolkit + Clerk (client) · Express 5 + Prisma 7 + Neon Postgres + Inngest + Nodemailer (server).

## Run it

```bash
# 1. server
cd server
cp .env.example .env      # fill in the values (see below)
npm install
npx prisma db push        # REQUIRED after updating: creates the new Activity, Notification, Subscription, Payment and Attachment tables
npx prisma generate       # only if src/generated/prisma is missing or the schema changed (a regenerated client is included)
npm run server            # http://localhost:5000
npm test                  # controller tests (no database needed)

# 2. client
cd ../client
cp .env.example .env      # fill in the values
npm install
npm run dev               # http://localhost:5173
npm run build && npm run lint
```

### Environment variables

| File | Variable | Purpose |
|---|---|---|
| `client/.env` | `VITE_CLERK_PUBLISHABLE_KEY` | Clerk publishable key (the app shows a setup message if it is missing) |
| `client/.env` | `VITE_BASEURL` | URL of the server, e.g. `http://localhost:5000` |
| `server/.env` | `DATABASE_URL` | Neon pooled connection string |
| `server/.env` | `DATABASE_URL_UNPOOLED` | Neon direct connection string, used by `prisma migrate` (`prisma7.config.ts`) |
| `server/.env` | `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk |
| `server/.env` | `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | Inngest |
| `server/.env` | `SMTP_USER`, `SMTP_PASS`, `SENDER_EMAIL` | Brevo SMTP relay for task emails |
| `server/.env` | `CLIENT_URL` *(optional)* | Comma-separated site origins allowed to call the API. Unset = any origin (previous behaviour). |
| `server/.env` | `PORT` *(optional)* | Defaults to 5000 |
| `server/.env` | `BILLING_ENABLED` *(optional)* | `true` enforces plan limits and shows pricing. Default off = every workspace unlimited. |
| `server/.env` | `FLW_SECRET_KEY`, `FLW_SECRET_HASH` | Flutterwave (only needed when billing is on) |
| `server/.env` | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | File attachments |
| `server/.env` | `FREE_MAX_PROJECTS`, `FREE_MAX_MEMBERS_PER_PROJECT` *(optional)* | Override the Free plan's two numeric limits from `config.js` |

Clerk webhooks (`user.*`, `organization.*`, `organizationMembership.*`, `organizationInvitation.accepted`) must still be forwarded to Inngest as before; the Inngest endpoint is `/api/inngest`.

## Routes

| Path | Page |
|---|---|
| `/` | Public landing page |
| `/sign-in`, `/sign-up` | Authentication (Clerk) |
| `/dashboard` | Dashboard (was `/` before the landing page existed) |
| `/projects`, `/projectsDetail?id=…&tab=…`, `/taskDetails?projectId=…&taskId=…`, `/team` | Unchanged |

## API additions in this version
| Method | Path | Who |
|---|---|---|
| `DELETE` | `/api/projects/:projectId` | workspace admin or the project's lead |
| `DELETE` | `/api/projects/:projectId/members/:userId` | project lead (not the lead themself; unfinished tasks must be reassigned first) |
| `GET` | `/api/projects/:projectId/activity` | project members and workspace admins |
| `GET` | `/api/notifications` | the signed-in user's own |
| `GET` | `/api/billing/:workspaceId` | any workspace member (plan, limits, usage) |
| `POST` | `/api/billing/:workspaceId/checkout` | workspace admin (returns 501 until a payment provider is connected) |
| `POST` | `/api/notifications/read` | body `{ ids: [...] }` or `{ all: true }` |

Existing endpoints are unchanged; `PUT /api/tasks/:id` is now also used by the edit-task form and the Kanban board.

## Using the new features
`Ctrl/Cmd + K` opens search. The bell shows in-app notifications (refreshed every 30 s). Each project has Tasks, Board, Calendar, Analytics, Activity and Settings tabs.

## Changing plans, limits and prices
Everything lives in **one file: `server/src/billing/config.js`**: plan limits, prices (₦ and $ set separately, monthly and annual), accepted file types, billing periods. Edit it and restart the server; the Billing page and the landing-page pricing section read it from the API. Current values: Free = 3 projects, 5 members per project, no attachments. Pro = unlimited projects and members, attachments (25 MB per file, 10 GB per workspace), ₦10,000 / $7 per month or ₦100,000 / $70 per year.

## Going live with payments (Flutterwave)
1. Flutterwave dashboard → **Settings → API**: copy the **test** secret key into `FLW_SECRET_KEY`.
2. **Settings → Webhooks**: URL `https://<your-api-host>/api/billing/webhook/flutterwave`, and a *Secret hash* you invent (long and random); put the same value in `FLW_SECRET_HASH`.
3. To charge in USD, enable USD collection on your Flutterwave account (NGN works by default).
4. Set `BILLING_ENABLED=true` and `CLIENT_URL` on the server. Restart.
5. Sign in as a workspace admin → **Billing** → pay with a Flutterwave test card. Pro should switch on when you return to the page (and also via the webhook if you close the tab).
6. Swap in the live secret key when satisfied.
Pro is **prepaid per period** (30 days / 365 days): each payment extends it, and it does not renew by itself. Paying early adds to the time left.

## Going live with attachments (Cloudinary)
Put your cloud name, API key and secret in `server/.env`. Files upload from the browser straight to Cloudinary as **private** assets and are downloaded through 5-minute signed links that only project members can obtain. Attachments are a Pro feature (or available to all while billing is off).
