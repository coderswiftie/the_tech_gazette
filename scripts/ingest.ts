import { createServiceClient } from "@/lib/db/clients";
import type { AdapterType } from "@/lib/db/types";
import { runIngestion } from "@/lib/ingest/runner";

async function triggerRevalidate(): Promise<void> {
  const siteUrl = process.env.SITE_URL?.trim();
  const secret = process.env.REVALIDATE_SECRET?.trim();
  if (!siteUrl || !secret) return;

  try {
    const res = await fetch(`${siteUrl.replace(/\/$/, "")}/api/revalidate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-revalidate-secret": secret,
      },
      body: JSON.stringify({ paths: ["/", "/about/sources", "/feed.xml"] }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.warn(`[ingest] Revalidate returned HTTP ${res.status}`);
    }
  } catch (err) {
    console.warn("[ingest] Revalidate request failed:", err);
  }
}

async function main() {
  const adaptersArg = process.argv.find((a) => a.startsWith("--adapters="));
  const adapters: AdapterType[] = adaptersArg
    ? (adaptersArg.replace("--adapters=", "").split(",") as AdapterType[])
    : ["rss", "hackernews", "github"];

  const supabase = createServiceClient();
  const result = await runIngestion({
    supabase,
    jobName: `ingest:${adapters.join(",")}`,
    adapters,
  });

  console.log("Ingestion finished:", JSON.stringify(result, null, 2));
  await triggerRevalidate();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
