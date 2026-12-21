import { describe, expect, it } from "vitest";
import {
  validateDraftAgainstSources,
  type DraftSourceInput,
  type GeminiDraftResponse,
} from "@/lib/ai/draft";
import { loadPipelineConfig } from "@/lib/config";
import { classifyItem } from "@/lib/pipeline/classify";
import { applyPublisherCap, computeItemScore } from "@/lib/pipeline/rank";

const SOURCES: DraftSourceInput[] = [
  {
    url: "https://example.com/primary/launch",
    title: "Lunar relay satellite passes 14 thermal vacuum cycles",
    excerpt:
      "Engineers validated the 240 kilogram spacecraft bus across 14 thermal cycles before shipment.",
    publisher: "NASA",
    tier: 1,
    published_at: "2026-12-21T01:00:00Z",
  },
  {
    url: "https://example.com/press/coverage",
    title: "Small satellite bus completes qualification testing",
    excerpt: "Independent teams can mount payloads without redesigning avionics.",
    publisher: "TechCrunch",
    tier: 3,
    published_at: "2026-12-21T03:00:00Z",
  },
];

const VALID_SUMMARY_45_WORDS =
  "Spacecraft engineers finished fourteen thermal testing cycles for a standardised small-satellite frame weighing 240 kilograms. By keeping power and mechanical interfaces uniform across missions, university groups and commercial teams can attach specialised instruments directly to the flight bus without rebuilding core avionics hardware from scratch.";

function makeValidDraft(overrides?: Partial<GeminiDraftResponse>): GeminiDraftResponse {
  return {
    headline: "Standardised satellite frame clears 14 thermal qualification cycles",
    summary: VALID_SUMMARY_45_WORDS,
    why_it_matters: "Shared bus interfaces reduce custom engineering work for small orbital payloads.",
    claims: [
      {
        text: "The 240 kilogram bus completed 14 thermal cycles.",
        source_url: "https://example.com/primary/launch",
        status: "verified_primary",
      },
    ],
    insufficient_information: false,
    ...overrides,
  };
}

describe("Phase 4: Classify, rank, and Gemini draft verification", () => {
  it("classifies India entities and topics and enforces ranking publisher caps", () => {
    const config = loadPipelineConfig();
    const classified = classifyItem(
      {
        title: "Razorpay and NPCI roll out new UPI inference checks",
        excerpt: "Payment gateways in Bengaluru added latency telemetry.",
      },
      { desk: "world", region: "global" },
      config,
    );
    expect(classified.region).toBe("india");
    expect(classified.topics).toContain("ai");

    const nowMs = Date.parse("2026-12-21T12:00:00Z");
    const highScore = computeItemScore(
      {
        id: "1",
        source_id: "deepmind",
        desk: "frontiers",
        tier: 1,
        published_at: "2026-12-21T11:00:00Z",
        independent_sources: 4,
        topics: ["ai", "robotics", "semiconductors"],
      },
      config,
      nowMs,
    );
    const lowScore = computeItemScore(
      {
        id: "2",
        source_id: "blog",
        desk: "frontiers",
        tier: 4,
        published_at: "2026-12-19T11:00:00Z",
        independent_sources: 1,
        topics: [],
      },
      config,
      nowMs,
    );
    expect(highScore).toBeGreaterThan(lowScore);

    const capped = applyPublisherCap(
      [
        { id: "a", source_id: "tc" },
        { id: "b", source_id: "tc" },
        { id: "c", source_id: "tc" },
        { id: "d", source_id: "ars" },
      ],
      2,
      5,
    );
    expect(capped.map((i) => i.id)).toEqual(["a", "b", "d"]);
  });

  it("accepts a valid grounded draft and rejects invented numbers, unknown URLs, bad tier claims, and verbatim copying", () => {
    expect(validateDraftAgainstSources(makeValidDraft(), SOURCES).ok).toBe(true);

    // 1. Invented number ("99")
    const inventedNum = validateDraftAgainstSources(
      makeValidDraft({
        why_it_matters: "Shared interfaces cut integration costs by 99 percent.",
      }),
      SOURCES,
    );
    expect(inventedNum.ok).toBe(false);
    expect(inventedNum.reasons.some((r) => r.includes('invented number "99"'))).toBe(true);

    // 2. Unknown URL
    const unknownUrl = validateDraftAgainstSources(
      makeValidDraft({
        claims: [
          {
            text: "Bus passed 14 cycles.",
            source_url: "https://invented.example/made-up",
            status: "reported",
          },
        ],
      }),
      SOURCES,
    );
    expect(unknownUrl.ok).toBe(false);
    expect(unknownUrl.reasons.some((r) => r.includes("unknown claim source_url"))).toBe(true);

    // 3. verified_primary on tier 3 source
    const badTier = validateDraftAgainstSources(
      makeValidDraft({
        claims: [
          {
            text: "Teams can mount payloads.",
            source_url: "https://example.com/press/coverage",
            status: "verified_primary",
          },
        ],
      }),
      SOURCES,
    );
    expect(badTier.ok).toBe(false);
    expect(badTier.reasons.some((r) => r.includes("verified_primary"))).toBe(true);

    // 4. 12+ consecutive words copied from source excerpt
    const copiedDraft = validateDraftAgainstSources(
      makeValidDraft({
        why_it_matters:
          "Engineers validated the 240 kilogram spacecraft bus across 14 thermal cycles before shipment.",
      }),
      SOURCES,
    );
    expect(copiedDraft.ok).toBe(false);
    expect(copiedDraft.reasons.some((r) => r.includes("consecutive words"))).toBe(true);
  });
});
