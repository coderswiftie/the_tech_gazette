import type { Metadata } from "next";
import { SiteChrome } from "@/components/SiteChrome";
import { loadSourcesConfig } from "@/lib/config";
import { listEnabledSources } from "@/lib/db/queries";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "About & Sources",
  description:
    "Sources, AI drafting policy, and corrections contact for The Tech Gazette by Tomorrow, Inc.",
};

export default async function AboutSourcesPage() {
  const dbSources = await listEnabledSources();
  const sources =
    dbSources.length > 0
      ? dbSources
      : loadSourcesConfig().filter((s) => s.enabled);

  const contactEmail =
    process.env.CONTACT_EMAIL?.trim() || "editorial@tomorrowinc.example";

  return (
    <SiteChrome currentPath="/about/sources" utilityDateLabel="SOURCES & POLICY">
      <div className="mx-auto max-w-[45rem] space-y-10 py-10">
        <header>
          <h1 className="font-serif text-3xl tracking-[-0.01em]">
            About The Tech Gazette
          </h1>
          <p className="mt-3 max-w-[65ch] text-base leading-relaxed">
            <strong>The Tech Gazette</strong> is published by{" "}
            <strong>Tomorrow, Inc.</strong> We publish a concise daily briefing, a live
            desks wire, research notes, verified opportunities, and a community directory.
          </p>
        </header>

        <section aria-labelledby="ai-policy-heading" className="border-t border-[var(--rule)] pt-8">
          <h2 id="ai-policy-heading" className="font-serif text-2xl">
            AI use &amp; verification policy
          </h2>
          <ul className="mt-4 max-w-[65ch] list-disc space-y-2.5 pl-5 text-base">
            <li>
              AI drafts for <em>The 5</em> and <em>Research</em> are generated exclusively
              from feed titles, abstracts, excerpts, and URLs. No full publisher article
              text is stored or displayed.
            </li>
            <li>
              Every draft passes automated verification checks (all claim URLs must match
              supplied inputs, no invented numbers, no verbatim 12-word copying, and
              primary-source claims restricted to tier-1 publishers).
            </li>
            <li>
              AI-written text is never published automatically. Every brief requires human
              editor approval before appearing on the site.
            </li>
          </ul>
        </section>

        <section aria-labelledby="corrections-heading" className="border-t border-[var(--rule)] pt-8">
          <h2 id="corrections-heading" className="font-serif text-2xl">
            Corrections &amp; contact
          </h2>
          <p className="mt-3 max-w-[65ch] text-base leading-relaxed">
            Spotted an error, broken source link, or an active campus community we should list?
            Write to{" "}
            <a href={`mailto:${contactEmail}`}>{contactEmail}</a>. Substantive corrections
            are appended visibly below the affected entry.
          </p>
        </section>

        <section aria-labelledby="sources-list-heading" className="border-t border-[var(--rule)] pt-8">
          <h2 id="sources-list-heading" className="font-serif text-2xl">
            Active sources ({sources.length})
          </h2>
          <p className="mt-2 max-w-[65ch] text-sm text-[var(--muted)]">
            Every external feed and API used by The Tech Gazette is explicitly listed in{" "}
            <code>config/sources.yaml</code>. arXiv descriptive metadata is CC0; links go
            directly to each paper&apos;s abstract page, and inclusion implies no arXiv endorsement.
          </p>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">Active ingestion sources</caption>
              <thead>
                <tr className="border-b border-[var(--ink)]">
                  <th scope="col" className="py-2 pr-4">Source</th>
                  <th scope="col" className="py-2 pr-4">Desk</th>
                  <th scope="col" className="py-2 pr-4">Region</th>
                  <th scope="col" className="py-2 pr-4">Tier</th>
                  <th scope="col" className="py-2">Terms note</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((src) => (
                  <tr key={src.id} className="border-b border-[var(--rule)]">
                    <td className="py-2.5 pr-4 font-medium">
                      <a href={src.url} target="_blank" rel="noopener noreferrer">
                        {src.name}
                      </a>
                    </td>
                    <td className="py-2.5 pr-4 capitalize">{src.desk}</td>
                    <td className="py-2.5 pr-4 capitalize">{src.region}</td>
                    <td className="py-2.5 pr-4">{src.tier}</td>
                    <td className="py-2.5 text-[var(--muted)]">
                      {src.terms_note || "Official RSS / API"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </SiteChrome>
  );
}
