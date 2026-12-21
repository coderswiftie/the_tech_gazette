import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { SourceConfig } from "@/lib/db/types";
import { extractFeedEntries, rssAdapter } from "@/lib/ingest/adapters/rss";
import { trigramSimilarity, pickClusterLead } from "@/lib/pipeline/dedupe";
import { resolveAndCanonicaliseUrl, stripHtml, truncateExcerpt } from "@/lib/pipeline/normalise";

const SAMPLE_SOURCE: SourceConfig = {
  id: "example-wire",
  name: "Example Wire",
  adapter: "rss",
  url: "https://example.com/feed.xml",
  desk: "world",
  region: "global",
  tier: 3,
  enabled: true,
  allow_scrape: false,
  terms_note: "",
};

describe("Phase 2: RSS parsing, normalisation, and deduplication", () => {
  it("strips tracking parameters, resolves relative URLs, decodes entities, and clamps future dates", () => {
    const xml = readFileSync(
      path.resolve(process.cwd(), "tests/fixtures/rss-sample.xml"),
      "utf8",
    );
    const entries = extractFeedEntries(xml);
    expect(entries).toHaveLength(3);

    const fetchedAt = new Date("2026-12-21T12:00:00Z");

    const item1 = rssAdapter.parse(entries[0], SAMPLE_SOURCE, fetchedAt);
    expect(item1).not.toBeNull();
    expect(item1?.title).toBe("ISRO clears & tests reusable launch stage in Bengaluru");
    expect(item1?.canonical_url).toBe("https://example.com/news/isro-stage");
    expect(item1?.excerpt).toBe(
      "Engineers completed a 120-second static test in Karnataka with three thrust chambers.",
    );
    expect(item1?.authors).toEqual(["Asha Rao"]);

    const item2 = rssAdapter.parse(entries[1], SAMPLE_SOURCE, fetchedAt);
    expect(item2).not.toBeNull();
    expect(item2?.canonical_url).toBe("https://example.com/briefs/open-silicon-update");
    expect(item2?.published_at).toBe(fetchedAt.toISOString());

    // Missing title must be rejected
    const item3 = rssAdapter.parse(entries[2], SAMPLE_SOURCE, fetchedAt);
    expect(item3).toBeNull();
  });

  it("never exceeds 500 chars for excerpts and removes tracking params", () => {
    const longHtml = `<p>${"word ".repeat(200)}</p>`;
    const clean = truncateExcerpt(stripHtml(longHtml), 500);
    expect(clean.length).toBeLessThanOrEqual(500);

    const url = resolveAndCanonicaliseUrl(
      "https://example.com/post/?utm_source=x&fbclid=y&id=42#section",
      "https://example.com",
    );
    expect(url).toBe("https://example.com/post?id=42");
  });

  it("matches labelled deduplication pairs at threshold 0.55 and picks best-tier earliest lead", () => {
    const pairs = JSON.parse(
      readFileSync(path.resolve(process.cwd(), "tests/fixtures/dedupe-pairs.json"), "utf8"),
    ) as Array<{ a: string; b: string; shouldMatch: boolean }>;

    for (const pair of pairs) {
      const sim = trigramSimilarity(pair.a, pair.b);
      if (pair.shouldMatch) {
        expect(sim).toBeGreaterThanOrEqual(0.55);
      } else {
        expect(sim).toBeLessThan(0.55);
      }
    }

    const lead = pickClusterLead([
      { id: "c", tier: 3, published_at: "2026-12-21T01:00:00Z" },
      { id: "b", tier: 1, published_at: "2026-12-21T03:00:00Z" },
      { id: "a", tier: 1, published_at: "2026-12-21T02:00:00Z" },
    ]);
    expect(lead?.id).toBe("a");
  });
});
