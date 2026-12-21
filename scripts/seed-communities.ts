import { loadCommunitiesSeed } from "@/lib/config";
import { createServiceClient } from "@/lib/db/clients";

async function main() {
  const supabase = createServiceClient();
  const entries = loadCommunitiesSeed();

  for (const entry of entries) {
    await supabase.from("communities").upsert(
      {
        name: entry.name,
        type: entry.type,
        focus: entry.focus,
        city: entry.city,
        region: entry.region,
        is_online: entry.is_online,
        eligibility: entry.eligibility,
        how_to_join: entry.how_to_join,
        official_url: entry.official_url,
        last_checked_at: entry.last_checked_at,
        status: entry.status,
      },
      { onConflict: "official_url" },
    );
  }

  console.log(`Seeded ${entries.length} communities from config/communities.yaml.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
