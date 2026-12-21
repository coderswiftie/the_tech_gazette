"use client";

import { useState } from "react";
import { WIRE_DESKS, type Desk } from "@/lib/db/types";
import type { WireStory } from "@/lib/db/queries";
import { formatShortKolkataTime } from "@/lib/time";
import { GoDeeperList } from "./GoDeeperList";

interface WireSectionProps {
  wire: Record<Exclude<Desk, "build">, WireStory[]>;
}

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
      className="mx-auto max-w-[45rem] border-t border-[var(--rule)] px-5 py-10"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 id="wire-heading" className="font-serif text-2xl tracking-[-0.01em]">
          The Wire
        </h2>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter The Wire">
          <button
            type="button"
            aria-pressed={selectedDesk === "all"}
            onClick={() => setSelectedDesk("all")}
            className={`min-h-10 border px-3 py-1 text-sm ${
              selectedDesk === "all"
                ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                : "border-[var(--rule)] text-[var(--ink)]"
            }`}
          >
            All desks
          </button>
          {WIRE_DESKS.map((desk) => (
            <button
              key={desk.id}
              type="button"
              aria-pressed={selectedDesk === desk.id}
              onClick={() => setSelectedDesk(desk.id)}
              className={`min-h-10 border px-3 py-1 text-sm ${
                selectedDesk === desk.id
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--rule)] text-[var(--ink)]"
              }`}
            >
              {desk.label}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={indiaOnly}
            onClick={() => setIndiaOnly((v) => !v)}
            className={`min-h-10 border px-3 py-1 text-sm ${
              indiaOnly
                ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                : "border-[var(--ink)] text-[var(--ink)]"
            }`}
          >
            India
          </button>
        </div>
      </div>

      <div className="mt-6 space-y-8">
        {visibleDesks.map((desk) => {
          const rawList = wire[desk.id] ?? [];
          const filtered = indiaOnly
            ? rawList.filter((entry) => entry.item.region === "india")
            : rawList;
          const isExpanded = Boolean(expandedDesks[desk.id]);
          const shown = filtered.slice(0, isExpanded ? 8 : 5);
          const hasMore = filtered.length > 5;

          return (
            <div key={desk.id} className="border-t border-[var(--rule)] pt-5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                {desk.label}
              </h3>

              {shown.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--muted)]">
                  {indiaOnly
                    ? `No India-tagged stories in ${desk.label} right now.`
                    : `No items in ${desk.label} right now.`}
                </p>
              ) : (
                <ul className="mt-3 space-y-4">
                  {shown.map((story) => (
                    <li key={story.item.id} className="max-w-[66ch]">
                      <a
                        href={story.item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-base font-medium leading-snug"
                      >
                        {story.item.title}
                      </a>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {story.sourceName} · {formatShortKolkataTime(story.item.published_at)}
                        {story.paywalled ? " · Paywall" : ""}
                      </p>
                      <GoDeeperList links={story.deeperLinks} />
                    </li>
                  ))}
                </ul>
              )}

              {hasMore && (
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleExpand(desk.id)}
                  className="mt-4 min-h-10 border border-[var(--rule)] px-3 py-1 text-sm text-[var(--accent)]"
                >
                  {isExpanded ? "Show fewer" : `Show more (${Math.min(filtered.length, 8) - 5} more)`}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
