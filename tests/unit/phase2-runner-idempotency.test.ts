import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runIngestion } from "@/lib/ingest/runner";
import * as configModule from "@/lib/config";
import type { SourceConfig } from "@/lib/db/types";

function createInMemorySupabaseMock() {
  const tables = {
    sources: new Map<string, Record<string, unknown>>(),
    items: new Map<string, Record<string, unknown>>(),
    clusters: new Map<string, Record<string, unknown>>(),
    runs: new Map<string, Record<string, unknown>>(),
  };

  let idSeq = 1;
  const nextUuid = () => `00000000-0000-4000-8000-${String(idSeq++).padStart(12, "0")}`;

  const from = (table: keyof typeof tables) => {
    const state = {
      filters: [] as Array<(r: Record<string, unknown>) => boolean>,
      updateData: null as Record<string, unknown> | null,
      insertData: null as Record<string, unknown> | null,
    };

    const executeSelect = () => {
      let rows = Array.from(tables[table].values());
      for (const f of state.filters) rows = rows.filter(f);
      return rows;
    };

    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: (col: string, val: unknown) => {
        state.filters.push((r) => r[col] === val);
        return builder;
      },
      gte: (col: string, val: unknown) => {
        state.filters.push((r) => String(r[col] ?? "") >= String(val));
        return builder;
      },
      in: (col: string, vals: unknown[]) => {
        state.filters.push((r) => vals.includes(r[col]));
        return builder;
      },
      limit: () => builder,
      single: async () => {
        if (state.insertData) {
          const row = { ...state.insertData };
          if (!row.id) row.id = nextUuid();
          tables[table].set(String(row.id), row);
          return { data: row, error: null };
        }
        if (state.updateData) {
          const rows = executeSelect();
          const updated = rows.map((r) => {
            const next = { ...r, ...state.updateData };
            tables[table].set(String(next.id), next);
            return next;
          });
          return { data: updated[0] ?? null, error: null };
        }
        const rows = executeSelect();
        return { data: rows[0] ?? null, error: null };
      },
      maybeSingle: async () => {
        const rows = executeSelect();
        return { data: rows[0] ?? null, error: null };
      },
      insert: (payload: Record<string, unknown>) => {
        state.insertData = payload;
        if (table === "items") {
          const existing = Array.from(tables.items.values()).find(
            (r) => r.canonical_url === payload.canonical_url,
          );
          if (existing) {
            return {
              select: () => ({
                single: async () => ({
                  data: null,
                  error: { code: "23505", message: "duplicate canonical_url" },
                }),
              }),
            };
          }
        }
        return builder;
      },
      update: (payload: Record<string, unknown>) => {
        state.updateData = payload;
        return builder;
      },
      then: (resolve: (val: { data: unknown[]; error: null }) => void) => {
        if (state.updateData) {
          const rows = executeSelect();
          const updated = rows.map((r) => {
            const next = { ...r, ...state.updateData };
            tables[table].set(String(next.id), next);
            return next;
          });
          resolve({ data: updated, error: null });
          return;
        }
        resolve({ data: executeSelect(), error: null });
      },
    };
    return builder;
  };

  return { client: { from } as never, tables };
}

describe("Phase 2: Runner idempotency and broken-source isolation", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("isolates a broken source and adds no duplicate items when run twice", async () => {
    const sampleXml = readFileSync(
      path.resolve(process.cwd(), "tests/fixtures/rss-sample.xml"),
      "utf8",
    );

    const twoSources: SourceConfig[] = [
      {
        id: "healthy-rss",
        name: "Healthy RSS",
        adapter: "rss",
        url: "https://healthy.example/feed.xml",
        desk: "world",
        region: "global",
        tier: 3,
        enabled: true,
        allow_scrape: false,
        terms_note: "",
      },
      {
        id: "broken-rss",
        name: "Broken RSS",
        adapter: "rss",
        url: "https://broken.example/feed.xml",
        desk: "world",
        region: "global",
        tier: 3,
        enabled: true,
        allow_scrape: false,
        terms_note: "",
      },
    ];

    vi.spyOn(configModule, "loadSourcesConfig").mockReturnValue(twoSources);
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("broken.example")) {
        return new Response("Server Error", { status: 404 });
      }
      return new Response(sampleXml, { status: 200 });
    });

    const mock = createInMemorySupabaseMock();

    const firstRun = await runIngestion({
      supabase: mock.client,
      jobName: "test-run-1",
      adapters: ["rss"],
    });

    expect(firstRun.stats.sourcesChecked).toBe(2);
    expect(firstRun.stats.sourcesFailed).toBe(1);
    expect(firstRun.stats.itemsInserted).toBe(2);
    expect(firstRun.errors).toHaveLength(1);
    expect(firstRun.errors[0]?.source_id).toBe("broken-rss");

    const secondRun = await runIngestion({
      supabase: mock.client,
      jobName: "test-run-2",
      adapters: ["rss"],
    });

    expect(secondRun.stats.itemsInserted).toBe(0);
    expect(secondRun.stats.itemsSkippedDuplicate).toBe(2);
    expect(mock.tables.items.size).toBe(2);
  });
});
