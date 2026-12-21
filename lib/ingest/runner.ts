import type { SupabaseClient } from "@supabase/supabase-js";
import { loadPipelineConfig, loadSourcesConfig, type PipelineConfig } from "@/lib/config";
import type { AdapterType, SourceConfig, SourceRow } from "@/lib/db/types";
import { getAdapter } from "@/lib/ingest/adapters";
import type { NormalisedItem } from "@/lib/ingest/types";
import { classifyItem } from "@/lib/pipeline/classify";
import { findBestMatchingCluster, pickClusterLead } from "@/lib/pipeline/dedupe";
import { isPaywalledUrl } from "@/lib/pipeline/normalise";
import { computeItemScore } from "@/lib/pipeline/rank";
import { sendAlertEmail } from "@/lib/alerts/email";

export interface IngestionStats {
  sourcesChecked: number;
  sourcesNotModified: number;
  sourcesFailed: number;
  itemsParsed: number;
  itemsInserted: number;
  itemsSkippedDuplicate: number;
  clustersCreated: number;
  clustersMerged: number;
}

export interface IngestionErrorRecord {
  source_id: string;
  message: string;
}

export interface RunIngestionResult {
  runId: string | null;
  stats: IngestionStats;
  errors: IngestionErrorRecord[];
}

export async function syncSourcesFromConfig(
  supabase: SupabaseClient,
  sources: SourceConfig[],
): Promise<Map<string, SourceRow>> {
  const { data: existingRows } = await supabase.from("sources").select("*");
  const existingMap = new Map<string, SourceRow>();
  for (const row of (existingRows ?? []) as SourceRow[]) {
    existingMap.set(row.id, row);
  }

  for (const src of sources) {
    const existing = existingMap.get(src.id);
    if (!existing) {
      const { data: inserted } = await supabase
        .from("sources")
        .insert({
          id: src.id,
          name: src.name,
          adapter: src.adapter,
          url: src.url,
          desk: src.desk,
          region: src.region,
          tier: src.tier,
          enabled: src.enabled,
          allow_scrape: src.allow_scrape,
          terms_note: src.terms_note,
        })
        .select("*")
        .single();
      if (inserted) existingMap.set(src.id, inserted as SourceRow);
    } else {
      const { data: updated } = await supabase
        .from("sources")
        .update({
          name: src.name,
          adapter: src.adapter,
          url: src.url,
          desk: src.desk,
          region: src.region,
          tier: src.tier,
          allow_scrape: src.allow_scrape,
          terms_note: src.terms_note,
        })
        .eq("id", src.id)
        .select("*")
        .single();
      if (updated) existingMap.set(src.id, updated as SourceRow);
    }
  }

  return existingMap;
}

