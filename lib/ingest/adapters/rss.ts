import { XMLParser } from "fast-xml-parser";
import type { SourceConfig } from "@/lib/db/types";
import { fetchWithRetry } from "@/lib/ingest/fetch";
import type { Adapter, AdapterFetchResult, FetchState, NormalisedItem } from "@/lib/ingest/types";
import {
  clampPublishedAt,
  decodeHtmlEntities,
  resolveAndCanonicaliseUrl,
  stripHtml,
  truncateExcerpt,
} from "@/lib/pipeline/normalise";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
});

function asArray<T>(val: T | T[] | undefined | null): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function readTextField(val: unknown): string {
  if (typeof val === "string") return val;
  if (typeof val === "number") return String(val);
  if (val && typeof val === "object") {
    const obj = val as Record<string, unknown>;
    if (typeof obj["#text"] === "string") return obj["#text"];
    if (typeof obj["#text"] === "number") return String(obj["#text"]);
  }
  return "";
}

function readAtomLink(linkVal: unknown): string {
  if (typeof linkVal === "string") return linkVal;
  for (const entry of asArray(linkVal)) {
    if (typeof entry === "string") return entry;
    if (entry && typeof entry === "object") {
      const obj = entry as Record<string, unknown>;
      const rel = obj["@_rel"];
      const href = obj["@_href"];
      if (typeof href === "string" && (!rel || rel === "alternate")) {
        return href;
      }
    }
  }
  const first = asArray(linkVal)[0] as Record<string, unknown> | undefined;
  return typeof first?.["@_href"] === "string" ? first["@_href"] : "";
}

function extractAuthors(entry: Record<string, unknown>): string[] {
  const candidates = [
    ...asArray(entry["dc:creator"]),
    ...asArray(entry.author),
  ];
  const authors: string[] = [];
  for (const c of candidates) {
    if (typeof c === "string") {
      const clean = stripHtml(c);
      if (clean) authors.push(clean);
    } else if (c && typeof c === "object") {
      const obj = c as Record<string, unknown>;
      const name = readTextField(obj.name ?? obj["#text"]);
      const clean = stripHtml(name);
      if (clean) authors.push(clean);
    }
  }
  return Array.from(new Set(authors));
}

export function extractFeedEntries(xmlText: string): unknown[] {
  const doc = xmlParser.parse(xmlText) as Record<string, unknown>;
  // RSS 2.0
  const rss = doc.rss as Record<string, unknown> | undefined;
  if (rss?.channel && typeof rss.channel === "object") {
    const channel = rss.channel as Record<string, unknown>;
    return asArray(channel.item);
  }
  // Atom
  const feed = doc.feed as Record<string, unknown> | undefined;
  if (feed?.entry) {
    return asArray(feed.entry);
  }
  // RDF / RSS 1.0 (e.g. arXiv legacy RSS)
  const rdf = doc["rdf:RDF"] as Record<string, unknown> | undefined;
  if (rdf?.item) {
    return asArray(rdf.item);
  }
  return [];
}

export class RssAdapter implements Adapter {
  async fetch(config: SourceConfig, state: FetchState): Promise<AdapterFetchResult> {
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

    const rawTitle = decodeHtmlEntities(stripHtml(readTextField(entry.title)));
    const rawUrl = readAtomLink(entry.link) || readTextField(entry.guid);
    const canonicalUrl = resolveAndCanonicaliseUrl(rawUrl, source.url);

    if (!rawTitle || !canonicalUrl) {
      return null;
    }

    const rawSummary =
      readTextField(entry.description) ||
      readTextField(entry.summary) ||
      readTextField(entry.content) ||
      readTextField(entry["content:encoded"]);

    // Never store full publisher article text: always strip HTML and cap at 500 chars
    const excerpt = truncateExcerpt(stripHtml(rawSummary), 500);
    const rawDate =
      readTextField(entry.pubDate) ||
      readTextField(entry.published) ||
      readTextField(entry.updated) ||
      readTextField(entry["dc:date"]);

    const publishedAt = clampPublishedAt(rawDate, fetchedAt);

    return {
      source_id: source.id,
      kind: "news",
      url: rawUrl.startsWith("http") ? rawUrl : canonicalUrl,
      canonical_url: canonicalUrl,
      title: rawTitle,
      excerpt,
      authors: extractAuthors(entry),
      published_at: publishedAt,
      fetched_at: fetchedAt.toISOString(),
      desk: source.desk,
      region: source.region,
      topics: [],
      metadata: {},
    };
  }
}

export const rssAdapter = new RssAdapter();
