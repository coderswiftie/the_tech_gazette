import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { SourceConfig } from "@/lib/db/types";
import { ArxivAdapter } from "@/lib/ingest/adapters/arxiv";
import { GitHubAdapter } from "@/lib/ingest/adapters/github";
import { HackerNewsAdapter } from "@/lib/ingest/adapters/hackernews";
import { extractFeedEntries } from "@/lib/ingest/adapters/rss";
import { ArxivRateLimiter } from "@/lib/ingest/fetch";

describe("Phase 3: arXiv, Hacker News, and GitHub adapters", () => {
  it("parses arXiv feed entries, normalises abstract link, and enforces 3-second pacing", async () => {
    const xml = readFileSync(
      path.resolve(process.cwd(), "tests/fixtures/arxiv-sample.xml"),
      "utf8",
    );
    const entries = extractFeedEntries(xml);
    expect(entries).toHaveLength(1);

    const arxivSource: SourceConfig = {
      id: "arxiv-cs-ai",
      name: "arXiv cs.AI",
      adapter: "arxiv",
      url: "https://rss.arxiv.org/rss/cs.AI",
      desk: "lab",
      region: "global",
      tier: 1,
      enabled: true,
      allow_scrape: false,
      terms_note: "",
    };

    const adapter = new ArxivAdapter();
    const parsed = adapter.parse(entries[0], arxivSource, new Date("2026-12-21T06:00:00Z"));
    expect(parsed).not.toBeNull();
    expect(parsed?.kind).toBe("paper");
    expect(parsed?.url).toBe("https://arxiv.org/abs/2612.01234");
    expect(parsed?.title).toBe("Sparse Attention Routing for Edge Reasoning");
    expect(parsed?.authors).toEqual(["Mei Lin", "Rohan Patel"]);

    // Verify 3-second single-connection pacing with deterministic clock/sleep
    let clock = 10_000;
    const sleeps: number[] = [];
    const limiter = new ArxivRateLimiter(
      3000,
      () => clock,
      async (ms) => {
        sleeps.push(ms);
        clock += ms;
      },
    );

    expect(await limiter.waitForSlot()).toBe(0);
    clock += 500; // only 500 ms elapsed since last request
    expect(await limiter.waitForSlot()).toBe(2500);
    expect(sleeps).toEqual([2500]);
  });

  it("parses Hacker News and GitHub fixtures while leaving missing fields unknown/null", () => {
    const fixtures = JSON.parse(
      readFileSync(path.resolve(process.cwd(), "tests/fixtures/build-adapters.json"), "utf8"),
    ) as { hnStories: unknown[]; githubSearch: { items: unknown[] } };

    const hnSource: SourceConfig = {
      id: "hackernews-show",
      name: "Hacker News Show HN",
      adapter: "hackernews",
      url: "https://hacker-news.firebaseio.com/v0/showstories.json",
      desk: "build",
      region: "global",
      tier: 4,
      enabled: true,
      allow_scrape: false,
      terms_note: "",
    };

    const hnAdapter = new HackerNewsAdapter();
    const hn1 = hnAdapter.parse(fixtures.hnStories[0], hnSource);
    expect(hn1?.canonical_url).toBe("https://github.com/example/sqlite-sync");
    expect(hn1?.metadata.points).toBe(142);

    const hn2 = hnAdapter.parse(fixtures.hnStories[1], hnSource);
    expect(hn2?.url).toBe("https://news.ycombinator.com/item?id=420002");
    expect(hn2?.metadata.points).toBeNull();
    expect(hn2?.metadata.comments_count).toBeNull();

    const ghSource: SourceConfig = {
      id: "github-search-trending",
      name: "GitHub Trending Repos (7d)",
      adapter: "github",
      url: "https://api.github.com/search/repositories",
      desk: "build",
      region: "global",
      tier: 4,
      enabled: true,
      allow_scrape: false,
      terms_note: "",
    };

    const ghAdapter = new GitHubAdapter();
    const gh1 = ghAdapter.parse(fixtures.githubSearch.items[0], ghSource);
    expect(gh1?.title).toBe("acme/open-telemetry-lite");
    expect(gh1?.excerpt).toBe("");
    expect(gh1?.metadata.language).toBeNull();
    expect(gh1?.metadata.stars).toBe(410);
  });
});
