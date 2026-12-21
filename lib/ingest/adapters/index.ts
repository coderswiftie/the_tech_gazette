import type { AdapterType } from "@/lib/db/types";
import type { Adapter } from "@/lib/ingest/types";
import { arxivAdapter } from "./arxiv";
import { githubAdapter } from "./github";
import { hackerNewsAdapter } from "./hackernews";
import { rssAdapter } from "./rss";

export function getAdapter(type: AdapterType): Adapter {
  switch (type) {
    case "rss":
      return rssAdapter;
    case "arxiv":
      return arxivAdapter;
    case "hackernews":
      return hackerNewsAdapter;
    case "github":
      return githubAdapter;
  }
}
