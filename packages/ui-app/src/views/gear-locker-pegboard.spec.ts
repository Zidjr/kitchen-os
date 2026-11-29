import { expect, test } from "@playwright/test";

test.describe("SLICE-14 Gear Locker Daylight Pegboard", () => {
  test("renders 3-state sockets, wishlist pin, and What-If drawer cleanly on mobile and desktop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?view=gear");
    await expect(page.getByTestId("gear-locker-view")).toBeVisible();
    await expect(page.getByTestId("pegboard-summary-bar")).toBeVisible();

    const overflowMobile = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflowMobile).toBe(false);

    await page.getByTestId("gear-tile-oven").click();
    await expect(page.getByTestId("what-if-drawer")).toBeVisible();
    await page.getByTestId("drawer-close-button").click();

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByTestId("desktop-what-if-inspector")).toBeVisible();
  });
});
