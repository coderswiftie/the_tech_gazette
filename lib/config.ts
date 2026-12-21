import { readFileSync } from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { SourceConfigSchema, type SourceConfig } from "./db/types";

const SourcesFileSchema = z.object({
  sources: z.array(SourceConfigSchema),
});

export const PipelineConfigSchema = z.object({
  dedupe: z.object({
    trigram_threshold: z.number().min(0).max(1),
    window_hours: z.number().positive(),
  }),
  ranking: z.object({
    weights: z.object({
      recency: z.number(),
      independent_sources: z.number(),
      tier_weight: z.number(),
      topic_relevance: z.number(),
    }),
    recency_half_life_hours: z.number().positive(),
    max_independent_sources_cap: z.number().int().positive(),
    max_per_publisher_desk: z.number().int().positive(),
    max_per_publisher_the_5: z.number().int().positive(),
  }),
  drafting: z.object({
    top_clusters: z.number().int().positive(),
    top_papers: z.number().int().positive(),
    summary_min_words: z.number().int().positive(),
    summary_max_words: z.number().int().positive(),
    copy_ngram_words: z.number().int().positive(),
    prompt_version: z.string().min(1),
  }),
  paywalled_domains: z.array(z.string()),
  india_entities: z.array(z.string()),
  topics: z.record(
    z.string(),
    z.object({
      keywords: z.array(z.string()),
      desk_override: z
        .enum(["world", "frontiers", "lab", "economy", "workshop", "build"])
        .optional(),
    }),
  ),
});
export type PipelineConfig = z.infer<typeof PipelineConfigSchema>;

export const CommunitySeedEntrySchema = z.object({
  name: z.string().min(1),
  type: z.string().min(1),
  focus: z.array(z.string().min(1)).min(1),
  city: z.string().default(""),
  region: z.enum(["global", "india"]).default("global"),
  is_online: z.boolean().default(false),
  eligibility: z.string().min(1),
  how_to_join: z.string().min(1),
  official_url: z.string().url(),
  last_checked_at: z.string().nullable(),
  status: z.enum(["pending", "approved", "inactive"]).default("pending"),
});
export type CommunitySeedEntry = z.infer<typeof CommunitySeedEntrySchema>;

const CommunitiesFileSchema = z.object({
  communities: z.array(CommunitySeedEntrySchema),
});

function resolveConfigPath(filename: string): string {
  return path.join(process.cwd(), "config", filename);
}

export function loadSourcesConfig(
  customPath?: string,
): SourceConfig[] {
  const filePath = customPath ?? resolveConfigPath("sources.yaml");
  const raw = readFileSync(/*turbopackIgnore: true*/ filePath, "utf8");
  const parsed = SourcesFileSchema.parse(parseYaml(raw));
  return parsed.sources;
}

export function loadPipelineConfig(
  customPath?: string,
): PipelineConfig {
  const filePath = customPath ?? resolveConfigPath("pipeline.yaml");
  const raw = readFileSync(/*turbopackIgnore: true*/ filePath, "utf8");
  return PipelineConfigSchema.parse(parseYaml(raw));
}

export function loadCommunitiesSeed(
  customPath?: string,
): CommunitySeedEntry[] {
  const filePath = customPath ?? resolveConfigPath("communities.yaml");
  const raw = readFileSync(/*turbopackIgnore: true*/ filePath, "utf8");
  const parsed = CommunitiesFileSchema.parse(parseYaml(raw));
  return parsed.communities;
}
