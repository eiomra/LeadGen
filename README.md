# LeadGen System

LeadGen is a full-stack lead management app for importing leads, scraping websites, verifying emails, building outreach campaigns, tracking outbox/inbox activity, and viewing reports.

## Tech Stack

- React 18, TypeScript, Vite
- Node.js, Express, TypeScript
- PostgreSQL
- Prisma schema/config plus project migration scripts
- Playwright for website scraping
- Nodemailer SMTP and IMAP inbox sync
- Recharts
- Optional Redis/BullMQ background workers

## Requirements

Install these before starting:

- Node.js 20 or newer
- npm
- PostgreSQL 16 or newer, or Docker Desktop / Docker Engine
- Git
- Chrome or Chromium, or Playwright's bundled Chromium

For Linux servers, Playwright may also need browser system packages. The install steps below include the recommended Linux command.

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Create your environment file:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

3. Start PostgreSQL with Docker:

```bash
npm run db:up
```

This starts PostgreSQL and Redis containers. Redis is optional, but it is included in Docker Compose for future background workers.

4. Install the Playwright browser:

```bash
npx playwright install chromium
```

On Linux, especially fresh servers, use:

```bash
npx playwright install --with-deps chromium
```

5. Create the database tables and demo data:

```bash
npm run db:migrate
npm run db:seed
```

6. Run the app:

```bash
npm run dev:all
```

Open the frontend:

```text
http://localhost:5173
```

Check the API:

```text
http://127.0.0.1:8765/api/health
```

## Demo Login

```text
Email: admin@leadgen.test
Password: password123
```

## Environment Setup

The default `.env.example` works with the Docker database:

```env
PORT=8765
DATABASE_URL=postgres://postgres:postgres@localhost:5432/leadgen
REDIS_URL=redis://localhost:6379
AUTH_SECRET=change-this-to-a-long-random-secret
CHROME_EXECUTABLE_PATH=
```

Change `AUTH_SECRET` before using the app outside local development.

## Using Local PostgreSQL Instead Of Docker

If you already have PostgreSQL installed, create the database manually:

```bash
psql "postgres://postgres:postgres@localhost:5432/postgres" -c "CREATE DATABASE leadgen;"
```

Then confirm that `.env` points to the same database:

```env
DATABASE_URL=postgres://postgres:postgres@localhost:5432/leadgen
```

If your PostgreSQL username, password, host, port, or database name is different, update `DATABASE_URL` before running migrations.

## Playwright And Website Scraping

The scraper uses Playwright Chromium. The easiest setup is:

```bash
npx playwright install chromium
```

If `CHROME_EXECUTABLE_PATH` is empty, the app tries to find a usable browser automatically.

Optional browser path examples:

```env
# Windows
CHROME_EXECUTABLE_PATH=C:\Users\you\AppData\Local\ms-playwright\chromium-1208\chrome-win64\chrome.exe

# macOS
CHROME_EXECUTABLE_PATH=/Applications/Google Chrome.app/Contents/MacOS/Google Chrome

# Linux
CHROME_EXECUTABLE_PATH=/usr/bin/google-chrome
```

If scraping fails on Linux, run:

```bash
npx playwright install --with-deps chromium
```

## Email Sending And Inbox Sync

To send email through your domain mailbox, update these values in `.env`:

```env
SMTP_HOST=mail.yourdomain.com
SMTP_PORT=587
SMTP_USER=you@yourdomain.com
SMTP_PASS=your-mailbox-password
SMTP_FROM=you@yourdomain.com
```

To sync inbox replies, also configure IMAP:

```env
IMAP_HOST=mail.yourdomain.com
IMAP_PORT=993
IMAP_USER=you@yourdomain.com
IMAP_PASS=your-mailbox-password
```

## Redis And Background Workers

Redis is optional for normal local development. The app runs without workers by default.

To run the API with workers enabled:

```bash
START_WORKERS=true npm run dev:api
```

On Windows PowerShell:

```powershell
$env:START_WORKERS="true"; npm run dev:api
```

## Useful Commands

```bash
npm install
npx playwright install chromium
npm run db:up
npm run db:down
npm run db:migrate
npm run db:seed
npm run dev
npm run dev:api
npm run dev:all
npm run build
npm run build:api
npm run build:all
npm run preview
```

## Project Folders

```text
src/                         React frontend
server/src/                  TypeScript Express backend
server/src/routes/           API routes
server/src/services/         Scraper, email, import, verification logic
server/src/queues/           Optional BullMQ workers
prisma/                      Prisma schema, config, and migrations
docs/images/screenshots/     UI screenshots
docs/images/analytics/       Analytics design images
```

## Design Images

Design and UI reference images live in:

```text
docs/images/screenshots/
docs/images/analytics/
```

## Production Build

Build the frontend and backend:

```bash
npm run build:all
```

Run the built API:

```bash
node dist-server/index.js
```

Preview the built frontend:

```bash
npm run preview
```

For a real deployment, run the API and frontend behind your hosting platform or reverse proxy, then set production values for `DATABASE_URL`, `AUTH_SECRET`, SMTP, IMAP, and any worker settings.

## Troubleshooting

If `npm run db:migrate` cannot connect, confirm PostgreSQL is running and that `DATABASE_URL` in `.env` is correct.

If the scraper cannot launch a browser, run `npx playwright install chromium`, or set `CHROME_EXECUTABLE_PATH` to an installed Chrome/Chromium executable.

If port `5173` is busy, Vite prints another local URL such as `http://localhost:5174`.

If port `8765` is busy, change `PORT` in `.env`.
