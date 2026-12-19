# Sarasota Crew

Public website, member portal, and staff admin for Sarasota Crew. One Next.js app replaces the club’s Joomla site. Staff edit pages, the calendar, memberships, documents, the store, and the inbox from `/admin`.

## Project structure

- `src/app/(site)` — public pages, including `/login`
- `src/app/member` — member documents and profile
- `src/app/board` — board financial dashboard and board documents
- `src/app/admin` — staff admin
- `src/app/api/documents` — document download
- `src/app/api/board/filings` — authenticated Form 990 XML download
- `data/board-990s` — verified Form 990 extracts used by `/board`
- `src/server/actions.ts` — forms and admin saves
- `src/lib` — database, access, and the Vercel demo session
- `migrations/` — Postgres schema and seed
- `public/brand` — logo
- `cursor/` — optional Grok Build viewer helper; Vercel does not use it

## Local development

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:3000`.

On your own machine, with neither `VERCEL` nor `CURSOR_APP_ID` set, a request without a session runs as a simulated viewer named Dev Viewer (`dev@example.com`). That identity is only for local development. Log in at `/login` opens the member portal when the directory includes the account. The first real account becomes the club admin.

## Demo login on Vercel

Vercel sets `VERCEL` and does not send Grok Build identity headers, so the local simulated viewer is not used. `/login` offers two demo accounts instead. The password box is not submitted and is not stored.

- **Demo admin** — `/member/documents`, `/member/profile`, `/board`, and `/admin`
- **Demo board member** — `/member/documents`, `/member/profile`, and `/board`
- **Demo member** — `/member/documents` and `/member/profile`

Logout closes that demo session and returns the top nav to Login.

Set `SESSION_SECRET` in Vercel to a long random value before the database holds anything other than demo data. Until then, the demo admin login is public: anyone who can open the site can use `/admin`.

## Deploy on Vercel

Import this repository. Vercel detects Next.js. Leave the build command as `npm run build` and the output as the Next.js default. No other project settings are required.

The production build works with or without a database:

- **No `DATABASE_URL`.** Migrations are skipped. The running server uses an in-memory database, so `/admin` edits last only for that server process.
- **`DATABASE_URL` set.** `npm run build` applies `migrations/`, and the app uses Postgres. `/admin` edits persist.

### `DATABASE_URL` (Supabase Postgres)

In the Vercel project, open **Settings → Environment Variables** and add:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | Supabase connection string (URI). Session pooler or direct both work for the app. |
| `DATABASE_URL_UNPOOLED` | Supabase **direct** connection (port 5432). Set this when `DATABASE_URL` is the transaction pooler (port 6543). Migrations take a session lock, which a transaction pooler will not hold correctly. |
| `SESSION_SECRET` | Long random string. Signs the demo login cookie. |

In Supabase: **Project Settings → Database → Connection string → URI**. Redeploy after saving the variables so the build can run migrations.

Sample people, registrations, orders, and inbox notes use `@example.com` and are labeled Sample in admin. Handbooks and financial pages are starter text for the board to replace. Registrations, store requests, and donations are messages. The app does not collect or charge cards.

Boathouse address in the top bar: 4000 Sarasota Crew Way, Osprey, FL. Mail: 343 Palmetto Ave, Osprey, FL 34229. Racing is at Nathan Benderson Park.
