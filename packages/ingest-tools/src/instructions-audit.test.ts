import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { RecipeBundle } from "food-core";

describe("egypt-starter-bundle.json full bilingual tool-explicit instructions audit", () => {
  it("provides complete EN + Egyptian AR tool-explicit instructions for every component and meal", () => {
    const bundlePath = resolve(process.cwd(), "bundles", "egypt-starter-bundle.json");
    const bundle = JSON.parse(readFileSync(bundlePath, "utf8")) as RecipeBundle;

    expect(bundle.components.length).toBeGreaterThanOrEqual(8);
    expect(bundle.meals.length).toBeGreaterThanOrEqual(18);

    for (const component of bundle.components) {
      expect(
        component.instructions?.length ?? 0,
        `component ${component.id}`,
      ).toBeGreaterThanOrEqual(2);
      for (const step of component.instructions ?? []) {
        expect(step.title_en.trim().length).toBeGreaterThan(2);
        expect(step.title_ar.trim().length).toBeGreaterThan(2);
        expect(step.text_en.trim().length).toBeGreaterThan(10);
        expect(step.text_ar.trim().length).toBeGreaterThan(10);
        expect(step.tool_used.trim().length).toBeGreaterThan(2);
      }
    }

    for (const meal of bundle.meals) {
      expect(meal.instructions?.length ?? 0, `meal ${meal.id}`).toBeGreaterThanOrEqual(2);
      for (const step of meal.instructions ?? []) {
        expect(step.title_en.trim().length).toBeGreaterThan(2);
        expect(step.title_ar.trim().length).toBeGreaterThan(2);
        expect(step.text_en.trim().length).toBeGreaterThan(10);
        expect(step.text_ar.trim().length).toBeGreaterThan(10);
        expect(step.tool_used.trim().length).toBeGreaterThan(2);
      }
    }
  });
});
