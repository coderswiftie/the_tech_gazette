"use client";

import { useState } from "react";
import Link from "next/link";
import type {
  CommunityRow,
  CorrectionRow,
  DeepLinkRow,
  DraftRow,
  EditionRow,
  ItemRow,
  OpportunityRow,
  RunRow,
  SourceRow,
} from "@/lib/db/types";
import { formatKolkataTimestamp } from "@/lib/time";
import {
  addCorrectionAction,
  addDeepLinkAction,
  importCommunitiesCsvAction,
  importOpportunitiesCsvAction,
  publishEditionAction,
  reviewDraftAction,
  saveCommunityAction,
  saveOpportunityAction,
  toggleSourceEnabledAction,
  toggleWireItemStatusAction,
  updateCommunityStatusAction,
  updateOpportunityStatusAction,
} from "./actions";

export interface AdminDashboardProps {
  editorEmail: string;
  todayDate: string;
  drafts: DraftRow[];
  editions: EditionRow[];
  wireItems: ItemRow[];
  opportunities: OpportunityRow[];
  communities: CommunityRow[];
  sources: SourceRow[];
  runs: RunRow[];
  deepLinks: DeepLinkRow[];
  corrections: CorrectionRow[];
}

type AdminTab =
  | "review"
  | "edition"
  | "wire"
  | "opportunities"
  | "communities"
  | "sources";

