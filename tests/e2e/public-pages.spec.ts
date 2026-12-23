import { expect, test } from "@playwright/test";

test.describe("The Tech Gazette public pages", () => {
  test("renders Today view cleanly with no horizontal overflow and working interactions", async ({
    page,
  }, testInfo) => {
    await page.goto("/");

    await expect(page.locator("header")).toContainText("The Tech Gazette");
    await expect(page.locator("figure.hero-plate")).toBeVisible();
    await expect(page.getByRole("heading", { name: /The 5/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: "The Wire" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Research" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Opportunities" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Communities" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Build list" })).toBeVisible();

    // Verify no horizontal overflow at 375, 768, and 1440 px
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasOverflow).toBe(false);

    // If fixture data is loaded, verify interactive Go deeper & India filter
    const goDeeperSummary = page.locator("details.go-deeper summary").first();
    if ((await goDeeperSummary.count()) > 0) {
      await goDeeperSummary.click();
      await expect(page.locator("details.go-deeper").first()).toHaveAttribute("open", "");
    }

    // Wait for client hydration, then toggle India filter
    const indiaBtn = page.getByRole("button", { name: "India" });
    await indiaBtn.click();
    await expect(indiaBtn).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByText("Browser vendors publish shared interoperability roadmap"),
    ).toBeHidden();

    await page.screenshot({
      path: `test-results/today-${testInfo.project.name}.png`,
      fullPage: true,
    });
  });

  test("renders Communities directory filters, Archive, About/Sources, and RSS", async ({
    page,
  }) => {
    await page.goto("/communities");
    await expect(page.getByRole("heading", { name: /Communities/i })).toBeVisible();
    await page.selectOption("#filter-place", "india");
    await expect(page.getByText("FOSS United")).toBeVisible();

    await page.goto("/about/sources");
    await expect(page.getByRole("heading", { name: /About The Tech Gazette/i })).toBeVisible();
    await expect(page.getByText("Tomorrow, Inc.").first()).toBeVisible();

    await page.goto("/day");
    await expect(page.getByRole("heading", { name: /Edition archive/i })).toBeVisible();

    const rssRes = await page.request.get("/feed.xml");
    expect(rssRes.status()).toBe(200);
    expect(await rssRes.text()).toContain("<rss version=\"2.0\"");
  });
});
