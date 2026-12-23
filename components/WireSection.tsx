"use client";

import { useState } from "react";
import { WIRE_DESKS, type Desk } from "@/lib/db/types";
import type { WireStory } from "@/lib/db/queries";
import { formatWireClock } from "@/lib/time";
import { GoDeeperList } from "./GoDeeperList";

interface WireSectionProps {
  wire: Record<Exclude<Desk, "build">, WireStory[]>;
}

const DESK_SHORT_LABELS: Record<Exclude<Desk, "build">, string> = {
  world: "World",
  frontiers: "Frontiers",
  lab: "The Lab",
  economy: "Economy",
  workshop: "Workshop",
};

export function WireSection({ wire }: WireSectionProps) {
  const [selectedDesk, setSelectedDesk] = useState<"all" | Exclude<Desk, "build">>("all");
  const [indiaOnly, setIndiaOnly] = useState(false);
  const [expandedDesks, setExpandedDesks] = useState<Record<string, boolean>>({});

  const visibleDesks =
    selectedDesk === "all"
      ? WIRE_DESKS
      : WIRE_DESKS.filter((d) => d.id === selectedDesk);

  function toggleExpand(deskId: string) {
    setExpandedDesks((prev) => ({ ...prev, [deskId]: !prev[deskId] }));
  }

  return (
    <section
      aria-labelledby="wire-heading"
      className="border-t-2 border-t-[var(--accent)] pt-7 pb-12 sm:pb-14"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-4">
        <h2
          id="wire-heading"
          className="font-serif text-[1.75rem] leading-[1.1] sm:text-[2.125rem]"
        >
          The Wire
        </h2>

        <div
          className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm"
          role="group"
          aria-label="Filter The Wire"
        >
          <button
            type="button"
            aria-pressed={selectedDesk === "all"}
            onClick={() => setSelectedDesk("all")}
            className={`min-h-10 border-b-2 px-0.5 py-1 transition-none ${
              selectedDesk === "all"
                ? "border-[var(--accent)] font-medium text-[var(--accent)]"
                : "border-transparent text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            All
          </button>
          {WIRE_DESKS.map((desk) => (
            <button
              key={desk.id}
              type="button"
              aria-pressed={selectedDesk === desk.id}
              onClick={() => setSelectedDesk(desk.id)}
              className={`min-h-10 border-b-2 px-0.5 py-1 transition-none ${
                selectedDesk === desk.id
                  ? "border-[var(--accent)] font-medium text-[var(--accent)]"
                  : "border-transparent text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              {DESK_SHORT_LABELS[desk.id]}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={indiaOnly}
            onClick={() => setIndiaOnly((v) => !v)}
            className={`min-h-10 border px-2.5 py-1 font-mono-label text-xs tracking-[0.06em] uppercase ${
              indiaOnly
                ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                : "border-[var(--rule)] text-[var(--ink)]"
            }`}
          >
            India
          </button>
        </div>
      </div>

      <div className="space-y-8">
        {visibleDesks.map((desk) => {
          const rawList = wire[desk.id] ?? [];
          const filtered = indiaOnly
            ? rawList.filter((entry) => entry.item.region === "india")
            : rawList;
          const isExpanded = Boolean(expandedDesks[desk.id]);
          const shown = filtered.slice(0, isExpanded ? 8 : 5);
          const hasMore = filtered.length > 5;

          return (
            <div key={desk.id}>
              <div className="flex items-baseline justify-between border-t border-[var(--rule)] pt-3 pb-2">
                <h3 className="font-mono-label text-xs font-medium tracking-[0.12em] text-[var(--accent)] uppercase">
                  {DESK_SHORT_LABELS[desk.id]}
                </h3>
                <span className="font-mono-label text-xs text-[var(--muted)]">
                  [{String(filtered.length).padStart(2, "0")}]
                </span>
              </div>

              {shown.length === 0 ? (
                <p className="border-t border-[var(--rule)] py-3.5 text-sm text-[var(--muted)]">
                  {indiaOnly
                    ? `No India-tagged stories in ${DESK_SHORT_LABELS[desk.id]} right now.`
                    : `No items in ${DESK_SHORT_LABELS[desk.id]} right now.`}
                </p>
              ) : (
                <ul>
                  {shown.map((story) => (
                    <li
                      key={story.item.id}
                      className="grid grid-cols-1 gap-y-1 border-t border-[var(--rule)] py-3.5 md:grid-cols-[72px_1fr_200px] md:items-baseline md:gap-x-4"
                    >
                      <span className="font-mono-label text-xs text-[var(--muted)] md:text-[13px]">
                        {formatWireClock(story.item.published_at)}
                        <span className="md:hidden">
                          {" "}
                          · {story.sourceName}
                          {story.paywalled ? " · Paywall" : ""}
                        </span>
                      </span>

                      <div className="min-w-0">
                        <a
                          href={story.item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-serif text-[1.125rem] leading-[1.35] font-medium"
                        >
                          {story.item.title}
                        </a>
                        <GoDeeperList links={story.deeperLinks} />
                      </div>

                      <span className="font-mono-label hidden text-right text-[13px] text-[var(--muted)] md:block">
                        {story.sourceName}
                        {story.paywalled ? " · Paywall" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {hasMore && (
                <div className="border-t border-[var(--rule)] pt-3">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpand(desk.id)}
                    className="min-h-10 text-sm text-[var(--accent)] underline underline-offset-4"
                  >
                    {isExpanded
                      ? "Show fewer"
                      : `Show more (${Math.min(filtered.length, 8) - 5} more)`}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
