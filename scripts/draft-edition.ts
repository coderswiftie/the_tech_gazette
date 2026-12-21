import { loadPipelineConfig } from "@/lib/config";
import { createServiceClient } from "@/lib/db/clients";
import type { ItemRow, SourceRow } from "@/lib/db/types";
import {
  generateStructuredDraft,
  validateDraftAgainstSources,
  type DraftSourceInput,
} from "@/lib/ai/draft";
import { sendAlertEmail } from "@/lib/alerts/email";

async function main() {
  const supabase = createServiceClient();
  const pipelineConfig = loadPipelineConfig();
  const windowSince = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();

  const { data: runRow } = await supabase
    .from("runs")
    .insert({ job: "draft-edition", started_at: new Date().toISOString() })
    .select("id")
    .single();
  const runId = (runRow as { id: string } | null)?.id ?? null;

  const stats = {
    clustersConsidered: 0,
    papersConsidered: 0,
    draftsCreated: 0,
    draftsRejectedByChecks: 0,
    errors: 0,
  };
  const errors: Array<{ target: string; message: string }> = [];

  try {
    const [{ data: sourcesData }, { data: recentItemsData }, { data: existingDraftsData }] =
      await Promise.all([
        supabase.from("sources").select("*"),
        supabase
          .from("items")
          .select("*")
          .eq("status", "live")
          .gte("published_at", windowSince)
          .order("score", { ascending: false })
          .limit(200),
        supabase
          .from("drafts")
          .select("cluster_id, item_id")
          .gte("created_at", new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString()),
      ]);

    const sourceMap = new Map<string, SourceRow>();
    for (const s of (sourcesData ?? []) as SourceRow[]) {
      sourceMap.set(s.id, s);
    }

    const existingClusterDrafts = new Set(
      ((existingDraftsData ?? []) as Array<{ cluster_id: string | null }>)
        .map((d) => d.cluster_id)
        .filter((id): id is string => Boolean(id)),
    );
    const existingItemDrafts = new Set(
      ((existingDraftsData ?? []) as Array<{ item_id: string | null }>)
        .map((d) => d.item_id)
        .filter((id): id is string => Boolean(id)),
    );

    const items = (recentItemsData ?? []) as ItemRow[];

    // 1. Top 10 news clusters
    const clusterItems = new Map<string, ItemRow[]>();
    const clusterMaxScore = new Map<string, number>();
    for (const item of items) {
      if (item.kind !== "news" || !item.cluster_id) continue;
      if (existingClusterDrafts.has(item.cluster_id)) continue;
      const list = clusterItems.get(item.cluster_id) ?? [];
      list.push(item);
      clusterItems.set(item.cluster_id, list);
      const prev = clusterMaxScore.get(item.cluster_id) ?? 0;
      if (item.score > prev) clusterMaxScore.set(item.cluster_id, item.score);
    }

    const topClusters = Array.from(clusterItems.entries())
      .sort((a, b) => (clusterMaxScore.get(b[0]) ?? 0) - (clusterMaxScore.get(a[0]) ?? 0))
      .slice(0, pipelineConfig.drafting.top_clusters);

    for (const [clusterId, group] of topClusters) {
      stats.clustersConsidered++;
      const inputs: DraftSourceInput[] = group.slice(0, 5).map((item) => {
        const src = sourceMap.get(item.source_id);
        return {
          url: item.url,
          canonical_url: item.canonical_url,
          title: item.title,
          excerpt: item.excerpt,
          publisher: src?.name ?? item.source_id,
          tier: src?.tier ?? 4,
          published_at: item.published_at,
          authors: item.authors,
        };
      });

      try {
        const { draft, model } = await generateStructuredDraft("the_5", inputs);
        const check = validateDraftAgainstSources(draft, inputs, {
          minSummaryWords: pipelineConfig.drafting.summary_min_words,
          maxSummaryWords: pipelineConfig.drafting.summary_max_words,
          maxCopyNgramWords: pipelineConfig.drafting.copy_ngram_words,
        });

        if (!check.ok) {
          stats.draftsRejectedByChecks++;
          errors.push({
            target: `cluster:${clusterId}`,
            message: `Rejected by verification gate: ${check.reasons.join("; ")}`,
          });
          continue;
        }

        await supabase.from("drafts").insert({
          cluster_id: clusterId,
          item_id: null,
          type: "the_5",
          headline: draft.headline,
          summary: draft.summary,
          why_it_matters: draft.why_it_matters,
          claims: draft.claims,
          model,
          prompt_version: pipelineConfig.drafting.prompt_version,
          status: "pending",
        });
        stats.draftsCreated++;
      } catch (err) {
        stats.errors++;
        errors.push({
          target: `cluster:${clusterId}`,
          message: err instanceof Error ? err.message : String(err),
        });
      }
    }

    // 2. Top 6 research papers
    const topPapers = items
      .filter((i) => i.kind === "paper" && !existingItemDrafts.has(i.id))
      .slice(0, pipelineConfig.drafting.top_papers);

    for (const paper of topPapers) {
      stats.papersConsidered++;
      const src = sourceMap.get(paper.source_id);
      const inputs: DraftSourceInput[] = [
        {
          url: paper.url,
          canonical_url: paper.canonical_url,
          title: paper.title,
          excerpt: paper.excerpt,
          publisher: src?.name ?? paper.source_id,
          tier: src?.tier ?? 1,
          published_at: paper.published_at,
          authors: paper.authors,
        },
      ];

      try {
        const { draft, model } = await generateStructuredDraft("research", inputs);
        const check = validateDraftAgainstSources(draft, inputs, {
          minSummaryWords: pipelineConfig.drafting.summary_min_words,
          maxSummaryWords: pipelineConfig.drafting.summary_max_words,
          maxCopyNgramWords: pipelineConfig.drafting.copy_ngram_words,
          requireWhyItMatters: false,
        });

        if (!check.ok) {
          stats.draftsRejectedByChecks++;
          errors.push({
            target: `paper:${paper.id}`,
            message: `Rejected by verification gate: ${check.reasons.join("; ")}`,
          });
          continue;
        }

        await supabase.from("drafts").insert({
          cluster_id: null,
          item_id: paper.id,
          type: "research",
          headline: draft.headline,
          summary: draft.summary,
          why_it_matters: draft.why_it_matters,
          claims: draft.claims,
          model,
          prompt_version: pipelineConfig.drafting.prompt_version,
          status: "pending",
        });
        stats.draftsCreated++;
      } catch (err) {
        stats.errors++;
        errors.push({
          target: `paper:${paper.id}`,
          message: err instanceof Error ? err.message : String(err),
        });
      }
    }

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

    console.log("Draft edition finished:", JSON.stringify({ stats, errors }, null, 2));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await sendAlertEmail({
      subject: "Daily draft generation failed",
      body: `scripts/draft-edition.ts failed:\n\n${message}`,
    });
    throw err;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
