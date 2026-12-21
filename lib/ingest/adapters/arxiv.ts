import type { SourceConfig } from "@/lib/db/types";
import { ArxivRateLimiter, fetchWithRetry, sharedArxivLimiter } from "@/lib/ingest/fetch";
import type { Adapter, AdapterFetchResult, FetchState, NormalisedItem } from "@/lib/ingest/types";
import { extractFeedEntries } from "@/lib/ingest/adapters/rss";
import {
  clampPublishedAt,
  decodeHtmlEntities,
  resolveAndCanonicaliseUrl,
  stripHtml,
  truncateExcerpt,
} from "@/lib/pipeline/normalise";

function normaliseArxivAbstractUrl(rawUrl: string): string {
  const match = rawUrl.match(/arxiv\.org\/(?:abs|pdf|html)\/([^\s?#]+?)(?:\.pdf)?$/i);
  if (match?.[1]) {
    return `https://arxiv.org/abs/${match[1]}`;
  }
  return rawUrl;
}

function cleanArxivTitle(rawTitle: string): string {
  return rawTitle
    .replace(/\s*\(arXiv:[^)]+\)\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function readText(val: unknown): string {
  if (typeof val === "string") return val;
  if (typeof val === "number") return String(val);
  if (val && typeof val === "object") {
    const obj = val as Record<string, unknown>;
    if (typeof obj["#text"] === "string") return obj["#text"];
  }
  return "";
}

function parseArxivAuthors(creatorVal: unknown): string[] {
  const values = Array.isArray(creatorVal) ? creatorVal : [creatorVal];
  const authors: string[] = [];
  for (const v of values) {
    const text = stripHtml(readText(v));
    if (!text) continue;
    for (const part of text.split(",")) {
      const name = part.trim();
      if (name) authors.push(name);
    }
  }
  return Array.from(new Set(authors));
}

function extractCategoryFromSource(source: SourceConfig): string {
  const parts = source.url.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? "cs";
}

export class ArxivAdapter implements Adapter {
  constructor(private readonly limiter: ArxivRateLimiter = sharedArxivLimiter) {}

  async fetch(config: SourceConfig, state: FetchState): Promise<AdapterFetchResult> {
    await this.limiter.waitForSlot();
    const res = await fetchWithRetry(config.url, { state });
    if (res.notModified) {
      return { raw: [], state: res.state, notModified: true };
    }
    return {
      raw: extractFeedEntries(res.body),
      state: res.state,
      notModified: false,
    };
  }

  parse(raw: unknown, source: SourceConfig, fetchedAt: Date = new Date()): NormalisedItem | null {
    if (!raw || typeof raw !== "object") return null;
    const entry = raw as Record<string, unknown>;

    const rawTitle = decodeHtmlEntities(stripHtml(readText(entry.title)));
    const title = cleanArxivTitle(rawTitle);
    const rawLink =
      typeof entry.link === "string"
        ? entry.link
        : readText(entry.link) || readText(entry["@_rdf:about"]);
    if (!title || !rawLink) return null;

    const absUrl = normaliseArxivAbstractUrl(rawLink);
    const canonicalUrl = resolveAndCanonicaliseUrl(absUrl, source.url);
    if (!canonicalUrl) return null;

    const rawAbstract = readText(entry.description) || readText(entry.summary);
    const cleanedAbstract = stripHtml(rawAbstract).replace(/^arXiv:[^\s]+\s*Announce Type:[^\n]*Abstract:\s*/i, "");
    const excerpt = truncateExcerpt(cleanedAbstract, 500);

    const rawDate =
      readText(entry.pubDate) ||
      readText(entry["dc:date"]) ||
      readText(entry.published) ||
      readText(entry.updated);
    const publishedAt = clampPublishedAt(rawDate, fetchedAt);

    const category =
      readText(entry.category) ||
      readText(entry["arxiv:primary_category"]) ||
      extractCategoryFromSource(source);

    return {
      source_id: source.id,
      kind: "paper",
      url: absUrl,
      canonical_url: canonicalUrl,
      title,
      excerpt,
      authors: parseArxivAuthors(entry["dc:creator"] ?? entry.author),
      published_at: publishedAt,
      fetched_at: fetchedAt.toISOString(),
      desk: "lab",
      region: source.region,
      topics: category ? [category] : [],
      metadata: {
        arxiv_category: category || null,
      },
    };
  }
}

export const arxivAdapter = new ArxivAdapter();
