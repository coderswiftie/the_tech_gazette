import type { Metadata } from "next";
import { CommunitiesDirectory } from "@/components/CommunitiesDirectory";
import { SiteChrome } from "@/components/SiteChrome";
import { loadCommunitiesSeed } from "@/lib/config";
import { listApprovedCommunities } from "@/lib/db/queries";
import type { CommunityRow } from "@/lib/db/types";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Communities",
  description:
    "Curated directory of developer groups, open-source clubs, security chapters, and student tech communities.",
};

export default async function CommunitiesPage() {
  let communities = await listApprovedCommunities();

  if (communities.length === 0) {
    // Checked seed directory in config/communities.yaml
    communities = loadCommunitiesSeed()
      .filter((c) => c.status === "approved")
      .map((c, idx) => ({
        id: `seed-${idx}`,
        name: c.name,
        type: c.type,
        focus: c.focus,
        city: c.city,
        region: c.region,
        is_online: c.is_online,
        eligibility: c.eligibility,
        how_to_join: c.how_to_join,
        official_url: c.official_url,
        last_checked_at: c.last_checked_at,
        last_featured_on: null,
        needs_recheck: false,
        status: c.status,
      })) satisfies CommunityRow[];
  }

  return (
    <SiteChrome currentPath="/communities" utilityDateLabel="COMMUNITIES DIRECTORY">
      <div className="mx-auto max-w-[45rem] py-10">
        <h1 className="font-serif text-3xl tracking-[-0.01em]">
          Communities &amp; clubs
        </h1>
        <p className="mt-3 max-w-[65ch] text-base text-[var(--muted)]">
          A curated directory of active developer groups, security chapters, open-source communities,
          and campus clubs. Links go directly to each community&apos;s official page; logos and member
          counts are never scraped or copied.
        </p>

        <CommunitiesDirectory communities={communities} />
      </div>
    </SiteChrome>
  );
}
