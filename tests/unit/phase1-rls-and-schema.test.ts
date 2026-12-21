import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  loadCommunitiesSeed,
  loadPipelineConfig,
  loadSourcesConfig,
} from "@/lib/config";
import { createPublicClient, getSupabaseConfig } from "@/lib/db/clients";

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  "supabase/migrations/0001_initial.sql",
);

const ALL_TABLES = [
  "editor_allowlist",
  "sources",
  "clusters",
  "items",
  "drafts",
  "editions",
  "edition_entries",
  "opportunities",
  "communities",
  "runs",
  "corrections",
  "deep_links",
];

describe("Phase 1: Schema, RLS, and Config", () => {
  it("enables RLS on every table and restricts anon reads/writes", () => {
    const sql = readFileSync(MIGRATION_PATH, "utf8");

    for (const table of ALL_TABLES) {
      expect(sql).toContain(`alter table public.${table} enable row level security;`);
    }

    // Anonymous role must have zero write policies
    expect(sql).not.toMatch(/for\s+(insert|update|delete|all)\s+to\s+anon/i);

    // Drafts public read must strictly filter status = 'approved'
    expect(sql).toMatch(
      /create policy "Public reads approved drafts"\s+on public\.drafts for select\s+to anon, authenticated\s+using \(status = 'approved'\);/i,
    );

    // Runs table must never expose a public anon read policy
    expect(sql).not.toMatch(/on public\.runs for select\s+to anon/i);
  });

  it("validates sources.yaml, pipeline.yaml, and communities.yaml", () => {
    const sources = loadSourcesConfig();
    expect(sources.length).toBeGreaterThanOrEqual(17);
    expect(sources.every((s) => s.allow_scrape === false)).toBe(true);

    const pipeline = loadPipelineConfig();
    expect(pipeline.dedupe.trigram_threshold).toBe(0.55);

    const communities = loadCommunitiesSeed();
    expect(communities.length).toBeGreaterThanOrEqual(16);
  });

  it.skipIf(!getSupabaseConfig())(
    "live check: anonymous Supabase role cannot read unapproved drafts or write rows",
    async () => {
      const anon = createPublicClient();
      const { data: draftsData } = await anon.from("drafts").select("id, status");
      for (const row of (draftsData ?? []) as Array<{ status: string }>) {
        expect(row.status).toBe("approved");
      }

      const { error: writeError } = await anon.from("drafts").insert({
        type: "the_5",
        headline: "Unauthorized",
        summary: "Unauthorized write attempt",
        why_it_matters: "",
        claims: [],
        model: "test",
        prompt_version: "v1",
        status: "pending",
      });
      expect(writeError).not.toBeNull();
    },
  );
});
