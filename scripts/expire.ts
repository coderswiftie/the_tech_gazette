import { createServiceClient } from "@/lib/db/clients";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function runExpiryChecks(
  supabase: SupabaseClient,
  now: Date = new Date(),
): Promise<{ closedOpportunities: number; flaggedOpportunities: number; flaggedCommunities: number }> {
  const nowIso = now.toISOString();
  const sevenDaysAgoIso = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const ninetyDaysAgoIso = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString();

  // 1. Auto-close open opportunities whose deadline has passed
  const { data: closedRows } = await supabase
    .from("opportunities")
    .update({ status: "closed" })
    .eq("status", "open")
    .not("deadline", "is", null)
    .lt("deadline", nowIso)
    .select("id");

  // 2. Flag open opportunities not verified in the last 7 days
  const { data: flaggedOpps } = await supabase
    .from("opportunities")
    .update({ needs_recheck: true })
    .eq("status", "open")
    .eq("needs_recheck", false)
    .lt("last_verified_at", sevenDaysAgoIso)
    .select("id");

  // 3. Flag approved communities not checked in the last 90 days
  const { data: flaggedComms } = await supabase
    .from("communities")
    .update({ needs_recheck: true })
    .eq("status", "approved")
    .eq("needs_recheck", false)
    .or(`last_checked_at.is.null,last_checked_at.lt.${ninetyDaysAgoIso}`)
    .select("id");

  return {
    closedOpportunities: (closedRows ?? []).length,
    flaggedOpportunities: (flaggedOpps ?? []).length,
    flaggedCommunities: (flaggedComms ?? []).length,
  };
}

if (require.main === module) {
  const supabase = createServiceClient();
  runExpiryChecks(supabase)
    .then((res) => {
      console.log("Expiry check complete:", JSON.stringify(res));
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
