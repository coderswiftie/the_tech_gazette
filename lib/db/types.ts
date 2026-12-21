import { z } from "zod";

export const DeskSchema = z.enum([
  "world",
  "frontiers",
  "lab",
  "economy",
  "workshop",
  "build",
]);
export type Desk = z.infer<typeof DeskSchema>;

export const WIRE_DESKS: Array<{ id: Exclude<Desk, "build">; label: string }> = [
  { id: "world", label: "The World" },
  { id: "frontiers", label: "Frontiers" },
  { id: "lab", label: "The Lab" },
  { id: "economy", label: "The Economy" },
  { id: "workshop", label: "The Workshop" },
];

export const RegionSchema = z.enum(["global", "india"]);
export type Region = z.infer<typeof RegionSchema>;

export const AdapterTypeSchema = z.enum(["rss", "arxiv", "hackernews", "github"]);
export type AdapterType = z.infer<typeof AdapterTypeSchema>;

export const ItemKindSchema = z.enum(["news", "paper", "project"]);
export type ItemKind = z.infer<typeof ItemKindSchema>;

export const SourceConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  adapter: AdapterTypeSchema,
  url: z.string().url(),
  desk: DeskSchema,
  region: RegionSchema,
  tier: z.number().int().min(1).max(4),
  enabled: z.boolean(),
  allow_scrape: z.boolean(),
  terms_note: z.string().default(""),
});
export type SourceConfig = z.infer<typeof SourceConfigSchema>;

export const SourceRowSchema = SourceConfigSchema.extend({
  etag: z.string().nullable().optional(),
  last_modified: z.string().nullable().optional(),
  last_success_at: z.string().nullable().optional(),
  last_error: z.string().nullable().optional(),
  consecutive_failures: z.number().int().min(0).default(0),
});
export type SourceRow = z.infer<typeof SourceRowSchema>;

export const ClaimSchema = z.object({
  text: z.string().min(1),
  source_url: z.string().url(),
  status: z.enum(["verified_primary", "reported", "speculative"]),
});
export type Claim = z.infer<typeof ClaimSchema>;

export const ItemRowSchema = z.object({
  id: z.string().uuid(),
  source_id: z.string(),
  kind: ItemKindSchema,
  url: z.string().url(),
  canonical_url: z.string().url(),
  title: z.string(),
  excerpt: z.string(),
  authors: z.array(z.string()),
  published_at: z.string(),
  fetched_at: z.string(),
  desk: DeskSchema,
  region: RegionSchema,
  topics: z.array(z.string()),
  cluster_id: z.string().uuid().nullable(),
  score: z.union([z.number(), z.string()]).transform((v) => Number(v)),
  status: z.enum(["live", "hidden"]),
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
});
export type ItemRow = z.infer<typeof ItemRowSchema>;

export const ClusterRowSchema = z.object({
  id: z.string().uuid(),
  lead_item_id: z.string().uuid().nullable(),
  first_seen_at: z.string(),
  source_count: z.number().int().min(1),
});
export type ClusterRow = z.infer<typeof ClusterRowSchema>;

export const DraftRowSchema = z.object({
  id: z.string().uuid(),
  cluster_id: z.string().uuid().nullable(),
  item_id: z.string().uuid().nullable(),
  type: z.enum(["the_5", "research"]),
  headline: z.string(),
  summary: z.string(),
  why_it_matters: z.string(),
  claims: z.array(ClaimSchema),
  model: z.string(),
  prompt_version: z.string(),
  status: z.enum(["pending", "approved", "rejected"]),
  reviewed_by: z.string().nullable(),
  reviewed_at: z.string().nullable(),
  created_at: z.string().optional(),
});
export type DraftRow = z.infer<typeof DraftRowSchema>;

export const EditionRowSchema = z.object({
  date: z.string(),
  status: z.enum(["draft", "published"]),
  published_at: z.string().nullable(),
});
export type EditionRow = z.infer<typeof EditionRowSchema>;

export const OpportunityWorkModeSchema = z.enum(["remote", "hybrid", "onsite", "unknown"]);
export const OpportunityCompensationSchema = z.enum(["paid", "funded", "unpaid", "undisclosed"]);
export const OpportunityCategorySchema = z.enum([
  "hackathon",
  "scholarship",
  "grant",
  "conference",
  "fellowship",
  "other",
]);
export const OpportunityStatusSchema = z.enum(["pending", "open", "closed", "rejected"]);

export const OpportunityRowSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  organisation: z.string(),
  category: OpportunityCategorySchema,
  field: z.string(),
  location_text: z.string(),
  region: RegionSchema,
  work_mode: OpportunityWorkModeSchema,
  eligibility: z.array(z.string()),
  compensation: OpportunityCompensationSchema,
  deadline: z.string().nullable(),
  official_url: z.string().url(),
  first_seen_at: z.string(),
  last_verified_at: z.string(),
  needs_recheck: z.boolean().optional().default(false),
  status: OpportunityStatusSchema,
});
export type OpportunityRow = z.infer<typeof OpportunityRowSchema>;

export const CommunityStatusSchema = z.enum(["pending", "approved", "inactive"]);
export const CommunityRowSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  type: z.string(),
  focus: z.array(z.string()),
  city: z.string(),
  region: RegionSchema,
  is_online: z.boolean(),
  eligibility: z.string(),
  how_to_join: z.string(),
  official_url: z.string().url(),
  last_checked_at: z.string().nullable(),
  last_featured_on: z.string().nullable(),
  needs_recheck: z.boolean().optional().default(false),
  status: CommunityStatusSchema,
});
export type CommunityRow = z.infer<typeof CommunityRowSchema>;

export const DeepLinkRowSchema = z.object({
  id: z.string().uuid(),
  draft_id: z.string().uuid(),
  url: z.string().url(),
  title: z.string(),
  publisher: z.string(),
  published_at: z.string().nullable(),
  paywalled: z.boolean(),
  position: z.number().int().min(1).max(4),
});
export type DeepLinkRow = z.infer<typeof DeepLinkRowSchema>;

export const CorrectionRowSchema = z.object({
  id: z.string().uuid(),
  draft_id: z.string().uuid(),
  note: z.string(),
  corrected_at: z.string(),
});
export type CorrectionRow = z.infer<typeof CorrectionRowSchema>;

export const RunRowSchema = z.object({
  id: z.string().uuid(),
  job: z.string(),
  started_at: z.string(),
  finished_at: z.string().nullable(),
  stats: z.record(z.string(), z.unknown()),
  errors: z.array(z.unknown()),
});
export type RunRow = z.infer<typeof RunRowSchema>;
