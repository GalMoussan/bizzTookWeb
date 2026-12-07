# Bizz AI Pipeline — Web

Hosted version of the **Bizz AI Pipeline** desktop app: a Hebrew (RTL) consulting workflow in five stages — discovery (היכרות), solution selection (פתרון), business-process BPMN (תהליך עסקי), detailed spec (אפיון) and delivery (מסירה) — with AI-generated documents per stage.

- **Frontend:** React 18 + JavaScript (JSX), Vite, Tailwind CSS 3 (`tailwindcss-rtl`), `lucide-react`, `bpmn-js`.
- **Data:** Supabase Postgres with Row-Level Security; each consultant sees only their own clients.
- **Auth:** Supabase email magic link. Public sign-up is disabled; users are invited from the Supabase dashboard.
- **AI:** each user enters **their own Anthropic API key** in Settings. It is stored only in that browser's `localStorage` and sent per request to the same-origin function `/api/generate`, which calls Anthropic. The key is never stored server-side and never logged.
- **Hosting:** Vercel (static SPA + one Node serverless function).

## Privacy

Client data (business details of consulting clients) is stored in your Supabase project. Create it in an EU region (Frankfurt, `eu-central-1`) and review Supabase's DPA against your obligations under the Israeli Privacy Protection Law (Amendment 13). Never commit `.env*` files, exports or `.db` files — `.gitignore` blocks them.

## Local development

Requirements: Node ≥ 20, Docker, [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started).

```bash
npm install
supabase start                 # applies supabase/migrations, runs on ports 573xx
supabase status -o env         # shows API_URL / ANON_KEY / SERVICE_ROLE_KEY
cp .env.example .env.local     # fill VITE_SUPABASE_* and SUPABASE_* from the status output
npm run dev                    # http://localhost:5173 (also serves /api/generate locally)
```

Create a local user in Studio (http://127.0.0.1:57323 → Authentication → Add user), then log in with that email; the magic link appears in the local mail viewer (http://127.0.0.1:57324).

`npm run dev` mounts `api/generate.js` through a dev-only Vite middleware (`tools/vite-dev-api.js`), so generation works locally with a real Anthropic key entered in Settings. `vercel dev` also works.

### Tests

| Command | What |
|---|---|
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Vitest + Testing Library, in-memory API fake) |
| `npm run test:coverage` | Unit tests with ≥ 80% coverage gate on `src/lib`, `src/hooks`, `api/_lib` |
| `npm run test:integration` | RLS tests against local Supabase (needs `.env.test.local`) |
| `npm run test:e2e` | Playwright against Vite + local Supabase (needs `.env.test.local`) |

`.env.test.local` (git-ignored) holds `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` of the **local** Supabase. CI (`.github/workflows/ci.yml`) creates it from `supabase status`.

## Deployment

### 1. Supabase (production)

1. Create a project in **Frankfurt (`eu-central-1`)**. Pro plan recommended: Free projects pause after ~7 days without activity.
2. Apply the schema:
   ```bash
   supabase login
   supabase link --project-ref <project-ref>
   supabase db push
   ```
3. **Authentication → Sign In / Providers**
   - **Allow new users to sign up: OFF.**
   - Email provider: **enabled** (magic links need it). "Confirm email" may stay on.
4. **Authentication → URL Configuration**
   - Site URL: your production URL, e.g. `https://bizz.example.com`.
   - Redirect URLs: `http://localhost:5173/**`, `https://<prod-domain>/**`, `https://*-<vercel-team-slug>.vercel.app/**`.
5. **Authentication → Users → Invite user** for each consultant.
6. Recommended: configure custom SMTP (Authentication → Emails) — the built-in sender is rate-limited to a few emails per hour.

### 2. Vercel

Import the GitHub repo (framework preset **Vite**, build `npm run build`, output `dist` — also set in `vercel.json`). Environment variables for **Production** and **Preview**:

| Variable | Used by | Value |
|---|---|---|
| `VITE_SUPABASE_URL` | browser | `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | browser | project anon / publishable key (public by design; RLS protects data) |
| `SUPABASE_URL` | `api/generate.js` (JWT check) | same URL |
| `SUPABASE_ANON_KEY` | `api/generate.js` (JWT check) | same anon key |
| `ANTHROPIC_MODEL` | `api/generate.js` | optional; default `claude-sonnet-4-5-20250929` |

There is **no Anthropic key** and **no service-role key** in Vercel. `vercel.json` sets the function's `maxDuration` to 300 s (long generations) and the security headers (CSP, `Referrer-Policy`, `X-Content-Type-Options`, `Permissions-Policy`). Vercel Hobby is for non-commercial use; a business tool needs Pro.

### 3. GitHub

Enable **secret scanning** and **Dependabot alerts** (Settings → Code security). Dependabot version updates are configured in `.github/dependabot.yml`.

## Importing the desktop data (one time, local only)

`scripts/import-desktop-db.mjs` copies clients, stage fields, ratings, generated documents and stage completions from the desktop SQLite DB into Supabase under one owner. It uses the **service-role key**, so it runs only on your machine.

1. **Quit the desktop app** (the DB uses WAL mode).
2. The owner must already be invited/logged in once in production.
3. Create `.env.import` (git-ignored):
   ```
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<service-role key>
   ```
4. Dry run (no writes, no env needed):
   ```bash
   npm run import:desktop -- --dry-run
   ```
5. Import:
   ```bash
   npm run import:desktop -- --owner-email you@example.com
   ```

Options: `--db <path>` (default `~/Library/Application Support/Bizz AI Pipeline/bizz-ai-pipeline.db`), `--env <file>` (default `.env.import`; not `--env-file`, which Node itself intercepts). Re-running is safe: clients with the same name + creation time are skipped. Old note keys `gws_automations_notes` / `agent_/_app_notes` are remapped to `gws_notes` / `agent_notes`.

## Project layout

```
api/generate.js          Vercel function: JWT check → prompt → Anthropic
api/_lib/                prompts (ported verbatim from the desktop app) + request validation
src/lib/api.js           data + generation facade (same methods as the desktop window.electronAPI)
src/lib/saveQueue.js     debounced per-field auto-save, flush on unmount / client switch / pagehide
src/hooks/               useStageData, useGeneration, useGeneratedDoc, useSaveStatus
src/stages/              Stage1Discovery … Stage5Delivery
supabase/migrations/     schema + RLS + triggers
scripts/                 desktop DB import (local only)
tests/                   unit, integration (RLS), e2e (Playwright), fakes
```
