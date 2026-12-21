import { afterEach, describe, expect, it, vi } from "vitest";
import { isAllowedEditorEmail, requireEditor, UnauthorizedEditorError } from "@/lib/auth/admin";
import { parseCsvRecords } from "@/lib/csv";

describe("Phase 5: Admin allow-list and CSV parsing", () => {
  const originalAllowlist = process.env.EDITOR_EMAILS;

  afterEach(() => {
    process.env.EDITOR_EMAILS = originalAllowlist;
    vi.restoreAllMocks();
  });

  it("permits only allow-listed EDITOR_EMAILS and refuses non-editors", async () => {
    process.env.EDITOR_EMAILS = "chief@tomorrowinc.example, desk@tomorrowinc.example";

    expect(isAllowedEditorEmail("CHIEF@tomorrowinc.example")).toBe(true);
    expect(isAllowedEditorEmail("stranger@example.com")).toBe(false);
    expect(isAllowedEditorEmail(null)).toBe(false);

    // Without authenticated Supabase session, requireEditor must throw UnauthorizedEditorError
    await expect(requireEditor()).rejects.toBeInstanceOf(UnauthorizedEditorError);
  });

  it("parses CSV records with quoted commas and missing optional fields", () => {
    const csv = `title,organisation,category,field,work_mode,compensation,deadline,official_url
"AI Systems Grant","Open Lab, Inc.",grant,Systems,,,2026-12-30,https://example.org/grant`;
    const records = parseCsvRecords(csv);
    expect(records).toHaveLength(1);
    expect(records[0]?.title).toBe("AI Systems Grant");
    expect(records[0]?.organisation).toBe("Open Lab, Inc.");
    expect(records[0]?.work_mode).toBe("");
    expect(records[0]?.compensation).toBe("");
  });
});