async function assignNewsCluster(
  supabase: SupabaseClient,
  item: NormalisedItem,
  tier: number,
  sourceTierMap: Map<string, number>,
  pipelineConfig: PipelineConfig,
  stats: IngestionStats,
): Promise<{ clusterId: string | null; itemId: string | null }> {
  const windowSince = new Date(
    Date.now() - pipelineConfig.dedupe.window_hours * 60 * 60 * 1000,
  ).toISOString();

  // Check for existing item by canonical_url first
  const { data: existingItem } = await supabase
    .from("items")
    .select("id")
    .eq("canonical_url", item.canonical_url)
    .maybeSingle();

  if (existingItem) {
    stats.itemsSkippedDuplicate++;
    return { clusterId: null, itemId: null };
  }

  let matchedClusterId: string | null = null;
  if (item.kind === "news") {
    const { data: recentNews } = await supabase
      .from("items")
      .select("id, cluster_id, title")
      .eq("kind", "news")
      .gte("published_at", windowSince)
      .limit(400);

    const candidates = ((recentNews ?? []) as Array<{
      id: string;
      cluster_id: string | null;
      title: string;
    }>).filter((c) => Boolean(c.cluster_id));

    const best = findBestMatchingCluster(
      item.title,
      candidates,
      pipelineConfig.dedupe.trigram_threshold,
    );
    if (best?.match.cluster_id) {
      matchedClusterId = best.match.cluster_id;
    }
  }

  if (item.kind === "news" && !matchedClusterId) {
    const { data: newCluster } = await supabase
      .from("clusters")
      .insert({
        first_seen_at: item.published_at,
        source_count: 1,
      })
      .select("id")
      .single();
    if (newCluster) {
      matchedClusterId = (newCluster as { id: string }).id;
      stats.clustersCreated++;
    }
  } else if (matchedClusterId) {
    stats.clustersMerged++;
  }

  const initialScore = computeItemScore(
    {
      id: "new",
      source_id: item.source_id,
      desk: item.desk,
      tier,
      published_at: item.published_at,
      independent_sources: 1,
      topics: item.topics,
    },
    pipelineConfig,
  );

  const { data: insertedItem, error: insertError } = await supabase
    .from("items")
    .insert({
      ...item,
      cluster_id: matchedClusterId,
      score: initialScore,
      status: "live",
    })
    .select("id")
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      stats.itemsSkippedDuplicate++;
      return { clusterId: null, itemId: null };
    }
    throw new Error(insertError.message);
  }

  const insertedId = (insertedItem as { id: string }).id;
  stats.itemsInserted++;

  if (matchedClusterId) {
    const { data: clusterItems } = await supabase
      .from("items")
      .select("id, source_id, published_at")
      .eq("cluster_id", matchedClusterId);

    const rows = (clusterItems ?? []) as Array<{
      id: string;
      source_id: string;
      published_at: string;
    }>;

    const distinctSources = new Set(rows.map((r) => r.source_id)).size;
    const lead = pickClusterLead(
      rows.map((r) => ({
        id: r.id,
        tier: sourceTierMap.get(r.source_id) ?? 4,
        published_at: r.published_at,
      })),
    );

    await supabase
      .from("clusters")
      .update({
        source_count: Math.max(1, distinctSources),
        lead_item_id: lead?.id ?? insertedId,
      })
      .eq("id", matchedClusterId);
  }

  return { clusterId: matchedClusterId, itemId: insertedId };
}

