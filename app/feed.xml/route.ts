import { getEditionViewData } from "@/lib/db/queries";
import { getKolkataDateString } from "@/lib/time";

export const revalidate = 900;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const siteUrl = (process.env.SITE_URL?.trim() || "http://localhost:3000").replace(/\/$/, "");
  const data = await getEditionViewData(getKolkataDateString());

  const itemsXml: string[] = [];

  for (const entry of data.the5) {
    const editionPath = data.editionDate ? `/day/${data.editionDate}` : "/";
    const link = `${siteUrl}${editionPath}#brief-${entry.position}`;
    const pubDate = data.editionPublishedAt
      ? new Date(data.editionPublishedAt).toUTCString()
      : new Date().toUTCString();

    itemsXml.push(`    <item>
      <title>${escapeXml(entry.draft.headline)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <description>${escapeXml(entry.draft.summary)}</description>
    </item>`);
  }

  const wireEntries = Object.values(data.wire).flat().slice(0, 15);
  for (const w of wireEntries) {
    itemsXml.push(`    <item>
      <title>${escapeXml(w.item.title)}</title>
      <link>${escapeXml(w.item.url)}</link>
      <guid isPermaLink="false">${escapeXml(w.item.canonical_url)}</guid>
      <pubDate>${escapeXml(new Date(w.item.published_at).toUTCString())}</pubDate>
      <description>${escapeXml(`${w.sourceName}${w.item.excerpt ? ` — ${w.item.excerpt}` : ""}`)}</description>
    </item>`);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>The Tech Gazette</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>Daily technology briefing and wire by Tomorrow, Inc.</description>
    <language>en</language>
    <atom:link href="${escapeXml(`${siteUrl}/feed.xml`)}" rel="self" type="application/rss+xml" />
${itemsXml.join("\n")}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=900, stale-while-revalidate=900",
    },
  });
}
