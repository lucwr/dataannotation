# DA Team

Private web app for running the team: member pipeline, assessments, rented laptops, income/expense tracking (USD), a shared resource library, and an activity log.

## Features

| Area | What it does | Who |
|---|---|---|
| **Dashboard** | This month's income/expenses/net with change vs last month, 12-month chart (with table view), team pipeline, members' month totals, upcoming rent, "Needs attention" alerts | Everyone (members see their own numbers) |
| **Members** | Add members, pipeline status (Candidate → Preparing → Assessment taken → Passed / Not passed → Active → Inactive) with history, reset passwords, disable sign-in, CSV export | Admins |
| **Assessments** | Each attempt: type, date, result, result date, private notes. Pass-rate stats and filters | Members record their own; admins see all |
| **Laptops** | Rented laptops, monthly cost, billing day. **Rent reminders**: overdue / due within 5 days / paid this month, with a badge in the menu | Members manage their own; admins see all |
| **Transactions** | DA payouts (income) and costs (expenses) with **receipt uploads** (JPG/PNG/WebP/PDF, 5 MB), filters, **CSV export** | Members record their own; admins see all |
| **Resources** | Guides, checklists, prompt templates (with copy button) and links, written in Markdown. One-click starter set | Everyone reads; admins edit |
| **Activity** | Who changed what and when, filterable by area and person | Admins |
| **Account** | Change password; admins can download a database backup and CSV exports | Everyone / admins |

**Not stored, by design:** DA account logins/passwords, and no shared library of assessment answers. Assessment notes are private to the member and admins.

## Run it locally

Requires Node.js 22+.

```bash
npm install            # also generates the Prisma client
npx prisma migrate dev # creates/updates prisma/dev.db (SQLite)
npm run dev            # then open http://localhost:3000
```

Always open **http://localhost:3000**. The server only listens on this computer (`127.0.0.1`), so it isn't reachable through a VPN adapter or the local network. If you ever need that, remove `-H 127.0.0.1` from the `dev`/`start` scripts; in dev mode you'd also have to add that address to `allowedDevOrigins` in `next.config.ts`, because Next.js blocks its page scripts on other addresses and buttons stop working.

On first visit you'll be sent to **/setup** to create the admin account. After that, add members from **Members → Add member** and give each person their email and initial password privately. They can change it under **Account**.

For day-to-day use, a production build is faster:

```bash
npm run build && npm start
```

After pulling changes that touch `prisma/schema.prisma`, run `npx prisma migrate dev` (or `npm run db:deploy`) and restart the app.

## Where your data lives

| What | Where |
|---|---|
| Database | `prisma/dev.db` |
| Receipt files | `data/uploads/` (override with `UPLOAD_DIR` in `.env`) |
| Backups from `npm run backup` | `backups/<timestamp>/` |

All three are git-ignored. They contain personal and financial records — keep copies somewhere safe and private.

## Backups

- **Full backup (database + receipts):** `npm run backup`. Safe while the app is running. Keeps the newest 30 in `backups/`.
- **Database only, from the browser:** Account → *Download database backup* (admins).
- **Restore:** stop the app, copy `backups/<timestamp>/da.db` over `prisma/dev.db` and `backups/<timestamp>/uploads` over `data/uploads`, start the app.

Tip: schedule `npm run backup` daily with Windows Task Scheduler, and copy the `backups` folder to another drive or cloud storage you trust.

### Try it with demo data

Keep demo data in a separate database so it never mixes with real records (PowerShell):

```powershell
$env:DATABASE_URL="file:./prisma/demo.db"
npx prisma migrate deploy
npm run db:seed-demo
npm run dev   # sign in as admin@demo.local / demo-password
```

Close that terminal (or `Remove-Item Env:DATABASE_URL`) to go back to `prisma/dev.db`. Only one `npm run dev` can run in this folder at a time.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Create/apply a migration after editing `prisma/schema.prisma` |
| `npm run db:deploy` | Apply existing migrations (e.g. on another machine) |
| `npm run db:studio` | Browse the database in Prisma Studio |
| `npm run db:seed-demo` | Fill an empty database with demo data |
| `npm run backup` | Back up database + receipts |

## Project layout

```
prisma/schema.prisma          data model
src/proxy.ts                  redirects signed-out visitors to /login
src/lib/auth.ts               sessions (DB-backed, httpOnly cookie) + role checks
src/lib/validation.ts         zod schemas for every form
src/lib/audit.ts              activity log writer
src/lib/storage.ts            receipt files (type-checked by content, served only via /api/receipts)
src/lib/rent.ts               rent status (paid / due soon / overdue)
src/actions/*.ts              Server Actions — every one re-checks the signed-in user and logs to Activity
src/app/api/                  receipts, CSV exports, backup download
src/app/(auth)/               /login, /setup
src/app/(app)/                dashboard, members, assessments, laptops, transactions, resources, activity, account
```

