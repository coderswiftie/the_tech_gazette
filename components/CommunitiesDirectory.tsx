"use client";

import { useMemo, useState } from "react";
import type { CommunityRow } from "@/lib/db/types";
import { formatShortDate } from "@/lib/time";

interface CommunitiesDirectoryProps {
  communities: CommunityRow[];
}

export function CommunitiesDirectory({ communities }: CommunitiesDirectoryProps) {
  const [focusFilter, setFocusFilter] = useState("all");
  const [placeFilter, setPlaceFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  const focusOptions = useMemo(() => {
    const set = new Set<string>();
    for (const c of communities) {
      for (const f of c.focus) set.add(f);
    }
    return Array.from(set).sort();
  }, [communities]);

  const typeOptions = useMemo(() => {
    return Array.from(new Set(communities.map((c) => c.type))).sort();
  }, [communities]);

  const filtered = useMemo(() => {
    return communities.filter((c) => {
      if (focusFilter !== "all" && !c.focus.includes(focusFilter)) return false;
      if (typeFilter !== "all" && c.type !== typeFilter) return false;
      if (placeFilter === "india" && c.region !== "india") return false;
      if (placeFilter === "global" && c.region !== "global") return false;
      if (placeFilter === "online" && !c.is_online) return false;
      if (placeFilter === "in-person" && c.is_online && !c.city) return false;
      return true;
    });
  }, [communities, focusFilter, placeFilter, typeFilter]);

  return (
    <div>
      <search>
        <form
          onSubmit={(e) => e.preventDefault()}
          className="mt-6 grid gap-4 border-t border-b border-[var(--rule)] py-5 sm:grid-cols-3"
        >
          <div>
            <label htmlFor="filter-focus" className="block text-xs uppercase tracking-[0.1em] text-[var(--muted)]">
              Focus
            </label>
            <select
              id="filter-focus"
              name="focus"
              value={focusFilter}
              onChange={(e) => setFocusFilter(e.target.value)}
              className="mt-1 min-h-11 w-full border border-[var(--rule)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)]"
            >
              <option value="all">All focuses</option>
              {focusOptions.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-place" className="block text-xs uppercase tracking-[0.1em] text-[var(--muted)]">
              Place
            </label>
            <select
              id="filter-place"
              name="place"
              value={placeFilter}
              onChange={(e) => setPlaceFilter(e.target.value)}
              className="mt-1 min-h-11 w-full border border-[var(--rule)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)]"
            >
              <option value="all">All places</option>
              <option value="india">India</option>
              <option value="global">Global</option>
              <option value="online">Online / remote</option>
              <option value="in-person">City &amp; campus</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-type" className="block text-xs uppercase tracking-[0.1em] text-[var(--muted)]">
              Type
            </label>
            <select
              id="filter-type"
              name="type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="mt-1 min-h-11 w-full border border-[var(--rule)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)]"
            >
              <option value="all">All types</option>
              {typeOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </form>
      </search>

      <p className="mt-4 text-sm text-[var(--muted)]" aria-live="polite">
        Showing {filtered.length} of {communities.length} communities
      </p>

      <ul className="mt-6 space-y-6">
        {filtered.map((c) => (
          <li key={c.id} className="max-w-[66ch] border-b border-[var(--rule)] pb-5">
            <p className="text-xs uppercase tracking-[0.1em] text-[var(--muted)]">
              {c.type} · {c.city || (c.is_online ? "Online" : c.region)}
              {c.is_online && c.city ? " · Also online" : ""}
            </p>
            <h2 className="mt-1 font-serif text-xl">
              <a href={c.official_url} target="_blank" rel="noopener noreferrer">
                {c.name}
              </a>
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Focus: {c.focus.join(", ")}
            </p>
            {c.eligibility && (
              <p className="mt-2 text-base text-[var(--ink)]">
                <strong className="font-medium">Who can join:</strong> {c.eligibility}
              </p>
            )}
            {c.how_to_join && (
              <p className="mt-1 text-base text-[var(--ink)]">
                <strong className="font-medium">How to join:</strong> {c.how_to_join}
              </p>
            )}
            <p className="mt-2 text-xs text-[var(--muted)]">
              Official link verified: {formatShortDate(c.last_checked_at)}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
