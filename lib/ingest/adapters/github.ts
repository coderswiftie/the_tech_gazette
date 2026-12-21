import { z } from "zod";
import type { SourceConfig } from "@/lib/db/types";
import { fetchWithRetry } from "@/lib/ingest/fetch";
import type { Adapter, AdapterFetchResult, FetchState, NormalisedItem } from "@/lib/ingest/types";
import {
  clampPublishedAt,
  resolveAndCanonicaliseUrl,
  truncateExcerpt,
} from "@/lib/pipeline/normalise";

const GitHubRepoSchema = z.object({
  id: z.number().int(),
  full_name: z.string(),
  html_url: z.string().url(),
  description: z.string().nullable().optional(),
  stargazers_count: z.number().int().optional(),
  language: z.string().nullable().optional(),
  topics: z.array(z.string()).optional(),
  created_at: z.string().optional(),
  owner: z
    .object({
      login: z.string(),
    })
    .optional(),
});

const GitHubSearchResponseSchema = z.object({
  items: z.array(GitHubRepoSchema),
});

export class GitHubAdapter implements Adapter {
  constructor(private readonly nowImpl: () => Date = () => new Date()) {}

  buildSearchUrl(baseUrl: string): string {
    const sevenDaysAgo = new Date(this.nowImpl().getTime() - 7 * 24 * 60 * 60 * 1000);
    const dateStr = sevenDaysAgo.toISOString().slice(0, 10);
    const url = new URL(baseUrl);
    url.searchParams.set("q", `created:>=${dateStr}`);
    url.searchParams.set("sort", "stars");
    url.searchParams.set("order", "desc");
    url.searchParams.set("per_page", "20");
    return url.toString();
  }

  async fetch(config: SourceConfig, state: FetchState): Promise<AdapterFetchResult> {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    const token = process.env.GITHUB_SEARCH_TOKEN?.trim();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const searchUrl = this.buildSearchUrl(config.url);
    const res = await fetchWithRetry(searchUrl, { state, headers });
    if (res.notModified) {
      return { raw: [], state: res.state, notModified: true };
    }
    const parsed = GitHubSearchResponseSchema.parse(JSON.parse(res.body));
    return {
      raw: parsed.items,
      state: res.state,
      notModified: false,
    };
  }

  parse(raw: unknown, source: SourceConfig, fetchedAt: Date = new Date()): NormalisedItem | null {
    const parsed = GitHubRepoSchema.safeParse(raw);
    if (!parsed.success) return null;
    const repo = parsed.data;

    const canonicalUrl = resolveAndCanonicaliseUrl(repo.html_url, source.url);
    if (!canonicalUrl) return null;

    const excerpt = repo.description ? truncateExcerpt(repo.description, 500) : "";
    const publishedAt = clampPublishedAt(repo.created_at, fetchedAt);

    return {
      source_id: source.id,
      kind: "project",
      url: repo.html_url,
      canonical_url: canonicalUrl,
      title: repo.full_name,
      excerpt,
      authors: repo.owner?.login ? [repo.owner.login] : [],
      published_at: publishedAt,
      fetched_at: fetchedAt.toISOString(),
      desk: "build",
      region: source.region,
      topics: repo.topics?.slice(0, 5) ?? ["open-source"],
      metadata: {
        stars: typeof repo.stargazers_count === "number" ? repo.stargazers_count : null,
        language: repo.language ?? null,
      },
    };
  }
}

export const githubAdapter = new GitHubAdapter();
