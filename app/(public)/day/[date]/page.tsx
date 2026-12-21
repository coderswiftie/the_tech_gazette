import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DailyEditionView } from "@/components/DailyEditionView";
import { SiteChrome } from "@/components/SiteChrome";
import { getEditionViewData } from "@/lib/db/queries";
import { formatEditionDate, formatKolkataTimestamp } from "@/lib/time";

export const revalidate = 300;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ date: string }>;
}): Promise<Metadata> {
  const { date } = await params;
  if (!DATE_RE.test(date)) {
    return { title: "Edition not found" };
  }
  return {
    title: formatEditionDate(date),
    description: `The Tech Gazette edition for ${formatEditionDate(date)}.`,
  };
}

export default async function EditionByDatePage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;
  if (!DATE_RE.test(date)) {
    notFound();
  }

  const data = await getEditionViewData(date, { exactDateOnly: true });

  return (
    <SiteChrome
      currentPath="/day"
      editionDateLabel={formatEditionDate(date)}
      lastUpdatedLabel={
        data.editionPublishedAt
          ? formatKolkataTimestamp(data.editionPublishedAt)
          : undefined
      }
    >
      <div className="mx-auto max-w-[45rem] px-5 pt-6 text-sm text-[var(--muted)]">
        <Link href="/day">All archived editions</Link>
      </div>
      {data.the5.length === 0 ? (
        <div className="mx-auto max-w-[45rem] px-5 py-12">
          <h1 className="font-serif text-3xl">{formatEditionDate(date)}</h1>
          <p className="mt-4 text-base text-[var(--muted)]">
            No edition was published on this date.
          </p>
        </div>
      ) : (
        <DailyEditionView
          data={data}
          nowMs={Date.parse(data.editionPublishedAt ?? `${date}T12:00:00Z`)}
        />
      )}
    </SiteChrome>
  );
}
