"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEditor } from "@/lib/auth/admin";
import { parseCsvRecords } from "@/lib/csv";
import { createServiceClient } from "@/lib/db/clients";
import {
  CommunityStatusSchema,
  OpportunityCategorySchema,
  OpportunityCompensationSchema,
  OpportunityStatusSchema,
  OpportunityWorkModeSchema,
  RegionSchema,
} from "@/lib/db/types";

function revalidatePublicRoutes(editionDate?: string) {
  revalidatePath("/");
  revalidatePath("/communities");
  revalidatePath("/about/sources");
  revalidatePath("/feed.xml");
  revalidatePath("/admin");
  if (editionDate) {
    revalidatePath(`/day/${editionDate}`);
  }
}

export async function reviewDraftAction(formData: FormData) {
  const editor = await requireEditor();
  const schema = z.object({
    draftId: z.string().uuid(),
    headline: z.string().min(3),
    summary: z.string().min(10),
    whyItMatters: z.string().default(""),
    decision: z.enum(["approved", "rejected", "pending"]),
  });

  const parsed = schema.parse({
    draftId: formData.get("draftId"),
    headline: formData.get("headline"),
    summary: formData.get("summary"),
    whyItMatters: formData.get("whyItMatters") ?? "",
    decision: formData.get("decision"),
  });

  const supabase = createServiceClient();
  const { error } = await supabase
    .from("drafts")
    .update({
      headline: parsed.headline.trim(),
      summary: parsed.summary.trim(),
      why_it_matters: parsed.whyItMatters.trim(),
      status: parsed.decision,
      reviewed_by: editor.email,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", parsed.draftId);

  if (error) throw new Error(error.message);
  revalidatePublicRoutes();
}

export async function publishEditionAction(formData: FormData) {
  await requireEditor();
  const schema = z.object({
    editionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    draftIds: z.array(z.string().uuid()).min(1).max(5),
    publishNow: z.boolean(),
  });

  const rawIds = formData
    .getAll("draftIds")
    .map((v) => String(v).trim())
    .filter(Boolean);

  const parsed = schema.parse({
    editionDate: formData.get("editionDate"),
    draftIds: rawIds,
    publishNow: formData.get("publishNow") === "true",
  });

  const supabase = createServiceClient();
  const { data: approvedDrafts } = await supabase
    .from("drafts")
    .select("id")
    .in("id", parsed.draftIds)
    .eq("status", "approved");

  const approvedSet = new Set((approvedDrafts ?? []).map((d: { id: string }) => d.id));
  for (const id of parsed.draftIds) {
    if (!approvedSet.has(id)) {
      throw new Error(`Draft ${id} must be approved before adding to an edition.`);
    }
  }

  const nowIso = new Date().toISOString();
  await supabase.from("editions").upsert(
    {
      date: parsed.editionDate,
      status: parsed.publishNow ? "published" : "draft",
      published_at: parsed.publishNow ? nowIso : null,
    },
    { onConflict: "date" },
  );

  await supabase.from("edition_entries").delete().eq("edition_date", parsed.editionDate);
  const rows = parsed.draftIds.map((draftId, index) => ({
    edition_date: parsed.editionDate,
    draft_id: draftId,
    position: index + 1,
  }));
  const { error } = await supabase.from("edition_entries").insert(rows);
  if (error) throw new Error(error.message);

  if (parsed.publishNow) {
    const { data: spotlight } = await supabase
      .from("communities")
      .select("id")
      .eq("status", "approved")
      .order("last_featured_on", { ascending: true, nullsFirst: true })
      .limit(3);

    const ids = (spotlight ?? []).map((c: { id: string }) => c.id);
    if (ids.length > 0) {
      await supabase
        .from("communities")
        .update({ last_featured_on: parsed.editionDate })
        .in("id", ids);
    }
  }

  revalidatePublicRoutes(parsed.editionDate);
}

export async function addDeepLinkAction(formData: FormData) {
  await requireEditor();
  const schema = z.object({
    draftId: z.string().uuid(),
    url: z.string().url(),
    title: z.string().min(1),
    publisher: z.string().min(1),
    publishedAt: z.string().optional(),
    paywalled: z.boolean(),
    position: z.coerce.number().int().min(1).max(4),
  });

  const parsed = schema.parse({
    draftId: formData.get("draftId"),
    url: formData.get("url"),
    title: formData.get("title"),
    publisher: formData.get("publisher"),
    publishedAt: formData.get("publishedAt") || undefined,
    paywalled: formData.get("paywalled") === "on",
    position: formData.get("position") || 1,
  });

  const supabase = createServiceClient();
  const { error } = await supabase.from("deep_links").insert({
    draft_id: parsed.draftId,
    url: parsed.url.trim(),
    title: parsed.title.trim(),
    publisher: parsed.publisher.trim(),
    published_at: parsed.publishedAt ? new Date(parsed.publishedAt).toISOString() : null,
    paywalled: parsed.paywalled,
    position: parsed.position,
  });
  if (error) throw new Error(error.message);
  revalidatePublicRoutes();
}

export async function saveOpportunityAction(formData: FormData) {
  await requireEditor();
  const schema = z.object({
    title: z.string().min(2),
    organisation: z.string().min(1),
    category: OpportunityCategorySchema,
    field: z.string().min(1),
    locationText: z.string().default(""),
    region: RegionSchema,
    workMode: OpportunityWorkModeSchema.default("unknown"),
    eligibilityRaw: z.string().default(""),
    compensation: OpportunityCompensationSchema.default("undisclosed"),
    deadlineRaw: z.string().default(""),
    officialUrl: z.string().url(),
    status: OpportunityStatusSchema.default("open"),
  });

  const parsed = schema.parse({
    title: formData.get("title"),
    organisation: formData.get("organisation"),
    category: formData.get("category"),
    field: formData.get("field"),
    locationText: formData.get("locationText") ?? "",
    region: formData.get("region") ?? "global",
    workMode: formData.get("workMode") || "unknown",
    eligibilityRaw: formData.get("eligibility") ?? "",
    compensation: formData.get("compensation") || "undisclosed",
    deadlineRaw: formData.get("deadline") ?? "",
    officialUrl: formData.get("officialUrl"),
    status: formData.get("status") || "open",
  });

  const deadline = parsed.deadlineRaw.trim()
    ? new Date(parsed.deadlineRaw.trim()).toISOString()
    : null;
  const eligibility = parsed.eligibilityRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const supabase = createServiceClient();
  const { error } = await supabase.from("opportunities").upsert(
    {
      title: parsed.title.trim(),
      organisation: parsed.organisation.trim(),
      category: parsed.category,
      field: parsed.field.trim(),
      location_text: parsed.locationText.trim(),
      region: parsed.region,
      work_mode: parsed.workMode,
      eligibility,
      compensation: parsed.compensation,
      deadline,
      official_url: parsed.officialUrl.trim(),
      last_verified_at: new Date().toISOString(),
      needs_recheck: false,
      status: parsed.status,
    },
    { onConflict: "official_url" },
  );
  if (error) throw new Error(error.message);
  revalidatePublicRoutes();
}

export async function importOpportunitiesCsvAction(formData: FormData) {
  await requireEditor();
  const csvText = String(formData.get("csv") ?? "");
  const rows = parseCsvRecords(csvText);
  if (rows.length === 0) throw new Error("No valid CSV rows found.");

  const supabase = createServiceClient();
  const nowIso = new Date().toISOString();

  for (const row of rows) {
    const title = row.title?.trim();
    const organisation = row.organisation?.trim() || row.organization?.trim();
    const officialUrl = z.string().url().parse(row.official_url?.trim());
    if (!title || !organisation) {
      throw new Error(`Missing title or organisation for ${officialUrl}`);
    }

    const workMode = OpportunityWorkModeSchema.safeParse(row.work_mode?.trim()).data ?? "unknown";
    const compensation =
      OpportunityCompensationSchema.safeParse(row.compensation?.trim()).data ?? "undisclosed";
    const category =
      OpportunityCategorySchema.safeParse(row.category?.trim()).data ?? "other";
    const region = RegionSchema.safeParse(row.region?.trim()).data ?? "global";
    const status = OpportunityStatusSchema.safeParse(row.status?.trim()).data ?? "open";
    const deadline = row.deadline?.trim() ? new Date(row.deadline.trim()).toISOString() : null;
    const eligibility = (row.eligibility ?? "")
      .split(/[;|]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const { error } = await supabase.from("opportunities").upsert(
      {
        title,
        organisation,
        category,
        field: row.field?.trim() || "Technology",
        location_text: row.location_text?.trim() || "",
        region,
        work_mode: workMode,
        eligibility,
        compensation,
        deadline,
        official_url: officialUrl,
        last_verified_at: nowIso,
        needs_recheck: false,
        status,
      },
      { onConflict: "official_url" },
    );
    if (error) throw new Error(error.message);
  }
  revalidatePublicRoutes();
}

export async function updateOpportunityStatusAction(formData: FormData) {
  await requireEditor();
  const id = z.string().uuid().parse(formData.get("id"));
  const status = OpportunityStatusSchema.parse(formData.get("status"));
  const supabase = createServiceClient();
  const { error } = await supabase
    .from("opportunities")
    .update({ status, last_verified_at: new Date().toISOString(), needs_recheck: false })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePublicRoutes();
}

export async function saveCommunityAction(formData: FormData) {
  await requireEditor();
  const schema = z.object({
    name: z.string().min(2),
    type: z.string().min(1),
    focusRaw: z.string().min(1),
    city: z.string().default(""),
    region: RegionSchema,
    isOnline: z.boolean(),
    eligibility: z.string().default(""),
    howToJoin: z.string().default(""),
    officialUrl: z.string().url(),
    status: CommunityStatusSchema.default("approved"),
  });

  const parsed = schema.parse({
    name: formData.get("name"),
    type: formData.get("type"),
    focusRaw: formData.get("focus"),
    city: formData.get("city") ?? "",
    region: formData.get("region") ?? "global",
    isOnline: formData.get("isOnline") === "on",
    eligibility: formData.get("eligibility") ?? "",
    howToJoin: formData.get("howToJoin") ?? "",
    officialUrl: formData.get("officialUrl"),
    status: formData.get("status") || "approved",
  });

  const focus = parsed.focusRaw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const supabase = createServiceClient();
  const { error } = await supabase.from("communities").upsert(
    {
      name: parsed.name.trim(),
      type: parsed.type.trim(),
      focus,
      city: parsed.city.trim(),
      region: parsed.region,
      is_online: parsed.isOnline,
      eligibility: parsed.eligibility.trim(),
      how_to_join: parsed.howToJoin.trim(),
      official_url: parsed.officialUrl.trim(),
      last_checked_at: new Date().toISOString(),
      needs_recheck: false,
      status: parsed.status,
    },
    { onConflict: "official_url" },
  );
  if (error) throw new Error(error.message);
  revalidatePublicRoutes();
}

export async function importCommunitiesCsvAction(formData: FormData) {
  await requireEditor();
  const csvText = String(formData.get("csv") ?? "");
  const rows = parseCsvRecords(csvText);
  if (rows.length === 0) throw new Error("No valid CSV rows found.");

  const supabase = createServiceClient();
  const nowIso = new Date().toISOString();

  for (const row of rows) {
    const name = row.name?.trim();
    const officialUrl = z.string().url().parse(row.official_url?.trim());
    if (!name) throw new Error(`Missing community name for ${officialUrl}`);

    const focus = (row.focus ?? "")
      .split(/[;|]/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const region = RegionSchema.safeParse(row.region?.trim()).data ?? "global";
    const status = CommunityStatusSchema.safeParse(row.status?.trim()).data ?? "pending";

    const { error } = await supabase.from("communities").upsert(
      {
        name,
        type: row.type?.trim() || "Campus club",
        focus: focus.length > 0 ? focus : ["computing"],
        city: row.city?.trim() || "",
        region,
        is_online: row.is_online?.trim().toLowerCase() === "true",
        eligibility: row.eligibility?.trim() || "",
        how_to_join: row.how_to_join?.trim() || "",
        official_url: officialUrl,
        last_checked_at: nowIso,
        needs_recheck: false,
        status,
      },
      { onConflict: "official_url" },
    );
    if (error) throw new Error(error.message);
  }
  revalidatePublicRoutes();
}

export async function updateCommunityStatusAction(formData: FormData) {
  await requireEditor();
  const id = z.string().uuid().parse(formData.get("id"));
  const status = CommunityStatusSchema.parse(formData.get("status"));
  const supabase = createServiceClient();
  const { error } = await supabase
    .from("communities")
    .update({ status, last_checked_at: new Date().toISOString(), needs_recheck: false })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePublicRoutes();
}

export async function toggleWireItemStatusAction(formData: FormData) {
  await requireEditor();
  const itemId = z.string().uuid().parse(formData.get("itemId"));
  const status = z.enum(["live", "hidden"]).parse(formData.get("status"));
  const supabase = createServiceClient();
  const { error } = await supabase.from("items").update({ status }).eq("id", itemId);
  if (error) throw new Error(error.message);
  revalidatePublicRoutes();
}

export async function addCorrectionAction(formData: FormData) {
  await requireEditor();
  const draftId = z.string().uuid().parse(formData.get("draftId"));
  const note = z.string().min(5).parse(formData.get("note"));
  const supabase = createServiceClient();
  const { error } = await supabase.from("corrections").insert({
    draft_id: draftId,
    note: note.trim(),
    corrected_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  revalidatePublicRoutes();
}

export async function toggleSourceEnabledAction(formData: FormData) {
  await requireEditor();
  const sourceId = z.string().min(1).parse(formData.get("sourceId"));
  const enabled = formData.get("enabled") === "true";
  const supabase = createServiceClient();
  const { error } = await supabase
    .from("sources")
    .update({ enabled })
    .eq("id", sourceId);
  if (error) throw new Error(error.message);
  revalidatePublicRoutes();
}
