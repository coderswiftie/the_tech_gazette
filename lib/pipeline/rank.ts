import type { PipelineConfig } from "@/lib/config";
import type { Desk } from "@/lib/db/types";

export interface RankableItem {
  id: string;
  source_id: string;
  desk: Desk;
  tier: number;
  published_at: string;
  independent_sources: number;
  topics: string[];
}

/**
 * Deterministic scoring formula (Section 7):
 * score = 0.35 * recency (18h half-life)
 *       + 0.30 * independent sources in cluster (scaled 0..1)
 *       + 0.20 * tier weight (tier 1=1.0, 2=0.75, 3=0.5, 4=0.25)
 *       + 0.15 * topic relevance (scaled 0..1)
 */
export function computeItemScore(
  item: RankableItem,
  config: PipelineConfig,
  nowMs: number = Date.now(),
): number {
  const { weights, recency_half_life_hours, max_independent_sources_cap } =
    config.ranking;

  const publishedMs = Date.parse(item.published_at);
  const ageHours = Number.isNaN(publishedMs)
    ? 48
    : Math.max(0, (nowMs - publishedMs) / (1000 * 60 * 60));

  const recency = Math.pow(0.5, ageHours / recency_half_life_hours);

  const clampedSources = Math.max(
    1,
    Math.min(item.independent_sources, max_independent_sources_cap),
  );
  const independentTerm =
    max_independent_sources_cap <= 1
      ? 1
      : (clampedSources - 1) / (max_independent_sources_cap - 1);

  const tierMap: Record<number, number> = {
    1: 1.0,
    2: 0.75,
    3: 0.5,
    4: 0.25,
  };
  const tierWeight = tierMap[item.tier] ?? 0.25;

  const topicRelevance = Math.min(1, item.topics.length / 3);

  const rawScore =
    weights.recency * recency +
    weights.independent_sources * independentTerm +
    weights.tier_weight * tierWeight +
    weights.topic_relevance * topicRelevance;

  return Number(Math.max(0, Math.min(1, rawScore)).toFixed(6));
}

/**
 * Applies per-publisher cap across a pre-sorted list (e.g. max 2 per desk, max 1 in The 5).
 */
export function applyPublisherCap<T extends { source_id: string }>(
  sortedItems: T[],
  maxPerPublisher: number,
  limit: number,
): T[] {
  const counts = new Map<string, number>();
  const result: T[] = [];
  for (const item of sortedItems) {
    const count = counts.get(item.source_id) ?? 0;
    if (count >= maxPerPublisher) continue;
    counts.set(item.source_id, count + 1);
    result.push(item);
    if (result.length >= limit) break;
  }
  return result;
}
