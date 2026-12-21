/**
 * Generates PostgreSQL pg_trgm-compatible trigrams for a string:
 * splits into alphanumeric words, pads each word with two leading spaces
 * and one trailing space, and collects unique 3-char substrings.
 */
export function buildTrigrams(input: string): Set<string> {
  const normalized = input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  const trigrams = new Set<string>();
  if (!normalized) return trigrams;

  for (const word of normalized.split(/\s+/)) {
    if (!word) continue;
    const padded = `  ${word} `;
    for (let i = 0; i <= padded.length - 3; i++) {
      trigrams.add(padded.slice(i, i + 3));
    }
  }
  return trigrams;
}

export function trigramSimilarity(a: string, b: string): number {
  const setA = buildTrigrams(a);
  const setB = buildTrigrams(b);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const tri of setA) {
    if (setB.has(tri)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export interface ClusterLeadCandidate {
  id: string;
  tier: number;
  published_at: string;
}

/**
 * Selects the lead item for a cluster: best tier (lowest number) first,
 * then earliest published_at.
 */
export function pickClusterLead<T extends ClusterLeadCandidate>(items: T[]): T | null {
  if (items.length === 0) return null;
  return [...items].sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    const timeDiff = Date.parse(a.published_at) - Date.parse(b.published_at);
    if (!Number.isNaN(timeDiff) && timeDiff !== 0) return timeDiff;
    return a.id.localeCompare(b.id);
  })[0] ?? null;
}

export function findBestMatchingCluster<T extends { id: string; title: string }>(
  title: string,
  candidates: T[],
  threshold: number,
): { match: T; similarity: number } | null {
  let best: { match: T; similarity: number } | null = null;
  for (const candidate of candidates) {
    const sim = trigramSimilarity(title, candidate.title);
    if (sim >= threshold && (!best || sim > best.similarity)) {
      best = { match: candidate, similarity: sim };
    }
  }
  return best;
}
