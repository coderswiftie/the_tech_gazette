import { readFileSync } from "node:fs";
import path from "node:path";
import { DailyEditionView } from "@/components/DailyEditionView";
import { SiteChrome } from "@/components/SiteChrome";
import { getEditionViewData, type TodayViewData } from "@/lib/db/queries";
import {
  formatKolkataTimestamp,
  formatUtilityDate,
  getKolkataDateString,
  getNowMs,
} from "@/lib/time";

export const revalidate = 300;

function loadE2EFixtureIfSet(): TodayViewData | null {
  if (process.env.ALLOW_E2E_FIXTURE !== "1" || !process.env.E2E_FIXTURE_FILE) {
    return null;
  }
  const safePath = path.resolve(process.cwd(), "tests/fixtures", process.env.E2E_FIXTURE_FILE);
  return JSON.parse(readFileSync(/*turbopackIgnore: true*/ safePath, "utf8")) as TodayViewData;
}

export default async function TodayPage() {
  const nowMs = getNowMs();
  const todayStr = getKolkataDateString(new Date(nowMs));
  const data = loadE2EFixtureIfSet() ?? (await getEditionViewData(todayStr));
  const displayDate = data.editionDate ?? data.requestedDate;

  return (
    <SiteChrome
      currentPath="/"
      utilityDateLabel={formatUtilityDate(displayDate)}
      lastUpdatedLabel={
        data.lastUpdatedAt ? formatKolkataTimestamp(data.lastUpdatedAt) : undefined
      }
    >
      <DailyEditionView data={data} nowMs={nowMs} />
    </SiteChrome>
  );
}
