import Link from "next/link";
import type { TodayViewData } from "@/lib/db/queries";
import { WIRE_DESKS } from "@/lib/db/types";
import {
  formatEditionDate,
  formatKolkataTimestamp,
  formatShortDate,
} from "@/lib/time";
import { GoDeeperList } from "./GoDeeperList";
import { HeroEditionPlate } from "./HeroEditionPlate";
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

const DESK_STRIP_LABELS = {
  world: "WORLD",
  frontiers: "FRONTIERS",
  lab: "THE LAB",
  economy: "ECONOMY",
  workshop: "WORKSHOP",
} as const;

export function DailyEditionView({ data, nowMs }: DailyEditionViewProps) {
  const lead = data.the5[0] ?? null;
  const secondary = data.the5.slice(1, 5);
  const stale = isIngestionStale(data.lastUpdatedAt, nowMs);

  const wireTotal = WIRE_DESKS.reduce(
    (sum, d) => sum + (data.wire[d.id]?.length ?? 0),
    0,
  );

  const leadPublishers = lead
    ? Array.from(new Set(lead.deeperLinks.map((l) => l.publisher))).slice(0, 3)
    : [];

  return (
    <div>
      {/* Desk count telemetry strip matching Main.dc.html */}
      <div
        aria-label="Desk counts"
        className="font-mono-label grid grid-cols-2 gap-x-4 gap-y-1.5 border-b border-[var(--rule)] py-3 text-xs tracking-[0.06em] text-[var(--muted)] sm:grid-cols-3 md:flex md:items-center md:justify-between"
      >
        <span className="font-medium text-[var(--ink)]">NEW TODAY</span>
        {WIRE_DESKS.map((desk) => {
          const count = data.wire[desk.id]?.length ?? 0;
          return (
            <span key={desk.id}>
              {DESK_STRIP_LABELS[desk.id]} [{String(count).padStart(2, "0")}]
            </span>
          );
        })}
      </div>

      {/* Stale ingestion or unapproved edition notices */}
      {(stale || (!data.isTodayApproved && data.editionDate) || !data.configured) && (
        <div className="space-y-2.5 pt-6">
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

      {/* THE 5 — Asymmetric 7fr / 5fr Hero + Also Today */}
      <section
        aria-labelledby="the-5-heading"
        className="grid grid-cols-1 gap-10 py-8 lg:grid-cols-[7fr_5fr] lg:gap-14 lg:py-12"
      >
        {/* Left 7fr: Lead story + bespoke Hero Edition Plate */}
        <div className="min-w-0">
          <h2
            id="the-5-heading"
            className="font-mono-label mb-3 text-xs font-medium tracking-[0.12em] text-[var(--accent)] uppercase"
          >
            The 5 · No. 1
          </h2>

          <HeroEditionPlate
            editionDate={data.editionDate ?? data.requestedDate}
            leadPositionLabel={lead ? "THE 5 · LEAD" : "TODAY'S EDITION"}
            sourceCount={lead ? lead.clusterSourceCount : 0}
            wireTotal={wireTotal}
            researchCount={data.research.length}
            caption={
              leadPublishers.length > 0
                ? `Primary & reporting sources: ${leadPublishers.join(" · ")}`
                : `Edition date ${formatEditionDate(data.editionDate ?? data.requestedDate)}`
            }
          />

          {!lead ? (
            <div className="max-w-[62ch]">
              <h1 className="font-serif text-[clamp(2rem,1.4rem+2.4vw,3.5rem)] leading-[1.08] tracking-[-0.015em]">
                No approved daily briefing published yet
              </h1>
              <p className="mt-4 text-base text-[var(--muted)]">
                Once an editor approves and publishes today&apos;s briefs in the editorial desk, The 5 will appear here.
              </p>
            </div>
          ) : (
            <article className="max-w-[64ch]">
              <h1 className="mb-5 font-serif text-[clamp(2rem,1.35rem+2.6vw,3.5rem)] leading-[1.08] tracking-[-0.015em]">
                {lead.draft.headline}
              </h1>
              <p className="mb-4 font-serif text-[clamp(1.125rem,1.05rem+0.35vw,1.25rem)] leading-[1.55] text-[var(--ink)]">
                {lead.draft.summary}
              </p>
              {lead.draft.why_it_matters && (
                <p className="mb-5 text-[0.9375rem] leading-relaxed text-[var(--muted)]">
                  <strong className="font-medium text-[var(--ink)]">Why it matters.</strong>{" "}
                  {lead.draft.why_it_matters}
                </p>
              )}

              {lead.corrections.length > 0 && (
                <div className="mb-4 border-l-2 border-[var(--accent)] pl-3 text-sm text-[var(--ink)]">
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

        {/* Right 5fr: Also today (stories 2-5) */}
        <div className="min-w-0">
          <p className="font-mono-label mb-3 text-xs font-medium tracking-[0.12em] text-[var(--accent)] uppercase">
            Also today
          </p>

          {secondary.length === 0 ? (
            <p className="border-t border-[var(--rule)] py-4 text-sm text-[var(--muted)]">
              Additional briefings appear here once an edition is published.
            </p>
          ) : (
            <div>
              {secondary.map((entry) => {
                const publishers = Array.from(
                  new Set(entry.deeperLinks.map((l) => l.publisher)),
                ).slice(0, 2);

                return (
                  <article
                    key={entry.draft.id}
                    className="flex items-start gap-4 border-t border-[var(--rule)] py-4.5"
                  >
                    <span
                      aria-hidden="true"
                      className="w-6 shrink-0 font-serif text-[1.75rem] leading-none text-[var(--accent)]"
                    >
                      {entry.position}
                    </span>

                    <div className="min-w-0 flex-1">
                      <h3 className="mb-1.5 font-serif text-[1.25rem] leading-[1.25] font-medium sm:text-[1.375rem]">
                        {entry.draft.headline}
                      </h3>
                      <p className="mb-1.5 text-sm leading-relaxed text-[var(--ink)]">
                        {entry.draft.summary}
                      </p>
                      {entry.draft.why_it_matters && (
                        <p className="mb-1.5 text-xs leading-relaxed text-[var(--muted)]">
                          <strong className="font-medium text-[var(--ink)]">
                            Why it matters.
                          </strong>{" "}
                          {entry.draft.why_it_matters}
                        </p>
                      )}
                      {publishers.length > 0 && (
                        <p className="font-mono-label text-xs text-[var(--muted)]">
                          {publishers.join(" · ")}
                        </p>
                      )}
                      {entry.corrections.length > 0 && (
                        <div className="mt-2 border-l-2 border-[var(--accent)] pl-2.5 text-xs text-[var(--ink)]">
                          {entry.corrections.map((c) => (
                            <p key={c.id}>
                              <strong>Correction ({formatShortDate(c.corrected_at)}):</strong>{" "}
                              {c.note}
                            </p>
                          ))}
                        </div>
                      )}
                      <GoDeeperList links={entry.deeperLinks} />
                    </div>

                    {/* Compact Swiss index tile matching Main.dc.html 88x88 rhythm */}
                    <div
                      aria-hidden="true"
                      className="relative ml-auto hidden h-[88px] w-[88px] shrink-0 flex-col justify-between border border-[var(--rule)] bg-[var(--tint)] p-2.5 sm:flex"
                    >
                      <span className="font-mono-label text-[10px] tracking-[0.1em] text-[var(--accent)]">
                        NO. 0{entry.position}
                      </span>
                      <div className="flex items-end justify-between">
                        <span className="h-[2px] w-6 bg-[var(--accent)]" />
                        <span className="font-mono-label text-[10px] text-[var(--muted)]">
                          [{String(entry.clusterSourceCount).padStart(2, "0")}]
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* THE WIRE */}
      <WireSection wire={data.wire} />

      {/* BOTTOM 2-COLUMN EDITORIAL GRID: Research + Build list | Opportunities + Communities */}
      <section
        aria-label="Research, Opportunities, Communities, and Build list"
        className="grid grid-cols-1 gap-12 border-t-2 border-t-[var(--accent)] pt-7 lg:grid-cols-2 lg:gap-14"
      >
        {/* Left column: Research + Build list */}
        <div className="min-w-0">
          <h2 className="mb-3 font-serif text-[1.75rem] leading-[1.1]">
            Research
          </h2>

          {data.research.length === 0 ? (
            <p className="border-t border-[var(--rule)] py-3.5 text-sm text-[var(--muted)]">
              No new papers today.
            </p>
          ) : (
            <ul>
              {data.research.map(({ item, sourceName, approvedNote }) => {
                const category =
                  typeof (item.metadata as Record<string, unknown> | undefined)?.arxiv_category ===
                  "string"
                    ? String((item.metadata as Record<string, unknown>).arxiv_category)
                    : item.topics[0] ?? "Preprint";

                return (
                  <li key={item.id} className="border-t border-[var(--rule)] py-3.5">
                    <h3 className="font-serif text-[1.0625rem] leading-[1.3] font-medium">
                      <a href={item.url} target="_blank" rel="noopener noreferrer">
                        {item.title}
                      </a>
                    </h3>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      {item.authors.length > 0
                        ? `${item.authors.slice(0, 4).join(", ")}${item.authors.length > 4 ? " et al." : ""} · `
                        : ""}
                      <span className="font-mono-label text-xs">{category}</span> · {sourceName}
                    </p>
                    {approvedNote && (
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink)]">
                        {approvedNote}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <h2 className="mt-10 mb-3 font-serif text-[1.75rem] leading-[1.1]">
            Build list
          </h2>

          {data.buildList.length === 0 ? (
            <p className="border-t border-[var(--rule)] py-3.5 text-sm text-[var(--muted)]">
              No new open-source builds or Show HN posts today.
            </p>
          ) : (
            <ul>
              {data.buildList.map(({ item, sourceName }) => {
                const meta = (item.metadata ?? {}) as Record<string, unknown>;
                const stars = typeof meta.stars === "number" ? `${meta.stars} stars` : null;
                const points = typeof meta.points === "number" ? `${meta.points} points` : null;
                const language = typeof meta.language === "string" ? meta.language : null;

                return (
                  <li key={item.id} className="border-t border-[var(--rule)] py-3.5">
                    <h3 className="font-serif text-[1.0625rem] leading-[1.3] font-medium">
                      <a href={item.url} target="_blank" rel="noopener noreferrer">
                        {item.title}
                      </a>
                    </h3>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      {[sourceName, language, stars, points].filter(Boolean).join(" · ")}
                    </p>
                    {item.excerpt && (
                      <p className="mt-1 text-sm text-[var(--ink)]">{item.excerpt}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right column: Opportunities + Communities */}
        <div className="min-w-0">
          <h2 className="mb-3 font-serif text-[1.75rem] leading-[1.1]">
            Opportunities
          </h2>

          {data.opportunities.length === 0 ? (
            <p className="border-t border-[var(--rule)] py-3.5 text-sm text-[var(--muted)]">
              No open opportunities listed today.
            </p>
          ) : (
            <ul>
              {data.opportunities.map((opp) => {
                const closingSoon = isClosingWithin7Days(opp.deadline, nowMs);
                return (
                  <li key={opp.id} className="border-t border-[var(--rule)] py-3.5">
                    <h3 className="font-serif text-[1.0625rem] leading-[1.3] font-medium">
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
                      {opp.work_mode !== "unknown" ? ` · ${opp.work_mode}` : ""}
                      {opp.compensation !== "undisclosed" ? ` · ${opp.compensation}` : ""}
                      {" · "}
                      {opp.deadline ? (
                        <span className={closingSoon ? "font-medium text-[var(--accent)]" : undefined}>
                          {closingSoon ? "Closing soon: " : "Deadline "}
                          {formatShortDate(opp.deadline)}
                        </span>
                      ) : (
                        "Deadline unknown"
                      )}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-10 mb-3 flex items-baseline justify-between gap-4">
            <h2 className="font-serif text-[1.75rem] leading-[1.1]">
              Communities
            </h2>
            <Link href="/communities" className="text-sm">
              Full directory
            </Link>
          </div>

          {data.communities.length === 0 ? (
            <p className="border-t border-[var(--rule)] py-3.5 text-sm text-[var(--muted)]">
              Explore the <Link href="/communities">tech communities directory</Link>.
            </p>
          ) : (
            <ul>
              {data.communities.map((comm) => (
                <li key={comm.id} className="border-t border-[var(--rule)] py-3.5">
                  <h3 className="font-serif text-[1.0625rem] leading-[1.3] font-medium">
                    <a
                      href={comm.official_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {comm.name}
                    </a>
                  </h3>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {comm.focus.join(", ")} · {comm.city || (comm.is_online ? "Online" : comm.region)}
                    {comm.how_to_join ? ` · ${comm.how_to_join}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
