# AutoReply

AutoReply is a workspace for creating and testing Instagram DM and comment automations. Phase 1 uses a mock Instagram provider. Dashboard counts, contacts, and reply outcomes come from seeded samples or simulator events.

## Supabase database setup

Use Node.js 22.12+ (22.x) or 24.x and run `npm ci` to install Prisma 7 and generate the client. Copy `.env.example` to `.env` for a fresh checkout. If you already have an environment file, edit it in place.

In Supabase, open **Connect** to copy the PostgreSQL URLs and download the server root CA from **Database Settings → SSL Configuration**. Save the CA as `.certs/prod-ca-2021.crt` or provide its location in the connection settings.

| Variable | Supabase connection |
| --- | --- |
| `DATABASE_URL` | Transaction pooler on port `6543`. The server-side Prisma client uses this URL through `@prisma/adapter-pg`. |
| `DIRECT_URL` | Direct connection or session pooler on port `5432`. Prisma 7 reads this URL from `prisma.config.ts` for migration and introspection. |

Percent-encode reserved characters in the database password. Set `schema=autoreply` on both URLs so application tables and migration history live in their own schema. Keep the connection strings in ignored server-side environment files or deployment secrets. Leave `AUTO_REPLY_DEMO=false` for Supabase.

Use these query parameters and URL-encode the CA path if needed.

```text
DATABASE_URL="<transaction-pooler-url>?schema=autoreply&pgbouncer=true&sslmode=verify-full&sslrootcert=/absolute/path/to/prod-ca-2021.crt"
DIRECT_URL="<session-or-direct-url>?schema=autoreply&sslmode=require&sslaccept=strict&sslcert=/absolute/path/to/prod-ca-2021.crt"
```

Review any existing objects in `autoreply` before applying the initial migration. An existing installation requires comparing its tables with the migration and resolving its migration history before deployment. Keep future schema changes additive and generate their SQL in a separate development database.

```sh
npm run db:check
npx prisma migrate status
npm run db:migrate
npx prisma generate
npm run db:check
```

`migrate status` reports pending migrations on a fresh schema. `db:migrate` applies committed migrations and `db:check` runs a read-only query through the same client as the application. Run the seed command only on a disposable local database.

Prisma 7's migration engine and the app's Node driver have separate certificate validation. If the macOS migration engine reports an untrusted certificate with the Supabase CA configured, use a migration runner that accepts the provider's certificate chain.

Connection details are documented in the [Prisma 7 PostgreSQL guide](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql) and the [Supabase Prisma guide](https://supabase.com/docs/guides/database/prisma). Download and verify TLS certificates using the [Supabase SSL documentation](https://supabase.com/docs/guides/platform/ssl-enforcement).

## Local sandbox setup

Use Node.js 22.12+ (22.x) or 24.x, npm, and Docker Compose. An existing PostgreSQL server also works if you create a database and update `DATABASE_URL`.

```sh
npm ci
docker compose up -d --wait
cp .env.example .env
```

The default Compose database is `autoreply`, with a local connection on port 5432. If port 5432 is in use, change the published port in `docker-compose.yml` and the port in `.env` together.

Set these variables in `.env` before seeding:

| Variable | Local use |
| --- | --- |
| `DATABASE_URL` | Use the example value with Docker Compose or set your own PostgreSQL URL. |
| `DIRECT_URL` | Optional for local loopback PostgreSQL. Set this explicitly for hosted databases. |
| `NEXTAUTH_URL` | Use `http://localhost:3000` for local sign-in. |
| `NEXTAUTH_SECRET` | Generate a random secret with `openssl rand -hex 32`. |
| `OWNER_EMAIL` | Set your owner email. The seed creates this user and their workspace. |
| `OWNER_PASSWORD` | Set a strong local password, 16 to 256 characters. |
| `AUTO_REPLY_DEMO` | Set to `true` for the prefilled sandbox. Leave `false` to test owner sign-in and an empty workspace. |

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Open [localhost:3000](http://localhost:3000). The demo flag opens a separate seeded workspace during loopback development. In owner mode, sign in and connect the mock account in Settings. Restart the dev server after changing environment variables. Keep `.env` outside version control.

## Try an automation

1. In Automations, create a DM keyword rule for `guide` with the reply `Hi {{username}}! Here’s the guide.`. The prefilled sandbox already has an equivalent active rule.
2. In Event simulator, send a DM containing `guide`. The result and reply appear in Activity and the automation’s execution history.
3. Reuse the same event type and ID to replay the prior result. Generate a new ID for a new event. To test a selected-media rule, provide the same post or Reel ID in the rule and the simulated comment.
4. Set an event age of 24 hours for a withheld standard DM or 168 hours for a withheld private comment reply. Use **Simulate provider failure** to exercise a failed delivery.

For a comment automation that delivers a link and confirms it publicly, choose **Send a private reply, then reply publicly**. Put the link in the private template and write a public confirmation such as “I sent it over. Check your DMs!” The public step runs only after the private reply succeeds. Add more public confirmations, one per line, to pick one at random for each new comment.

Keywords match complete words or phrases, case-insensitively. The first enabled rule that matches, in creation order, is evaluated for a reply. Standard mock DM replies use a 24-hour window. A mock post or Reel comment can receive one private reply inside seven days. Public replies apply to comments. Reporting periods use UTC. Blocked outcomes and provider failures have separate counts.

## Project layout

```text
src/
  app/
    (auth)/           Owner sign-in
    (dashboard)/      Overview, rules, contacts, activity, analytics, settings, simulator
    api/              Auth.js, automation CRUD, mock account and simulator handlers
  components/         Workspace UI, forms, and shadcn/ui primitives
  lib/
    auth/             Auth.js configuration and workspace authorization
    automation/       Schemas, matching, eligibility, CRUD, and simulation
    db/               Prisma client and workspace reporting queries
    instagram/        Provider interface, mock provider, and account management
  types/              Auth.js session types
prisma/               PostgreSQL schema, initial migration, and seed
tests/unit/           Vitest tests
tests/e2e/            Playwright browser and local API tests
```

## Verification

```sh
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

The Playwright suite requires a seeded demo database with `AUTO_REPLY_DEMO=true`. Use a separate database for repeatable testing, since the suite records simulated events. Set `E2E_BASE_URL` to target a running demo server, or omit it to let Playwright start the dev server if needed. `PLAYWRIGHT_CHROMIUM_EXECUTABLE` can point to a locally installed Chromium executable.

Create future migrations with `npx prisma migrate dev --name <description>`. Apply committed migrations with `npm run db:migrate`.

## Phase 2

Phase 1 uses an environment-configured owner account and fixture data. Live use requires a Meta developer app, an Instagram Professional account, HTTPS OAuth and webhook endpoints, and approved scopes. Follow [PLAN.md](PLAN.md) for the implementation order, starting with Instagram Login and encrypted token storage.

References for the application foundation and simulated eligibility rules include the [Next.js setup guide](https://nextjs.org/docs/pages/getting-started/installation), [Prisma 7 Next.js guide](https://www.prisma.io/docs/guides/v7/frameworks/nextjs), and [Meta messaging windows](https://developers.facebook.com/docs/messenger-platform/send-messages/%23limits/).
