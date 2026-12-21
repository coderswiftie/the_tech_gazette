import { loadSourcesConfig } from "@/lib/config";
import { getAdapter } from "@/lib/ingest/adapters";

interface CheckReport {
  id: string;
  name: string;
  adapter: string;
  ok: boolean;
  itemCount: number;
  recent30dCount: number;
  error?: string;
}

async function main() {
  const sources = loadSourcesConfig();
  const strict = process.argv.includes("--strict");
  const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const reports: CheckReport[] = [];

  for (const source of sources) {
    if (!source.enabled) {
      console.log(`[skip] ${source.id} (disabled)`);
      continue;
    }

    try {
      const adapter = getAdapter(source.adapter);
      const { raw } = await adapter.fetch(source, {});
      let parsedCount = 0;
      let recentCount = 0;

      for (const entry of raw) {
        const item = adapter.parse(entry, source);
        if (!item) continue;
        parsedCount++;
        const ts = Date.parse(item.published_at);
        if (!Number.isNaN(ts) && ts >= thirtyDaysAgoMs) {
          recentCount++;
        }
      }

      const ok = parsedCount > 0 && recentCount > 0;
      reports.push({
        id: source.id,
        name: source.name,
        adapter: source.adapter,
        ok,
        itemCount: parsedCount,
        recent30dCount: recentCount,
        error: ok
          ? undefined
          : parsedCount === 0
            ? "No items parsed"
            : "No items within last 30 days",
      });
    } catch (err) {
      reports.push({
        id: source.id,
        name: source.name,
        adapter: source.adapter,
        ok: false,
        itemCount: 0,
        recent30dCount: 0,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  console.table(reports);
  const failed = reports.filter((r) => !r.ok);
  if (failed.length > 0) {
    console.error(`\n${failed.length} source(s) failed check:`);
    for (const f of failed) {
      console.error(`- ${f.id} (${f.adapter}): ${f.error}`);
    }
    if (strict) process.exit(1);
  } else {
    console.log(`\nAll ${reports.length} enabled sources passed.`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
