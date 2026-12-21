import type { Desk, ItemKind, Region, SourceConfig } from "@/lib/db/types";

export interface FetchState {
  etag?: string | null;
  lastModified?: string | null;
}

export interface NormalisedItem {
  source_id: string;
  kind: ItemKind;
  url: string;
  canonical_url: string;
  title: string;
  excerpt: string;
  authors: string[];
  published_at: string;
  fetched_at: string;
  desk: Desk;
  region: Region;
  topics: string[];
  metadata: Record<string, unknown>;
}

export interface AdapterFetchResult {
  raw: unknown[];
  state: FetchState;
  notModified?: boolean;
}

export interface Adapter<C = SourceConfig> {
  fetch(config: C, state: FetchState): Promise<AdapterFetchResult>;
  parse(raw: unknown, source: SourceConfig): NormalisedItem | null;
}