Built with Next.js 16 (App Router, Cache Components), Prisma 7 + SQLite, Tailwind CSS 4 and shadcn/ui. Money is stored as integer cents; calendar dates as UTC midnight.

## Going online (Windows VPS)

The app runs on Windows Server as it is. Two pieces run as Windows services:

- the app, listening only on `127.0.0.1:3000`
- **Caddy** in front of it, which serves HTTPS and gets and renews a free Let's Encrypt certificate by itself

Visitors only ever reach Caddy. Port 3000 is never opened to the internet.

**You need:**
- RDP access to the VPS.
- A domain or subdomain (for example `team.example.com`) with a DNS `A` record pointing to the VPS's public IP.
- About 4 GB of RAM. `npm run build` can run out of memory on 2 GB.

### 1. Install the tools (once)

| Tool | Where | Notes |
|---|---|---|
| Node.js **22 LTS** | nodejs.org → Windows Installer (.msi) | The same major version you use locally |
| Git for Windows | git-scm.com | Its sign-in window handles private GitHub repos |
| Caddy | caddyserver.com/download → Windows amd64 | Save as `C:\caddy\caddy.exe` |
| NSSM | nssm.cc/download | Copy `win64\nssm.exe` to `C:\Windows\System32`. It runs programs as services |

Run everything below in **PowerShell as Administrator**, opened after the installs so `node` and `git` are on the PATH.

### 2. Get the app and your data

```powershell
mkdir C:\apps; cd C:\apps
git clone https://github.com/<you>/<repo>.git DA_management
cd C:\apps\DA_management
copy .env.example .env
```

To keep your existing data, first stop the app on your PC. Then copy `prisma\dev.db` and the `data\uploads` folder into the same places on the VPS. RDP copy-paste works for this. Skip this step to start with an empty database.

```powershell
npm ci
npx prisma migrate deploy
npm run build
```

### 3. Run the app as a service

```powershell
mkdir C:\apps\DA_management\logs
nssm install DATeam "C:\Program Files\nodejs\node.exe"
nssm set DATeam AppParameters "node_modules\next\dist\bin\next start -H 127.0.0.1 -p 3000"
nssm set DATeam AppDirectory C:\apps\DA_management
nssm set DATeam AppStdout C:\apps\DA_management\logs\app.log
nssm set DATeam AppStderr C:\apps\DA_management\logs\app.log
nssm set DATeam AppRotateFiles 1
nssm set DATeam AppRotateBytes 10485760
nssm start DATeam
```

Open http://localhost:3000 in a browser **on the VPS**.

- **If you copied your database,** sign in as usual.
- **If you started empty,** create the admin account now, before step 4. Until an admin exists, anyone who reaches `/setup` can become admin.

### 4. Turn on HTTPS with Caddy

Create `C:\caddy\Caddyfile`, replacing the domain with yours:

```
team.example.com {
	reverse_proxy 127.0.0.1:3000
}
```

```powershell
nssm install Caddy C:\caddy\caddy.exe
nssm set Caddy AppParameters "run --config C:\caddy\Caddyfile"
nssm set Caddy AppDirectory C:\caddy
nssm set Caddy AppStdout C:\caddy\caddy.log
nssm set Caddy AppStderr C:\caddy\caddy.log
New-NetFirewallRule -DisplayName "Web (HTTP/HTTPS)" -Direction Inbound -Protocol TCP -LocalPort 80,443 -Action Allow
nssm start Caddy
```

- If your VPS provider has its own firewall panel, also allow ports 80 and 443 there.
- If Caddy won't start, check whether something else (often IIS) already uses port 80 or 443: `Get-NetTCPConnection -LocalPort 80,443 -State Listen`.
- When it works, open `https://team.example.com` from your own PC. Then add members and send them that address.

### 5. Daily backups

```powershell
schtasks /Create /TN "DA Team backup" /SC DAILY /ST 03:00 /RU SYSTEM /TR "cmd /c cd /d C:\apps\DA_management && npm run backup"
```

These backups are stored on the same VPS, so they won't survive losing the server. Copy `C:\apps\DA_management\backups` somewhere else regularly. Turn on your provider's snapshots too if they offer them.

### Updating to a new version

```powershell
cd C:\apps\DA_management
npm run backup
nssm stop DATeam
git pull
npm ci
npx prisma migrate deploy
npm run build
nssm start DATeam
```

Stop the service first. Windows locks the files a running app uses, so `npm ci` and `npm run build` fail while it runs.

### Other hosts

- **Linux VPS:** the same steps, using systemd instead of NSSM.
- **Vercel (serverless):** needs code changes, because local files don't persist there.
  - Switch `provider` to `postgresql` and the adapter in `src/lib/db.ts` to `@prisma/adapter-pg`.
  - Move receipts to blob storage.
