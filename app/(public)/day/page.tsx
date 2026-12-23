import type { Metadata } from "next";
import Link from "next/link";
import { SiteChrome } from "@/components/SiteChrome";
import { listPublishedEditions } from "@/lib/db/queries";
import { formatEditionDate, formatKolkataTimestamp } from "@/lib/time";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Archive",
  description: "Past daily editions of The Tech Gazette.",
};

export default async function ArchiveIndexPage() {
  const editions = await listPublishedEditions(90);

  return (
    <SiteChrome currentPath="/day" utilityDateLabel="EDITION ARCHIVE">
      <div className="mx-auto max-w-[45rem] py-10">
        <h1 className="font-serif text-3xl tracking-[-0.01em]">
          Edition archive
        </h1>
        <p className="mt-3 max-w-[65ch] text-base text-[var(--muted)]">
          Past daily editions of The Tech Gazette, indexed by Asia/Kolkata edition date.
        </p>

        {editions.length === 0 ? (
          <p className="mt-8 text-base text-[var(--muted)]">
            No archived editions have been published yet.
          </p>
        ) : (
          <ul className="mt-8 divide-y divide-[var(--rule)] border-t border-b border-[var(--rule)]">
            {editions.map((edition) => (
              <li key={edition.date} className="flex flex-wrap items-baseline justify-between gap-2 py-3.5">
                <Link href={`/day/${edition.date}`} className="font-serif text-xl">
                  {formatEditionDate(edition.date)}
                </Link>
                <span className="text-xs text-[var(--muted)]">
                  Published {formatKolkataTimestamp(edition.published_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SiteChrome>
  );
}
