import { expect, test } from "@playwright/test";

test.describe("SLICE-15 Wake-Locked Cook & Batch Mode Cockpit", () => {
  test("renders large-type guided steps, floating burner timer, sensory drawer, and Pro Card ticket", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?view=batch");
    await expect(page.getByTestId("cockpit-active-stage")).toBeVisible();
    await expect(page.getByTestId("cockpit-thumb-footer")).toBeVisible();

    const overflowMobile = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflowMobile).toBe(false);

    await page.getByTestId("sensory-doneness-toggle").click();
    await expect(page.getByTestId("sensory-doneness-panel")).toBeVisible();

    await page.getByTestId("cockpit-density-toggle").click();
    await expect(page.getByTestId("pro-card-chefs-ticket")).toBeVisible();

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByTestId("cockpit-ingredient-rail")).toBeVisible();
  });
});
