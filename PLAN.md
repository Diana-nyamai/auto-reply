# Auto-Reply roadmap

## Phase 1 · Application foundation

1. Scaffold Next.js, TypeScript, Tailwind, shadcn/ui, and a responsive workspace shell.
2. Create the PostgreSQL schema, initial Prisma migration, local seed, and Auth.js owner sign-in. Resolve membership before each workspace operation.
3. Build automation CRUD, a deterministic matcher, the mock Instagram provider, and a simulator that persists the outcome of each incoming event.
4. Populate Overview, Contacts, Activity, Analytics, and Settings from workspace data. Label all Instagram data as simulated.
5. Verify migration, type checking, lint, unit tests, browser flows, and local startup.

## Phase 2 · Instagram Professional integration

1. Register the Meta app and configure Instagram Login, exact HTTPS callback URLs, required scopes, and tester accounts.
2. Add OAuth state bound to the signed-in user and workspace, a live provider, authenticated token encryption and rotation, and disconnect or reconnect flows.
3. Implement webhook verification and raw-body signature validation. Resolve Instagram accounts server-side, normalize supported events, and persist deliveries idempotently before acknowledgment.
4. Add Redis and BullMQ when delivery moves out of the request. Reserve action keys durably, pace requests per account and endpoint, retry transient errors with backoff, and reconcile uncertain delivery before any resend.
5. Validate messaging windows and private reply eligibility against the supported Meta API version. Run consented tests with the owner account before enabling live sends.
6. Prepare for app review, audit logs, data deletion, retention, and monitoring before onboarding external workspaces.
