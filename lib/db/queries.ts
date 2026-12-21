import { createPublicClient, getSupabaseConfig } from "./clients";
import type {
  CommunityRow,
  CorrectionRow,
  DeepLinkRow,
  Desk,
  DraftRow,
  EditionRow,
  ItemRow,
  OpportunityRow,
  SourceRow,
} from "./types";

export interface DeeperSourceLink {
  id: string;
  url: string;
  title: string;
  publisher: string;
  published_at: string | null;
  paywalled: boolean;
  is_primary: boolean;
}

export interface PublishedLeadStory {
  position: number;
  draft: DraftRow;
  clusterSourceCount: number;
  deeperLinks: DeeperSourceLink[];
  corrections: CorrectionRow[];
}

export interface WireStory {
  item: ItemRow;
  sourceName: string;
  paywalled: boolean;
  deeperLinks: DeeperSourceLink[];
}

export interface ResearchEntry {
  item: ItemRow;
  sourceName: string;
  approvedNote: string | null;
}

export interface TodayViewData {
  configured: boolean;
  requestedDate: string;
  editionDate: string | null;
  editionPublishedAt: string | null;
  isTodayApproved: boolean;
  lastUpdatedAt: string | null;
  the5: PublishedLeadStory[];
  wire: Record<Exclude<Desk, "build">, WireStory[]>;
  research: ResearchEntry[];
  opportunities: OpportunityRow[];
  communities: CommunityRow[];
  buildList: Array<{ item: ItemRow; sourceName: string }>;
}

const EMPTY_WIRE: Record<Exclude<Desk, "build">, WireStory[]> = {
  world: [],
  frontiers: [],
  lab: [],
  economy: [],
  workshop: [],
};

function emptyTodayData(requestedDate: string, configured: boolean): TodayViewData {
  return {
    configured,
    requestedDate,
    editionDate: null,
    editionPublishedAt: null,
    isTodayApproved: false,
    lastUpdatedAt: null,
    the5: [],
    wire: {
      world: [],
      frontiers: [],
      lab: [],
      economy: [],
      workshop: [],
    },
    research: [],
    opportunities: [],
    communities: [],
    buildList: [],
  };
}