export async function rescoreRecentLiveItems(
  supabase: SupabaseClient,
  sourceTierMap: Map<string, number>,
  pipelineConfig: PipelineConfig,
): Promise<void> {
  const since = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
  const { data: liveItems } = await supabase
    .from("items")
    .select("id, source_id, desk, published_at, topics, cluster_id")
    .eq("status", "live")
    .gte("published_at", since);

  const clusterIds = Array.from(
    new Set(
      ((liveItems ?? []) as Array<{ cluster_id: string | null }>)
        .map((i) => i.cluster_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const clusterSourceCounts = new Map<string, number>();
  if (clusterIds.length > 0) {
    const { data: clustersData } = await supabase
      .from("clusters")
      .select("id, source_count")
      .in("id", clusterIds);
    for (const c of (clustersData ?? []) as Array<{ id: string; source_count: number }>) {
      clusterSourceCounts.set(c.id, c.source_count);
    }
  }

  const nowMs = Date.now();
  for (const row of (liveItems ?? []) as Array<{
    id: string;
    source_id: string;
    desk: NormalisedItem["desk"];
    published_at: string;
    topics: string[];
    cluster_id: string | null;
  }>) {
    const score = computeItemScore(
      {
        id: row.id,
        source_id: row.source_id,
        desk: row.desk,
        tier: sourceTierMap.get(row.source_id) ?? 4,
        published_at: row.published_at,
        independent_sources: row.cluster_id
          ? (clusterSourceCounts.get(row.cluster_id) ?? 1)
          : 1,
        topics: row.topics ?? [],
      },
      pipelineConfig,
      nowMs,
    );
    await supabase.from("items").update({ score }).eq("id", row.id);
  }
}

export async function runIngestion(options: {
  supabase: SupabaseClient;
  jobName: string;
  adapters: AdapterType[];
}): Promise<RunIngestionResult> {
  const { supabase, jobName, adapters } = options;
  const sourceConfigs = loadSourcesConfig();
  const pipelineConfig = loadPipelineConfig();

  const { data: runRow } = await supabase
    .from("runs")
    .insert({ job: jobName, started_at: new Date().toISOString() })
    .select("id")
    .single();
  const runId = (runRow as { id: string } | null)?.id ?? null;

  const stats: IngestionStats = {
    sourcesChecked: 0,
    sourcesNotModified: 0,
    sourcesFailed: 0,
    itemsParsed: 0,
    itemsInserted: 0,
    itemsSkippedDuplicate: 0,
    clustersCreated: 0,
    clustersMerged: 0,
  };
  const errors: IngestionErrorRecord[] = [];
  const repeatedFailures: string[] = [];

  try {
    const sourceMap = await syncSourcesFromConfig(supabase, sourceConfigs);
    const sourceTierMap = new Map<string, number>();
    for (const s of sourceMap.values()) {
      sourceTierMap.set(s.id, s.tier);
    }

    const targets = Array.from(sourceMap.values()).filter(
      (s) => s.enabled && adapters.includes(s.adapter),
    );

    for (const source of targets) {
      stats.sourcesChecked++;
      try {
        const adapter = getAdapter(source.adapter);
        const fetchRes = await adapter.fetch(source, {
          etag: source.etag ?? null,
          lastModified: source.last_modified ?? null,
        });

        if (fetchRes.notModified) {
          stats.sourcesNotModified++;
        }

        const fetchedAt = new Date();
        for (const raw of fetchRes.raw) {
          const parsed = adapter.parse(raw, source);
          if (!parsed) continue;
          stats.itemsParsed++;

          const classified = classifyItem(
            { title: parsed.title, excerpt: parsed.excerpt },
            source,
            pipelineConfig,
          );
          parsed.desk = classified.desk;
          parsed.region = classified.region;
          parsed.topics = Array.from(new Set([...parsed.topics, ...classified.topics]));
          parsed.fetched_at = fetchedAt.toISOString();
          parsed.metadata = {
            ...parsed.metadata,
            paywalled: isPaywalledUrl(parsed.url, pipelineConfig.paywalled_domains),
          };

          await assignNewsCluster(
            supabase,
            parsed,
            source.tier,
            sourceTierMap,
            pipelineConfig,
            stats,
          );
        }

        await supabase
          .from("sources")
          .update({
            etag: fetchRes.state.etag ?? null,
            last_modified: fetchRes.state.lastModified ?? null,
            last_success_at: new Date().toISOString(),
            last_error: null,
            consecutive_failures: 0,
          })
          .eq("id", source.id);
      } catch (err) {
        stats.sourcesFailed++;
        const message = err instanceof Error ? err.message : String(err);
        errors.push({ source_id: source.id, message });
        const nextFailures = (source.consecutive_failures ?? 0) + 1;
        await supabase
          .from("sources")
          .update({
            last_error: message,
            consecutive_failures: nextFailures,
          })
          .eq("id", source.id);
        if (nextFailures >= 3) {
          repeatedFailures.push(`${source.name} (${source.id}): ${message}`);
        }
      }
    }

    await rescoreRecentLiveItems(supabase, sourceTierMap, pipelineConfig);

    if (runId) {
      await supabase
        .from("runs")
        .update({
          finished_at: new Date().toISOString(),
          stats,
          errors,
        })
        .eq("id", runId);
    }

    if (repeatedFailures.length > 0) {
      await sendAlertEmail({
        subject: `${repeatedFailures.length} source(s) failed 3+ consecutive runs`,
        body: `The following sources failed 3 or more times in a row during ${jobName}:\n\n${repeatedFailures.join("\n")}`,
      });
    }

    return { runId, stats, errors };
  } catch (fatalErr) {
    const message = fatalErr instanceof Error ? fatalErr.message : String(fatalErr);
    errors.push({ source_id: "runner", message });
    if (runId) {
      await supabase
        .from("runs")
        .update({
          finished_at: new Date().toISOString(),
          stats,
          errors,
        })
        .eq("id", runId);
    }
    await sendAlertEmail({
      subject: `Ingestion job ${jobName} failed`,
      body: `Job ${jobName} failed fatally:\n\n${message}`,
    });
    throw fatalErr;
  }
}
