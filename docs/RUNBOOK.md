# The Tech Gazette — Operational Runbook

Published by **Tomorrow, Inc.**

## 1. Initial Setup

1. **Supabase**:
   - Create a Supabase project and apply `supabase/migrations/0001_initial.sql`.
   - Insert allow-listed editor email addresses (lowercase) into `public.editor_allowlist` so Row Level Security policies permit authenticated editor writes alongside `EDITOR_EMAILS`.
   - Enable Email Magic Link authentication in Supabase Auth and set the redirect URL to `${SITE_URL}/auth/callback`.
2. **Environment variables**:
   - Copy `.env.example` to `.env.local` for local development and configure the same secrets/variables in Vercel and GitHub Actions (`Settings -> Secrets and variables -> Actions`).
3. **Seed communities**:
   - Run `pnpm tsx scripts/seed-communities.ts` once after running the initial migration.
4. **Verify source feeds**:
   - Run `pnpm check-sources` and review `terms_note` in `config/sources.yaml`. Disable any source whose reuse terms disallow headline/excerpt/link indexing.

## 2. Scheduled Workflows (GitHub Actions)

- **`ingest.yml`** (`17 */3 * * *` UTC): fetches `rss`, `hackernews`, and `github` sources, normalises items, deduplicates 48h news clusters (`pg_trgm >= 0.55`), updates scores, and calls `POST /api/revalidate`.
- **`daily.yml`** (`47 23 * * *` UTC / `05:17` IST): fetches `arxiv` feeds with 3-second single-connection pacing, runs `scripts/expire.ts` (auto-closing expired opportunities and flagging stale opportunities >7d / communities >90d), and drafts up to 10 news clusters + 6 papers via Gemini (`GEMINI_MODEL`, default `gemini-3.5-flash-lite`).

Both workflows support manual `workflow_dispatch` and use concurrency groups so runs never overlap. Runs are safe to repeat because `items.canonical_url` is unique and `drafts` skips clusters/papers drafted within 72 hours.

## 3. Daily Editorial Checklist

1. Sign in at `/admin/login` with an `EDITOR_EMAILS` address.
2. In **Review queue**, inspect each draft against its source links (`claims[].source_url`). Edit headline/summary/"Why it matters" if needed, then Approve or Reject.
3. In **Edition builder**, select and order up to 5 approved briefs for the `Asia/Kolkata` date, add any **Go deeper** explainer links, preview, and **Publish edition**.
4. Check **Opportunities** and **Communities** for items flagged `Needs recheck`.
5. Check **Source health** if an alert email arrives.

## 4. Incident & Alert Handling

- **Source failed 3+ consecutive runs**: inspect `sources.last_error` in `/admin -> Source health` or run `pnpm check-sources`. Disable the broken feed in `/admin` (or `config/sources.yaml`) until fixed.
- **Ingestion older than 6 hours**: Today's page automatically displays the true `last_success_at` timestamp. Manually trigger `ingest.yml` via GitHub Actions `Run workflow` and check the `runs` table for errors.
- **Correction needed on a published brief**: add a visible correction in `/admin -> Wire & corrections`. It appears immediately under the published brief.
