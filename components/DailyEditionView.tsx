import Link from "next/link";
import type { TodayViewData } from "@/lib/db/queries";
import {
  formatEditionDate,
  formatKolkataTimestamp,
  formatShortDate,
} from "@/lib/time";
import { GoDeeperList } from "./GoDeeperList";
import { WireSection } from "./WireSection";

interface DailyEditionViewProps {
  data: TodayViewData;
  nowMs: number;
}

function isClosingWithin7Days(deadlineIso: string | null, nowMs: number): boolean {
  if (!deadlineIso) return false;
  const deadlineMs = Date.parse(deadlineIso);
  if (Number.isNaN(deadlineMs)) return false;
  const diff = deadlineMs - nowMs;
  return diff >= 0 && diff <= 7 * 24 * 60 * 60 * 1000;
}

function isIngestionStale(lastUpdatedAt: string | null, nowMs: number): boolean {
  if (!lastUpdatedAt) return false;
  const updatedMs = Date.parse(lastUpdatedAt);
  if (Number.isNaN(updatedMs)) return false;
  return nowMs - updatedMs > 6 * 60 * 60 * 1000;
}

export function DailyEditionView({ data, nowMs }: DailyEditionViewProps) {
  const lead = data.the5[0] ?? null;
  const secondary = data.the5.slice(1, 5);
  const stale = isIngestionStale(data.lastUpdatedAt, nowMs);

  return (
    <div>
      <h1 className="sr-only">
        The Tech Gazette — {formatEditionDate(data.editionDate ?? data.requestedDate)}
      </h1>

      {/* Stale ingestion or unapproved edition notices */}
      {(stale || (!data.isTodayApproved && data.editionDate) || !data.configured) && (
        <div className="mx-auto max-w-[45rem] px-5 pt-6 space-y-3">
          {!data.configured && (
            <p className="border-l-2 border-[var(--accent)] pl-3 text-sm text-[var(--muted)]">
              Database environment variables are not configured yet. Connect Supabase to publish editions and live Wire stories.
            </p>
          )}
          {stale && (
            <p
              role="status"
              className="border-l-2 border-[var(--accent)] pl-3 text-sm text-[var(--ink)]"
            >
              Feed ingestion is more than 6 hours old (last updated{" "}
              {formatKolkataTimestamp(data.lastUpdatedAt)}).
            </p>
          )}
          {!data.isTodayApproved && data.editionDate && (
            <p className="border-l-2 border-[var(--rule)] pl-3 text-sm text-[var(--muted)]">
              Today&apos;s briefing is awaiting editor approval. Showing the latest approved{" "}
              <strong>The 5</strong> from {formatEditionDate(data.editionDate)}, above the live Wire.
            </p>
          )}
        </div>
      )}

      {/* THE 5 */}
      <section aria-labelledby="the-5-heading" className="pt-8 pb-10">
        <div className="mx-auto max-w-[45rem] px-5">
          <h2
            id="the-5-heading"
            className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]"
          >
            The 5
          </h2>

          {!lead ? (
            <p className="mt-4 max-w-[65ch] text-base text-[var(--muted)]">
              No approved daily briefing has been published yet.
            </p>
          ) : (
            <article className="mt-4 max-w-[66ch]">
              <p className="font-serif text-lg text-[var(--accent)]">1</p>
              <h3 className="mt-1 font-serif text-[2rem] leading-[1.15] tracking-[-0.015em] sm:text-[2.75rem]">
                {lead.draft.headline}
              </h3>
              <p className="mt-4 text-[1.125rem] leading-[1.6] text-[var(--ink)]">
                {lead.draft.summary}
              </p>
              {lead.draft.why_it_matters && (
                <p className="mt-3 text-base text-[var(--muted)]">
                  <strong className="font-semibold text-[var(--ink)]">Why it matters:</strong>{" "}
                  {lead.draft.why_it_matters}
                </p>
              )}

              {lead.corrections.length > 0 && (
                <div className="mt-3 border-l-2 border-[var(--accent)] pl-3 text-sm text-[var(--ink)]">
                  {lead.corrections.map((c) => (
                    <p key={c.id}>
                      <strong>Correction ({formatShortDate(c.corrected_at)}):</strong> {c.note}
                    </p>
                  ))}
                </div>
              )}

              <GoDeeperList links={lead.deeperLinks} />
            </article>
          )}
        </div>

        {secondary.length > 0 && (
          <div className="mx-auto mt-10 max-w-[65rem] border-t border-[var(--rule)] px-5 pt-8">
            <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
              {secondary.map((entry) => (
                <article
                  key={entry.draft.id}
                  className="max-w-[66ch] border-b border-[var(--rule)] pb-6 md:border-b-0 md:pb-0"
                >
                  <p className="font-serif text-base text-[var(--accent)]">
                    {entry.position}
                  </p>
                  <h3 className="mt-1 font-serif text-2xl leading-snug">
                    {entry.draft.headline}
                  </h3>
                  <p className="mt-2.5 text-base leading-relaxed text-[var(--ink)]">
                    {entry.draft.summary}
                  </p>
                  {entry.draft.why_it_matters && (
                    <p className="mt-2 text-sm text-[var(--muted)]">
                      <strong className="font-semibold text-[var(--ink)]">
                        Why it matters:
                      </strong>{" "}
                      {entry.draft.why_it_matters}
                    </p>
                  )}

                  {entry.corrections.length > 0 && (
                    <div className="mt-2 border-l-2 border-[var(--accent)] pl-3 text-xs text-[var(--ink)]">
                      {entry.corrections.map((c) => (
                        <p key={c.id}>
                          <strong>Correction ({formatShortDate(c.corrected_at)}):</strong>{" "}
                          {c.note}
                        </p>
                      ))}
                    </div>
                  )}

                  <GoDeeperList links={entry.deeperLinks} />
                </article>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* THE WIRE */}
      <WireSection wire={data.wire} />

      {/* RESEARCH */}
      <section
        aria-labelledby="research-heading"
        className="mx-auto max-w-[45rem] border-t border-[var(--rule)] px-5 py-10"
      >
        <h2 id="research-heading" className="font-serif text-2xl tracking-[-0.01em]">
          Research
        </h2>

        {data.research.length === 0 ? (
          <p className="mt-4 text-base text-[var(--muted)]">No new papers today.</p>
        ) : (
          <ul className="mt-5 space-y-6">
            {data.research.map(({ item, sourceName, approvedNote }) => {
              const category =
                typeof (item.metadata as Record<string, unknown> | undefined)?.arxiv_category ===
                "string"
                  ? String((item.metadata as Record<string, unknown>).arxiv_category)
                  : item.topics[0] ?? "Preprint";

              return (
                <li key={item.id} className="max-w-[66ch] border-b border-[var(--rule)] pb-5 last:border-b-0 last:pb-0">
                  <p className="text-xs uppercase tracking-[0.1em] text-[var(--muted)]">
                    {category} · {sourceName}
                  </p>
                  <h3 className="mt-1 font-serif text-xl leading-snug">
                    <a href={item.url} target="_blank" rel="noopener noreferrer">
                      {item.title}
                    </a>
                  </h3>
                  {item.authors.length > 0 && (
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      {item.authors.slice(0, 6).join(", ")}
                      {item.authors.length > 6 ? " et al." : ""}
                    </p>
                  )}
                  {approvedNote && (
                    <p className="mt-2 text-base leading-relaxed text-[var(--ink)]">
                      {approvedNote}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* OPPORTUNITIES + COMMUNITIES (1040px 2-column on desktop) */}
      <section
        aria-label="Opportunities and Communities"
        className="mx-auto max-w-[65rem] border-t border-[var(--rule)] px-5 py-10"
      >
        <div className="grid gap-12 md:grid-cols-2">
          <div>
            <h2 className="font-serif text-2xl tracking-[-0.01em]">
              Opportunities
            </h2>

            {data.opportunities.length === 0 ? (
              <p className="mt-4 text-base text-[var(--muted)]">
                No open opportunities listed today.
              </p>
            ) : (
              <ul className="mt-5 space-y-5">
                {data.opportunities.map((opp) => {
                  const closingSoon = isClosingWithin7Days(opp.deadline, nowMs);
                  return (
                    <li
                      key={opp.id}
                      className="border-b border-[var(--rule)] pb-4 last:border-b-0 last:pb-0"
                    >
                      <p className="text-xs uppercase tracking-[0.1em] text-[var(--muted)]">
                        {opp.category} · {opp.field}
                      </p>
                      <h3 className="mt-1 font-serif text-lg leading-snug">
                        <a
                          href={opp.official_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {opp.title}
                        </a>
                      </h3>
                      <p className="mt-1 text-sm text-[var(--muted)]">
                        {opp.organisation}
                        {opp.location_text ? ` · ${opp.location_text}` : ""}
                        {opp.work_mode !== "unknown" ? ` · ${opp.work_mode}` : ""}
                        {opp.compensation !== "undisclosed"
                          ? ` · ${opp.compensation}`
                          : ""}
                      </p>
                      <p
                        className={`mt-1 text-sm ${
                          closingSoon ? "font-semibold text-[var(--accent)]" : "text-[var(--muted)]"
                        }`}
                      >
                        {opp.deadline
                          ? `${closingSoon ? "Closing soon · " : ""}Deadline: ${formatShortDate(opp.deadline)}`
                          : "Deadline: Unknown / rolling"}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-serif text-2xl tracking-[-0.01em]">
                Communities
              </h2>
              <Link href="/communities" className="text-sm">
                Full directory
              </Link>
            </div>

            {data.communities.length === 0 ? (
              <p className="mt-4 text-base text-[var(--muted)]">
                Explore the{" "}
                <Link href="/communities">tech communities directory</Link>.
              </p>
            ) : (
              <ul className="mt-5 space-y-5">
                {data.communities.map((comm) => (
                  <li
                    key={comm.id}
                    className="border-b border-[var(--rule)] pb-4 last:border-b-0 last:pb-0"
                  >
                    <p className="text-xs uppercase tracking-[0.1em] text-[var(--muted)]">
                      {comm.type} ·{" "}
                      {comm.city || (comm.is_online ? "Online" : comm.region)}
                    </p>
                    <h3 className="mt-1 font-serif text-lg leading-snug">
                      <a
                        href={comm.official_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {comm.name}
                      </a>
                    </h3>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      Focus: {comm.focus.join(", ")}
                    </p>
                    {comm.how_to_join && (
                      <p className="mt-1 text-sm text-[var(--ink)]">
                        {comm.how_to_join}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* BUILD LIST */}
      <section
        aria-labelledby="build-heading"
        className="mx-auto max-w-[45rem] border-t border-[var(--rule)] px-5 py-10"
      >
        <h2 id="build-heading" className="font-serif text-2xl tracking-[-0.01em]">
          Build list
        </h2>

        {data.buildList.length === 0 ? (
          <p className="mt-4 text-base text-[var(--muted)]">
            No new open-source builds or Show HN posts today.
          </p>
        ) : (
          <ul className="mt-5 space-y-5">
            {data.buildList.map(({ item, sourceName }) => {
              const meta = (item.metadata ?? {}) as Record<string, unknown>;
              const stars = typeof meta.stars === "number" ? `${meta.stars} stars` : null;
              const points = typeof meta.points === "number" ? `${meta.points} points` : null;
              const language = typeof meta.language === "string" ? meta.language : null;

              return (
                <li
                  key={item.id}
                  className="max-w-[66ch] border-b border-[var(--rule)] pb-4 last:border-b-0 last:pb-0"
                >
                  <h3 className="font-serif text-lg leading-snug">
                    <a href={item.url} target="_blank" rel="noopener noreferrer">
                      {item.title}
                    </a>
                  </h3>
                  {item.excerpt && (
                    <p className="mt-1 text-sm text-[var(--ink)]">{item.excerpt}</p>
                  )}
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {[sourceName, language, stars, points].filter(Boolean).join(" · ")}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
