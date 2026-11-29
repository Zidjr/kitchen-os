import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InMemoryStorageAdapter, resolveRecipeMediaBlobKey } from "storage-local";
import { ALL_BLUEPRINT_VESSELS, BlueprintPlate } from "./media/BlueprintPlate.js";
import { RecipePlateMedia } from "./media/RecipePlateMedia.js";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("SLICE-12 Fog-of-War Blueprints & Cook & Snap to Unlock", () => {
  it("renders all 10 deterministic warm-ink SVG vessel blueprints", () => {
    expect(ALL_BLUEPRINT_VESSELS.length).toBe(10);
    for (const vessel of ALL_BLUEPRINT_VESSELS) {
      const { unmount } = render(<BlueprintPlate vessel={vessel} lang="en" />);
      const el = screen.getByTestId(`blueprint-plate-${vessel}`);
      expect(el.getAttribute("data-blueprint-vessel")).toBe(vessel);
      expect(el.querySelector("svg")).not.toBeNull();
      unmount();
    }
  });

  it("renders BlueprintPlate when recipe has no photo and unlocks immediately via Cook & Snap", async () => {
    const storage = new InMemoryStorageAdapter();
    const createUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:kitchen-os-test-1");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const onUnlocked = vi.fn();

    render(
      <RecipePlateMedia
        recipeId="meal_tahini_chicken"
        title="Tahini Chicken Bowl"
        slot="DINNER"
        storage={storage}
        showCaptureControls={true}
        onPhotoUnlocked={onUnlocked}
      />,
    );

    expect(screen.getByTestId("recipe-plate-blueprint-meal_tahini_chicken")).toBeTruthy();
    expect(screen.getByTestId("cook-snap-button-meal_tahini_chicken")).toBeTruthy();
    expect(screen.getByTestId("cook-snap-skip-meal_tahini_chicken")).toBeTruthy();

    const input = screen.getByTestId("cook-snap-input-meal_tahini_chicken") as HTMLInputElement;
    const fakePhoto = new File([new Uint8Array([82, 73, 70, 70, 1, 2, 3])], "plate.jpg", {
      type: "image/jpeg",
    });
    fireEvent.change(input, { target: { files: [fakePhoto] } });

    await waitFor(() => {
      expect(screen.getByTestId("recipe-plate-photo-meal_tahini_chicken")).toBeTruthy();
    });

    expect(createUrl).toHaveBeenCalled();
    expect(onUnlocked).toHaveBeenCalledWith(
      expect.objectContaining({
        blob_key: resolveRecipeMediaBlobKey("meal_tahini_chicken"),
        image_source: "user_photo",
      }),
    );

    const saved = await storage.getRecipeMediaBlob(resolveRecipeMediaBlobKey("meal_tahini_chicken"));
    expect(saved).not.toBeNull();
    expect(saved?.type).toBe("image/webp");
  });

  it("hydrates an existing persisted WebP blob automatically on reload", async () => {
    const storage = new InMemoryStorageAdapter();
    const key = resolveRecipeMediaBlobKey("meal_persisted_foul");
    await storage.saveRecipeMediaBlob(
      key,
      new Blob([new Uint8Array([82, 73, 70, 70, 9, 8, 7])], { type: "image/webp" }),
    );
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:kitchen-os-reloaded");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    render(
      <RecipePlateMedia
        recipeId="meal_persisted_foul"
        title="Spiced Foul Bowl"
        media={{ blob_key: key, image_source: "user_photo", blueprint_vessel: "bowl" }}
        storage={storage}
        showCaptureControls={true}
      />,
    );

    await waitFor(() => {
      const img = screen.getByTestId("recipe-plate-photo-meal_persisted_foul") as HTMLImageElement;
      expect(img.getAttribute("src")).toBe("blob:kitchen-os-reloaded");
    });
  });

  it("supports prominent Skip for Now without guilt or blocking", () => {
    const onSkip = vi.fn();
    render(
      <RecipePlateMedia
        recipeId="meal_skip_test"
        title="Skip Test Bowl"
        lang="ar"
        showCaptureControls={true}
        onSkipCapture={onSkip}
      />,
    );

    fireEvent.click(screen.getByTestId("cook-snap-skip-meal_skip_test"));
    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/تم الاحتفاظ بالمخطط/)).toBeTruthy();
  });
});