export async function getEditionViewData(
  requestedDate: string,
  options?: { exactDateOnly?: boolean },
): Promise<TodayViewData> {
  if (!getSupabaseConfig()) {
    return emptyTodayData(requestedDate, false);
  }

  const supabase = createPublicClient();

  const { data: sourcesData } = await supabase
    .from("sources")
    .select("id, name, tier, last_success_at, enabled")
    .eq("enabled", true);

  const sourceMap = new Map<string, { name: string; tier: number; last_success_at: string | null }>();
  let lastUpdatedAt: string | null = null;
  for (const s of (sourcesData ?? []) as Array<{
    id: string;
    name: string;
    tier: number;
    last_success_at: string | null;
  }>) {
    sourceMap.set(s.id, s);
    if (s.last_success_at && (!lastUpdatedAt || s.last_success_at > lastUpdatedAt)) {
      lastUpdatedAt = s.last_success_at;
    }
  }

  // Edition lookup: exact date or latest published edition <= requestedDate
  let edition: EditionRow | null = null;
  if (options?.exactDateOnly) {
    const { data } = await supabase
      .from("editions")
      .select("date, status, published_at")
      .eq("date", requestedDate)
      .eq("status", "published")
      .maybeSingle();
    edition = (data as EditionRow | null) ?? null;
  } else {
    const { data } = await supabase
      .from("editions")
      .select("date, status, published_at")
      .eq("status", "published")
      .lte("date", requestedDate)
      .order("date", { ascending: false })
      .limit(1)
      .maybeSingle();
    edition = (data as EditionRow | null) ?? null;
  }

  const the5: PublishedLeadStory[] = [];
  if (edition) {
    const { data: entriesData } = await supabase
      .from("edition_entries")
      .select("position, draft_id")
      .eq("edition_date", edition.date)
      .order("position", { ascending: true });

    const entries = (entriesData ?? []) as Array<{ position: number; draft_id: string }>;
    const draftIds = entries.map((e) => e.draft_id);

    if (draftIds.length > 0) {
      const [{ data: draftsData }, { data: deepLinksData }, { data: correctionsData }] =
        await Promise.all([
          supabase
            .from("drafts")
            .select("*")
            .in("id", draftIds)
            .eq("status", "approved"),
          supabase
            .from("deep_links")
            .select("*")
            .in("draft_id", draftIds)
            .order("position", { ascending: true }),
          supabase
            .from("corrections")
            .select("*")
            .in("draft_id", draftIds)
            .order("corrected_at", { ascending: descOrAsc(true) }),
        ]);

      const draftsById = new Map<string, DraftRow>();
      for (const d of (draftsData ?? []) as DraftRow[]) {
        draftsById.set(d.id, d);
      }

      const clusterIds = Array.from(
        new Set(
          Array.from(draftsById.values())
            .map((d) => d.cluster_id)
            .filter((c): c is string => Boolean(c)),
        ),
      );

      const clusterItemsByCluster = new Map<string, ItemRow[]>();
      if (clusterIds.length > 0) {
        const { data: clusterItemsData } = await supabase
          .from("items")
          .select("*")
          .in("cluster_id", clusterIds)
          .eq("status", "live");
        for (const item of (clusterItemsData ?? []) as ItemRow[]) {
          if (!item.cluster_id) continue;
          const list = clusterItemsByCluster.get(item.cluster_id) ?? [];
          list.push(item);
          clusterItemsByCluster.set(item.cluster_id, list);
        }
      }

      const editorLinksByDraft = new Map<string, DeepLinkRow[]>();
      for (const dl of (deepLinksData ?? []) as DeepLinkRow[]) {
        const list = editorLinksByDraft.get(dl.draft_id) ?? [];
        list.push(dl);
        editorLinksByDraft.set(dl.draft_id, list);
      }

      const correctionsByDraft = new Map<string, CorrectionRow[]>();
      for (const c of (correctionsData ?? []) as CorrectionRow[]) {
        const list = correctionsByDraft.get(c.draft_id) ?? [];
        list.push(c);
        correctionsByDraft.set(c.draft_id, list);
      }

      for (const entry of entries) {
        const draft = draftsById.get(entry.draft_id);
        if (!draft) continue;

        const clusterItems = draft.cluster_id
          ? (clusterItemsByCluster.get(draft.cluster_id) ?? [])
          : [];

        // Sort cluster items: primary sources (tier 1) first, then tier, then earliest
        const sortedCluster = [...clusterItems].sort((a, b) => {
          const tierA = sourceMap.get(a.source_id)?.tier ?? 4;
          const tierB = sourceMap.get(b.source_id)?.tier ?? 4;
          if (tierA !== tierB) return tierA - tierB;
          return a.published_at.localeCompare(b.published_at);
        });

        const autoLinks: DeeperSourceLink[] = sortedCluster.map((item) => {
          const src = sourceMap.get(item.source_id);
          return {
            id: item.id,
            url: item.url,
            title: item.title,
            publisher: src?.name ?? item.source_id,
            published_at: item.published_at,
            paywalled: Boolean((item.metadata as Record<string, unknown> | undefined)?.paywalled),
            is_primary: (src?.tier ?? 4) === 1,
          };
        });

        const manualLinks: DeeperSourceLink[] = (editorLinksByDraft.get(draft.id) ?? []).map(
          (dl) => ({
            id: dl.id,
            url: dl.url,
            title: dl.title,
            publisher: dl.publisher,
            published_at: dl.published_at,
            paywalled: dl.paywalled,
            is_primary: false,
          }),
        );

        const seenUrls = new Set<string>();
        const deeperLinks: DeeperSourceLink[] = [];
        for (const link of [...autoLinks, ...manualLinks]) {
          if (seenUrls.has(link.url)) continue;
          seenUrls.add(link.url);
          deeperLinks.push(link);
          if (deeperLinks.length >= 4) break;
        }

        the5.push({
          position: entry.position,
          draft,
          clusterSourceCount: Math.max(1, sortedCluster.length),
          deeperLinks,
          corrections: correctionsByDraft.get(draft.id) ?? [],
        });
      }
    }
  }

  // Live Wire + Research + Opportunities + Communities + Build list
  const [{ data: liveItemsData }, { data: researchDraftsData }, { data: oppsData }, { data: commData }] =
    await Promise.all([
      supabase
        .from("items")
        .select("*")
        .eq("status", "live")
        .order("score", { ascending: false })
        .order("published_at", { ascending: false })
        .limit(180),
      supabase
        .from("drafts")
        .select("*")
        .eq("type", "research")
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(8),
      supabase
        .from("opportunities")
        .select("*")
        .eq("status", "open")
        .order("deadline", { ascending: true, nullsFirst: false })
        .order("first_seen_at", { ascending: false })
        .limit(8),
      supabase
        .from("communities")
        .select("*")
        .eq("status", "approved")
        .order("last_featured_on", { ascending: true, nullsFirst: true })
        .order("name", { ascending: true })
        .limit(3),
    ]);

  const liveItems = (liveItemsData ?? []) as ItemRow[];
  const wire: Record<Exclude<Desk, "build">, WireStory[]> = {
    world: [],
    frontiers: [],
    lab: [],
    economy: [],
    workshop: [],
  };

  const clusterPeers = new Map<string, ItemRow[]>();
  for (const item of liveItems) {
    if (item.kind === "news" && item.cluster_id) {
      const list = clusterPeers.get(item.cluster_id) ?? [];
      list.push(item);
      clusterPeers.set(item.cluster_id, list);
    }
  }

  const seenClusterInDesk = new Set<string>();
  for (const item of liveItems) {
    if (item.kind !== "news" || item.desk === "build") continue;
    if (item.cluster_id) {
      const key = `${item.desk}:${item.cluster_id}`;
      if (seenClusterInDesk.has(key)) continue;
      seenClusterInDesk.add(key);
    }
    const peers = item.cluster_id ? (clusterPeers.get(item.cluster_id) ?? [item]) : [item];
    const deeperLinks: DeeperSourceLink[] =
      peers.length > 1
        ? peers
            .filter((p) => p.id !== item.id)
            .slice(0, 4)
            .map((p) => {
              const src = sourceMap.get(p.source_id);
              return {
                id: p.id,
                url: p.url,
                title: p.title,
                publisher: src?.name ?? p.source_id,
                published_at: p.published_at,
                paywalled: Boolean((p.metadata as Record<string, unknown> | undefined)?.paywalled),
                is_primary: (src?.tier ?? 4) === 1,
              };
            })
        : [];

    if (wire[item.desk].length < 8) {
      wire[item.desk].push({
        item,
        sourceName: sourceMap.get(item.source_id)?.name ?? item.source_id,
        paywalled: Boolean((item.metadata as Record<string, unknown> | undefined)?.paywalled),
        deeperLinks,
      });
    }
  }

  // Research: up to 4 papers, attaching approved plain-language note if one exists
  const approvedNotesByItem = new Map<string, string>();
  for (const d of (researchDraftsData ?? []) as DraftRow[]) {
    if (d.item_id && !approvedNotesByItem.has(d.item_id)) {
      approvedNotesByItem.set(d.item_id, d.summary);
    }
  }
  const research: ResearchEntry[] = liveItems
    .filter((i) => i.kind === "paper")
    .slice(0, 4)
    .map((item) => ({
      item,
      sourceName: sourceMap.get(item.source_id)?.name ?? item.source_id,
      approvedNote: approvedNotesByItem.get(item.id) ?? null,
    }));

  const buildList = liveItems
    .filter((i) => i.kind === "project")
    .slice(0, 5)
    .map((item) => ({
      item,
      sourceName: sourceMap.get(item.source_id)?.name ?? item.source_id,
    }));

  return {
    configured: true,
    requestedDate,
    editionDate: edition?.date ?? null,
    editionPublishedAt: edition?.published_at ?? null,
    isTodayApproved: Boolean(edition && edition.date === requestedDate),
    lastUpdatedAt,
    the5,
    wire: { ...EMPTY_WIRE, ...wire },
    research,
    opportunities: (oppsData ?? []) as OpportunityRow[],
    communities: (commData ?? []) as CommunityRow[],
    buildList,
  };
}

function descOrAsc(asc: boolean): boolean {
  return asc;
}

export async function listPublishedEditions(limit = 60): Promise<EditionRow[]> {
  if (!getSupabaseConfig()) return [];
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("editions")
    .select("date, status, published_at")
    .eq("status", "published")
    .order("date", { ascending: false })
    .limit(limit);
  return (data ?? []) as EditionRow[];
}

export async function listApprovedCommunities(): Promise<CommunityRow[]> {
  if (!getSupabaseConfig()) return [];
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("communities")
    .select("*")
    .eq("status", "approved")
    .order("name", { ascending: true });
  return (data ?? []) as CommunityRow[];
}

export async function listEnabledSources(): Promise<SourceRow[]> {
  if (!getSupabaseConfig()) return [];
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("sources")
    .select("*")
    .eq("enabled", true)
    .order("desk", { ascending: true })
    .order("tier", { ascending: true })
    .order("name", { ascending: true });
  return (data ?? []) as SourceRow[];
}
