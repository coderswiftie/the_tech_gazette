# The Tech Gazette, by Tomorrow, Inc.
Read docs/BUILD_PLAN.md before any task. Build one phase at a time.

## Stack
Next.js (App Router), TypeScript strict, Tailwind CSS, Supabase (Postgres + Auth),
pnpm, Zod, Vitest, Playwright. Ingestion runs as Node scripts in GitHub Actions.

## Hard rules
- Never invent data. No placeholder articles, jobs or deadlines outside /tests/fixtures.
- Never guess `compensation`, `remote`, `deadline` or `eligibility`. Unknown stays unknown.
- Never store or display a publisher's full article text.
- Fetch only sources listed in config/sources.yaml. No HTML scraping unless the
  source entry says `allow_scrape: true` with a note on who checked its terms.
- AI-written text is never public until an editor approves it.
- Secrets stay in env vars. The Supabase service key is server-only.
- Pin exact dependency versions; use stable releases at least two weeks old.
- Verify current library and API docs before using them.

## Done means
`pnpm lint && pnpm typecheck && pnpm test` pass, and the phase's acceptance checks are demonstrated.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
