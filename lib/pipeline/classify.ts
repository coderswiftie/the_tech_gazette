import type { PipelineConfig } from "@/lib/config";
import type { Desk, Region, SourceConfig } from "@/lib/db/types";

export interface ClassificationResult {
  desk: Desk;
  region: Region;
  topics: string[];
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsKeyword(haystackLower: string, keyword: string): boolean {
  const kw = keyword.toLowerCase().trim();
  if (!kw) return false;
  if (kw.includes(" ") || kw.includes("-")) {
    return haystackLower.includes(kw);
  }
  const re = new RegExp(`\\b${escapeRegExp(kw)}\\b`, "i");
  return re.test(haystackLower);
}

/**
 * Classifies an item's desk, region (India vs global), and topics using config/pipeline.yaml.
 */
export function classifyItem(
  input: { title: string; excerpt: string },
  source: Pick<SourceConfig, "desk" | "region" | "kind" extends never ? never : "desk" | "region">,
  config: PipelineConfig,
): ClassificationResult {
  const haystack = `${input.title} ${input.excerpt}`.toLowerCase();

  const topics: string[] = [];
  const topicHits = new Map<string, number>();

  for (const [topic, rule] of Object.entries(config.topics)) {
    let hits = 0;
    for (const kw of rule.keywords) {
      if (containsKeyword(haystack, kw)) hits++;
    }
    if (hits > 0) {
      topics.push(topic);
      topicHits.set(topic, hits);
    }
  }

  let desk: Desk = source.desk;
  // Build and Lab items keep their specialised desks; news desks can move when keyword signal is strong (>=2 hits)
  if (source.desk !== "build" && source.desk !== "lab") {
    let bestTopic: string | null = null;
    let bestHits = 0;
    for (const [topic, hits] of topicHits.entries()) {
      const override = config.topics[topic]?.desk_override;
      if (override && hits >= 2 && hits > bestHits) {
        bestTopic = topic;
        bestHits = hits;
      }
    }
    if (bestTopic) {
      desk = config.topics[bestTopic]?.desk_override ?? source.desk;
    }
  }

  let region: Region = source.region;
  if (region !== "india") {
    const hasIndianEntity = config.india_entities.some((entity) =>
      containsKeyword(haystack, entity),
    );
    if (hasIndianEntity) {
      region = "india";
    }
  }

  return { desk, region, topics };
}
