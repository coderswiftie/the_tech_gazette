import { redirect } from "next/navigation";
import { getAuthenticatedEditor } from "@/lib/auth/admin";
import { createServiceClient, getSupabaseConfig } from "@/lib/db/clients";
import type {
  CommunityRow,
  CorrectionRow,
  DeepLinkRow,
  DraftRow,
  EditionRow,
  ItemRow,
  OpportunityRow,
  RunRow,
  SourceRow,
} from "@/lib/db/types";
import { getKolkataDateString } from "@/lib/time";
import { AdminClient } from "./AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!getSupabaseConfig()) {
    redirect("/admin/login");
  }

  const editor = await getAuthenticatedEditor();
  if (!editor) {
    redirect("/admin/login");
  }

  const supabase = createServiceClient();
  const [
    { data: drafts },
    { data: editions },
    { data: wireItems },
    { data: opportunities },
    { data: communities },
    { data: sources },
    { data: runs },
    { data: deepLinks },
    { data: corrections },
  ] = await Promise.all([
    supabase.from("drafts").select("*").order("created_at", { ascending: false }).limit(60),
    supabase.from("editions").select("*").order("date", { ascending: false }).limit(14),
    supabase
      .from("items")
      .select("*")
      .eq("kind", "news")
      .order("published_at", { ascending: false })
      .limit(80),
    supabase.from("opportunities").select("*").order("first_seen_at", { ascending: false }).limit(100),
    supabase.from("communities").select("*").order("name", { ascending: true }).limit(200),
    supabase.from("sources").select("*").order("desk", { ascending: true }).order("name", { ascending: true }),
    supabase.from("runs").select("*").order("started_at", { ascending: false }).limit(15),
    supabase.from("deep_links").select("*").order("position", { ascending: true }).limit(100),
    supabase.from("corrections").select("*").order("corrected_at", { ascending: false }).limit(50),
  ]);

  return (
    <AdminClient
      editorEmail={editor.email}
      todayDate={getKolkataDateString()}
      drafts={(drafts ?? []) as DraftRow[]}
      editions={(editions ?? []) as EditionRow[]}
      wireItems={(wireItems ?? []) as ItemRow[]}
      opportunities={(opportunities ?? []) as OpportunityRow[]}
      communities={(communities ?? []) as CommunityRow[]}
      sources={(sources ?? []) as SourceRow[]}
      runs={(runs ?? []) as RunRow[]}
      deepLinks={(deepLinks ?? []) as DeepLinkRow[]}
      corrections={(corrections ?? []) as CorrectionRow[]}
    />
  );
}
