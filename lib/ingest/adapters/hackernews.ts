import { z } from "zod";
import type { SourceConfig } from "@/lib/db/types";
import { fetchWithRetry } from "@/lib/ingest/fetch";
import type { Adapter, AdapterFetchResult, FetchState, NormalisedItem } from "@/lib/ingest/types";
import {
  clampPublishedAt,
  resolveAndCanonicaliseUrl,
  stripHtml,
  truncateExcerpt,
} from "@/lib/pipeline/normalise";

const HnStorySchema = z.object({
  id: z.number().int(),
  type: z.string().optional(),
  title: z.string().optional(),
  url: z.string().optional(),
  text: z.string().optional(),
  by: z.string().optional(),
  time: z.number().optional(),
  score: z.number().optional(),
  descendants: z.number().optional(),
  deleted: z.boolean().optional(),
  dead: z.boolean().optional(),
});

export type HnStory = z.infer<typeof HnStorySchema>;

export class HackerNewsAdapter implements Adapter {
  constructor(private readonly maxItems: number = 25) {}

  async fetch(config: SourceConfig, state: FetchState): Promise<AdapterFetchResult> {
    const res = await fetchWithRetry(config.url, { state });
    if (res.notModified) {
      return { raw: [], state: res.state, notModified: true };
    }

    const ids = z.array(z.number().int()).parse(JSON.parse(res.body)).slice(0, this.maxItems);
    const items: HnStory[] = [];

    // Fetch stories in small batches of 5 so we stay polite and fast
    for (let i = 0; i < ids.length; i += 5) {
      const batch = ids.slice(i, i + 5);
      const fetched = await Promise.all(
        batch.map(async (id) => {
          try {
            const itemRes = await fetchWithRetry(
              `https://hacker-news.firebaseio.com/v0/item/${id}.json`,
            );
            return HnStorySchema.parse(JSON.parse(itemRes.body));
          } catch {
            return null;
          }
        }),
      );
      for (const item of fetched) {
        if (item) items.push(item);
      }
    }

    return {
      raw: items,
      state: res.state,
      notModified: false,
    };
  }

  parse(raw: unknown, source: SourceConfig, fetchedAt: Date = new Date()): NormalisedItem | null {
    const parsed = HnStorySchema.safeParse(raw);
    if (!parsed.success) return null;
    const item = parsed.data;
    if (item.deleted || item.dead) return null;

    const title = item.title?.replace(/\s+/g, " ").trim();
    if (!title) return null;

    const hnDiscussionUrl = `https://news.ycombinator.com/item?id=${item.id}`;
    const rawUrl = item.url?.trim() || hnDiscussionUrl;
    const canonicalUrl = resolveAndCanonicaliseUrl(rawUrl, hnDiscussionUrl);
    if (!canonicalUrl) return null;

    const excerpt = item.text ? truncateExcerpt(stripHtml(item.text), 500) : "";
    const publishedAt = item.time
      ? clampPublishedAt(new Date(item.time * 1000).toISOString(), fetchedAt)
      : fetchedAt.toISOString();

    return {
      source_id: source.id,
      kind: "project",
      url: rawUrl,
      canonical_url: canonicalUrl,
      title,
      excerpt,
      authors: item.by ? [item.by] : [],
      published_at: publishedAt,
      fetched_at: fetchedAt.toISOString(),
      desk: "build",
      region: source.region,
      topics: ["open-source"],
      metadata: {
        hn_id: item.id,
        hn_url: hnDiscussionUrl,
        points: typeof item.score === "number" ? item.score : null,
        comments_count: typeof item.descendants === "number" ? item.descendants : null,
      },
    };
  }
}

export const hackerNewsAdapter = new HackerNewsAdapter();