export function AdminClient(props: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("review");
  const [selectedDraftIds, setSelectedDraftIds] = useState<string[]>(() =>
    props.drafts
      .filter((d) => d.type === "the_5" && d.status === "approved")
      .slice(0, 5)
      .map((d) => d.id),
  );
  const [previewOpen, setPreviewOpen] = useState(false);

  const approvedThe5 = props.drafts.filter(
    (d) => d.type === "the_5" && d.status === "approved",
  );

  function toggleSelectedDraft(id: string) {
    setSelectedDraftIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 5) return prev;
      return [...prev, id];
    });
  }

  function moveDraft(id: string, dir: -1 | 1) {
    setSelectedDraftIds((prev) => {
      const idx = prev.indexOf(id);
      if (idx === -1) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      if (moved) copy.splice(target, 0, moved);
      return copy;
    });
  }

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: "review", label: `Review queue (${props.drafts.filter((d) => d.status === "pending").length})` },
    { id: "edition", label: "Edition builder" },
    { id: "wire", label: "Wire & corrections" },
    { id: "opportunities", label: `Opportunities (${props.opportunities.length})` },
    { id: "communities", label: `Communities (${props.communities.length})` },
    { id: "sources", label: "Source health" },
  ];

  return (
    <main id="content" className="mx-auto max-w-[65rem] px-5 py-10">
      <header className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[var(--ink)] pb-4">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[var(--muted)]">
            The Tech Gazette · Editorial Desk
          </p>
          <h1 className="mt-1 font-serif text-3xl text-[var(--ink)]">
            Admin workbench
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm text-[var(--muted)]">
          <span>Signed in as {props.editorEmail}</span>
          <Link href="/">View Today</Link>
        </div>
      </header>

      <nav aria-label="Editorial sections" className="mt-6 border-b border-[var(--rule)] pb-3">
        <ul className="flex flex-wrap gap-3">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <li key={tab.id}>
                <button
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-pressed={active}
                  className={`min-h-10 border px-3 py-1.5 text-sm ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--rule)] bg-[var(--paper)] text-[var(--ink)]"
                  }`}
                >
                  {tab.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {activeTab === "review" && (
        <section aria-labelledby="review-heading" className="mt-8 space-y-8">
          <h2 id="review-heading" className="font-serif text-2xl">
            Draft review queue
          </h2>
          {props.drafts.length === 0 ? (
            <p className="text-base text-[var(--muted)]">
              No drafts in the queue yet. Run <code>pnpm draft-edition</code> to generate candidate briefs.
            </p>
          ) : (
            props.drafts.map((draft) => (
              <article
                key={draft.id}
                className="grid gap-6 border-b border-[var(--rule)] pb-8 md:grid-cols-12"
              >
                <form action={reviewDraftAction} className="space-y-4 md:col-span-7">
                  <input type="hidden" name="draftId" value={draft.id} />
                  <div className="flex items-center justify-between text-xs uppercase tracking-[0.1em] text-[var(--muted)]">
                    <span>
                      {draft.type === "the_5" ? "The 5 candidate" : "Research note"} · {draft.status}
                    </span>
                    <span>
                      {draft.model} ({draft.prompt_version})
                    </span>
                  </div>

                  <div>
                    <label
                      htmlFor={`headline-${draft.id}`}
                      className="block text-sm font-medium text-[var(--ink)]"
                    >
                      Headline
                    </label>
                    <input
                      id={`headline-${draft.id}`}
                      name="headline"
                      defaultValue={draft.headline}
                      required
                      className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-base"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`summary-${draft.id}`}
                      className="block text-sm font-medium text-[var(--ink)]"
                    >
                      Summary (40–60 words)
                    </label>
                    <textarea
                      id={`summary-${draft.id}`}
                      name="summary"
                      rows={4}
                      defaultValue={draft.summary}
                      required
                      className="mt-1 w-full border border-[var(--rule)] px-3 py-2 text-base leading-relaxed"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`why-${draft.id}`}
                      className="block text-sm font-medium text-[var(--ink)]"
                    >
                      Why it matters
                    </label>
                    <textarea
                      id={`why-${draft.id}`}
                      name="whyItMatters"
                      rows={2}
                      defaultValue={draft.why_it_matters}
                      className="mt-1 w-full border border-[var(--rule)] px-3 py-2 text-base"
                    />
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="submit"
                      name="decision"
                      value="approved"
                      className="min-h-11 border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 text-sm text-white"
                    >
                      Approve
                    </button>
                    <button
                      type="submit"
                      name="decision"
                      value="rejected"
                      className="min-h-11 border border-[var(--ink)] bg-[var(--paper)] px-4 py-2 text-sm text-[var(--ink)]"
                    >
                      Reject
                    </button>
                  </div>
                </form>

                <aside className="space-y-3 md:col-span-5">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                    Grounded source claims
                  </h3>
                  <ul className="space-y-3 text-sm">
                    {draft.claims.map((claim, idx) => (
                      <li key={idx} className="border-l-2 border-[var(--rule)] pl-3">
                        <p className="text-[var(--ink)]">{claim.text}</p>
                        <p className="mt-1 text-xs text-[var(--muted)]">
                          Status: {claim.status} ·{" "}
                          <a href={claim.source_url} target="_blank" rel="noopener noreferrer">
                            Verify source
                          </a>
                        </p>
                      </li>
                    ))}
                  </ul>
                  {draft.reviewed_by && (
                    <p className="pt-2 text-xs text-[var(--muted)]">
                      Last reviewed by {draft.reviewed_by} at{" "}
                      {formatKolkataTimestamp(draft.reviewed_at)}
                    </p>
                  )}
                </aside>
              </article>
            ))
          )}
        </section>
      )}

      {activeTab === "edition" && (
        <section aria-labelledby="edition-heading" className="mt-8 space-y-10">
          <h2 id="edition-heading" className="font-serif text-2xl">
            Edition builder
          </h2>

          <form action={publishEditionAction} className="space-y-6 border-b border-[var(--rule)] pb-8">
            <div>
              <label htmlFor="editionDate" className="block text-sm font-medium">
                Edition date (Asia/Kolkata)
              </label>
              <input
                id="editionDate"
                name="editionDate"
                type="date"
                defaultValue={props.todayDate}
                required
                className="mt-1 min-h-11 border border-[var(--rule)] px-3 py-2 text-base"
              />
            </div>

            <div>
              <p className="text-sm font-medium">
                Select and order up to 5 approved briefs ({selectedDraftIds.length}/5 selected)
              </p>
              <div className="mt-3 space-y-3">
                {selectedDraftIds.map((id, idx) => {
                  const d = approvedThe5.find((item) => item.id === id);
                  if (!d) return null;
                  return (
                    <div
                      key={id}
                      className="flex flex-wrap items-center justify-between gap-3 border border-[var(--ink)] p-3"
                    >
                      <input type="hidden" name="draftIds" value={id} />
                      <div>
                        <span className="mr-2 font-serif text-lg text-[var(--accent)]">
                          {idx + 1}.
                        </span>
                        <span className="font-medium">{d.headline}</span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => moveDraft(id, -1)}
                          className="min-h-9 border border-[var(--rule)] px-2 text-xs"
                        >
                          Up
                        </button>
                        <button
                          type="button"
                          onClick={() => moveDraft(id, 1)}
                          className="min-h-9 border border-[var(--rule)] px-2 text-xs"
                        >
                          Down
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSelectedDraft(id)}
                          className="min-h-9 border border-[var(--rule)] px-2 text-xs"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 space-y-2">
                <p className="text-xs uppercase tracking-[0.08em] text-[var(--muted)]">
                  Available approved briefs
                </p>
                {approvedThe5.filter((d) => !selectedDraftIds.includes(d.id)).map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-3 border border-[var(--rule)] p-2.5 text-sm"
                  >
                    <span>{d.headline}</span>
                    <button
                      type="button"
                      onClick={() => toggleSelectedDraft(d.id)}
                      disabled={selectedDraftIds.length >= 5}
                      className="min-h-9 border border-[var(--ink)] px-3 text-xs disabled:opacity-50"
                    >
                      Add to edition
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setPreviewOpen((v) => !v)}
                className="min-h-11 border border-[var(--ink)] px-4 py-2 text-sm"
              >
                {previewOpen ? "Hide preview" : "Preview edition"}
              </button>
              <button
                type="submit"
                name="publishNow"
                value="false"
                className="min-h-11 border border-[var(--rule)] px-4 py-2 text-sm"
              >
                Save draft edition
              </button>
              <button
                type="submit"
                name="publishNow"
                value="true"
                className="min-h-11 border border-[var(--accent)] bg-[var(--accent)] px-5 py-2 text-sm text-white"
              >
                Publish edition
              </button>
            </div>

            {previewOpen && (
              <div className="border-t border-[var(--rule)] pt-4">
                <h3 className="font-serif text-xl">Preview: The 5</h3>
                <ol className="mt-3 list-decimal space-y-4 pl-5">
                  {selectedDraftIds.map((id) => {
                    const d = approvedThe5.find((item) => item.id === id);
                    if (!d) return null;
                    return (
                      <li key={id}>
                        <p className="font-serif text-lg font-medium">{d.headline}</p>
                        <p className="mt-1 text-sm">{d.summary}</p>
                        <p className="mt-1 text-sm text-[var(--muted)]">
                          Why it matters: {d.why_it_matters}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </form>

          <form action={addDeepLinkAction} className="space-y-4">
            <h3 className="font-serif text-xl">Add &ldquo;Go deeper&rdquo; editorial link</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="dl-draft" className="block text-sm font-medium">
                  Approved brief
                </label>
                <select
                  id="dl-draft"
                  name="draftId"
                  required
                  className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm"
                >
                  {approvedThe5.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.headline}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="dl-url" className="block text-sm font-medium">
                  Article URL
                </label>
                <input
                  id="dl-url"
                  name="url"
                  type="url"
                  required
                  className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="dl-title" className="block text-sm font-medium">
                  Article title
                </label>
                <input
                  id="dl-title"
                  name="title"
                  required
                  className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="dl-publisher" className="block text-sm font-medium">
                  Publisher
                </label>
                <input
                  id="dl-publisher"
                  name="publisher"
                  required
                  className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="dl-date" className="block text-sm font-medium">
                  Published date (optional)
                </label>
                <input
                  id="dl-date"
                  name="publishedAt"
                  type="date"
                  className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-center gap-4 pt-6">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="paywalled" />
                  Known paywall
                </label>
                <label className="text-sm">
                  Position
                  <input
                    name="position"
                    type="number"
                    min={1}
                    max={4}
                    defaultValue={1}
                    className="ml-2 w-16 border border-[var(--rule)] px-2 py-1"
                  />
                </label>
              </div>
            </div>
            <button
              type="submit"
              className="min-h-11 border border-[var(--ink)] px-4 py-2 text-sm"
            >
              Add Go deeper link
            </button>
          </form>
        </section>
      )}

      {activeTab === "wire" && (
        <section aria-labelledby="wire-admin-heading" className="mt-8 space-y-10">
          <div>
            <h2 id="wire-admin-heading" className="font-serif text-2xl">
              Add visible correction
            </h2>
            <form action={addCorrectionAction} className="mt-4 space-y-3 border-b border-[var(--rule)] pb-6">
              <div>
                <label htmlFor="corr-draft" className="block text-sm font-medium">
                  Published/approved draft
                </label>
                <select
                  id="corr-draft"
                  name="draftId"
                  required
                  className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm"
                >
                  {props.drafts
                    .filter((d) => d.status === "approved")
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.headline}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label htmlFor="corr-note" className="block text-sm font-medium">
                  Correction note
                </label>
                <textarea
                  id="corr-note"
                  name="note"
                  rows={2}
                  required
                  className="mt-1 w-full border border-[var(--rule)] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="min-h-11 border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 text-sm text-white"
              >
                Publish correction
              </button>
            </form>
          </div>

          <div>
            <h3 className="font-serif text-xl">Wire moderation (1-click hide)</h3>
            <div className="mt-4 space-y-2">
              {props.wireItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rule)] py-2.5 text-sm"
                >
                  <div className="max-w-[44rem]">
                    <span className="mr-2 text-xs uppercase tracking-[0.08em] text-[var(--muted)]">
                      {item.desk} · {item.status}
                    </span>
                    <a href={item.url} target="_blank" rel="noopener noreferrer">
                      {item.title}
                    </a>
                  </div>
                  <form action={toggleWireItemStatusAction}>
                    <input type="hidden" name="itemId" value={item.id} />
                    <input
                      type="hidden"
                      name="status"
                      value={item.status === "live" ? "hidden" : "live"}
                    />
                    <button
                      type="submit"
                      className="min-h-9 border border-[var(--ink)] px-3 text-xs"
                    >
                      {item.status === "live" ? "Hide" : "Restore"}
                    </button>
                  </form>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === "opportunities" && (
        <section aria-labelledby="opps-admin-heading" className="mt-8 space-y-10">
          <h2 id="opps-admin-heading" className="font-serif text-2xl">
            Opportunities (hand-entered)
          </h2>

          <form action={saveOpportunityAction} className="grid gap-4 border-b border-[var(--rule)] pb-8 md:grid-cols-2">
            <div>
              <label htmlFor="opp-title" className="block text-sm font-medium">Title</label>
              <input id="opp-title" name="title" required className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="opp-org" className="block text-sm font-medium">Organisation</label>
              <input id="opp-org" name="organisation" required className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="opp-cat" className="block text-sm font-medium">Category</label>
              <select id="opp-cat" name="category" className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm">
                <option value="hackathon">Hackathon</option>
                <option value="scholarship">Scholarship</option>
                <option value="grant">Grant</option>
                <option value="conference">Conference</option>
                <option value="fellowship">Fellowship</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="opp-field" className="block text-sm font-medium">Field</label>
              <input id="opp-field" name="field" required className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="opp-url" className="block text-sm font-medium">Official URL</label>
              <input id="opp-url" name="officialUrl" type="url" required className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="opp-deadline" className="block text-sm font-medium">Deadline (leave blank if unknown)</label>
              <input id="opp-deadline" name="deadline" type="date" className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="opp-work-mode" className="block text-sm font-medium">Work mode</label>
              <select id="opp-work-mode" name="workMode" defaultValue="unknown" className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm">
                <option value="unknown">Unknown</option>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">Onsite</option>
              </select>
            </div>
            <div>
              <label htmlFor="opp-comp" className="block text-sm font-medium">Compensation</label>
              <select id="opp-comp" name="compensation" defaultValue="undisclosed" className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm">
                <option value="undisclosed">Undisclosed</option>
                <option value="paid">Paid</option>
                <option value="funded">Funded</option>
                <option value="unpaid">Unpaid</option>
              </select>
            </div>
            <div>
              <label htmlFor="opp-region" className="block text-sm font-medium">Region</label>
              <select id="opp-region" name="region" className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm">
                <option value="global">Global</option>
                <option value="india">India</option>
              </select>
            </div>
            <div>
              <label htmlFor="opp-elig" className="block text-sm font-medium">Eligibility (comma-separated, leave blank if unknown)</label>
              <input id="opp-elig" name="eligibility" className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm" />
            </div>
            <div className="md:col-span-2">
              <button type="submit" className="min-h-11 border border-[var(--accent)] bg-[var(--accent)] px-5 py-2 text-sm text-white">
                Save opportunity
              </button>
            </div>
          </form>

          <form action={importOpportunitiesCsvAction} className="space-y-3 border-b border-[var(--rule)] pb-8">
            <label htmlFor="opp-csv" className="block text-sm font-medium">
              CSV Import (headers: title,organisation,category,field,location_text,region,work_mode,eligibility,compensation,deadline,official_url)
            </label>
            <textarea id="opp-csv" name="csv" rows={4} required className="w-full border border-[var(--rule)] px-3 py-2 font-mono text-xs" />
            <button type="submit" className="min-h-10 border border-[var(--ink)] px-4 py-2 text-sm">
              Import Opportunities CSV
            </button>
          </form>

          <div className="space-y-3">
            {props.opportunities.map((opp) => (
              <div key={opp.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rule)] py-3 text-sm">
                <div>
                  <p className="font-medium">
                    {opp.title} — {opp.organisation}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {opp.category} · {opp.status} · {opp.work_mode} · {opp.compensation}
                    {opp.needs_recheck ? " · Needs recheck" : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <form action={updateOpportunityStatusAction}>
                    <input type="hidden" name="id" value={opp.id} />
                    <input type="hidden" name="status" value="open" />
                    <button type="submit" className="min-h-9 border border-[var(--ink)] px-3 text-xs">
                      Verify / Open
                    </button>
                  </form>
                  <form action={updateOpportunityStatusAction}>
                    <input type="hidden" name="id" value={opp.id} />
                    <input type="hidden" name="status" value="closed" />
                    <button type="submit" className="min-h-9 border border-[var(--rule)] px-3 text-xs">
                      Close
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === "communities" && (
        <section aria-labelledby="comm-admin-heading" className="mt-8 space-y-10">
          <h2 id="comm-admin-heading" className="font-serif text-2xl">
            Communities &amp; clubs
          </h2>

          <form action={saveCommunityAction} className="grid gap-4 border-b border-[var(--rule)] pb-8 md:grid-cols-2">
            <div>
              <label htmlFor="comm-name" className="block text-sm font-medium">Name</label>
              <input id="comm-name" name="name" required className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="comm-type" className="block text-sm font-medium">Type</label>
              <input id="comm-type" name="type" required className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="comm-focus" className="block text-sm font-medium">Focus (comma-separated)</label>
              <input id="comm-focus" name="focus" required className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="comm-city" className="block text-sm font-medium">City</label>
              <input id="comm-city" name="city" className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="comm-url" className="block text-sm font-medium">Official URL</label>
              <input id="comm-url" name="officialUrl" type="url" required className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="comm-region" className="block text-sm font-medium">Region</label>
              <select id="comm-region" name="region" className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm">
                <option value="global">Global</option>
                <option value="india">India</option>
              </select>
            </div>
            <div>
              <label htmlFor="comm-elig" className="block text-sm font-medium">Who can join</label>
              <input id="comm-elig" name="eligibility" className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="comm-join" className="block text-sm font-medium">How to join</label>
              <input id="comm-join" name="howToJoin" className="mt-1 min-h-11 w-full border border-[var(--rule)] px-3 py-2 text-sm" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="isOnline" />
              Meets online
            </label>
            <div className="md:col-span-2">
              <button type="submit" className="min-h-11 border border-[var(--accent)] bg-[var(--accent)] px-5 py-2 text-sm text-white">
                Save community
              </button>
            </div>
          </form>

          <form action={importCommunitiesCsvAction} className="space-y-3 border-b border-[var(--rule)] pb-8">
            <label htmlFor="comm-csv" className="block text-sm font-medium">
              CSV Import (headers: name,type,focus,city,region,is_online,eligibility,how_to_join,official_url,status)
            </label>
            <textarea id="comm-csv" name="csv" rows={4} required className="w-full border border-[var(--rule)] px-3 py-2 font-mono text-xs" />
            <button type="submit" className="min-h-10 border border-[var(--ink)] px-4 py-2 text-sm">
              Import Communities CSV
            </button>
          </form>

          <div className="space-y-3">
            {props.communities.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rule)] py-3 text-sm">
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {c.type} · {c.status} · {c.city || (c.is_online ? "Online" : "Unspecified")}
                    {c.needs_recheck ? " · Needs 90-day recheck" : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <form action={updateCommunityStatusAction}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="status" value="approved" />
                    <button type="submit" className="min-h-9 border border-[var(--ink)] px-3 text-xs">
                      Approve / Verify
                    </button>
                  </form>
                  <form action={updateCommunityStatusAction}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="status" value="inactive" />
                    <button type="submit" className="min-h-9 border border-[var(--rule)] px-3 text-xs">
                      Mark inactive
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === "sources" && (
        <section aria-labelledby="sources-admin-heading" className="mt-8 space-y-8">
          <h2 id="sources-admin-heading" className="font-serif text-2xl">
            Source health
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">Ingestion source health status</caption>
              <thead>
                <tr className="border-b border-[var(--ink)]">
                  <th scope="col" className="py-2 pr-4">Source</th>
                  <th scope="col" className="py-2 pr-4">Adapter</th>
                  <th scope="col" className="py-2 pr-4">Desk</th>
                  <th scope="col" className="py-2 pr-4">Last success</th>
                  <th scope="col" className="py-2 pr-4">Failures</th>
                  <th scope="col" className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {props.sources.map((src) => (
                  <tr key={src.id} className="border-b border-[var(--rule)]">
                    <td className="py-2.5 pr-4">
                      <p className="font-medium">{src.name}</p>
                      {src.last_error && (
                        <p className="text-xs text-[var(--accent)]">{src.last_error}</p>
                      )}
                    </td>
                    <td className="py-2.5 pr-4">{src.adapter}</td>
                    <td className="py-2.5 pr-4">{src.desk}</td>
                    <td className="py-2.5 pr-4">{formatKolkataTimestamp(src.last_success_at)}</td>
                    <td className="py-2.5 pr-4">{src.consecutive_failures}</td>
                    <td className="py-2.5">
                      <form action={toggleSourceEnabledAction}>
                        <input type="hidden" name="sourceId" value={src.id} />
                        <input type="hidden" name="enabled" value={src.enabled ? "false" : "true"} />
                        <button type="submit" className="min-h-9 border border-[var(--ink)] px-3 text-xs">
                          {src.enabled ? "Disable" : "Enable"}
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <h3 className="font-serif text-xl">Recent pipeline runs</h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--muted)]">
              {props.runs.map((run) => (
                <li key={run.id} className="border-b border-[var(--rule)] pb-2">
                  <strong>{run.job}</strong> · Started {formatKolkataTimestamp(run.started_at)} ·
                  Stats: <code>{JSON.stringify(run.stats)}</code>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </main>
  );
}
