import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  computeCenterCrop4x3,
  DexieKitchenStore,
  encodeImageTo4x3Webp,
  MemoryKitchenStore,
  resolveRecipeMediaBlobKey,
} from "./index.js";

describe("media-store 4:3 WebP helpers", () => {
  it("computes bounded 4:3 center-crop rectangles", () => {
    const wide = computeCenterCrop4x3(1920, 1080);
    expect(wide.targetWidth).toBe(960);
    expect(wide.targetHeight).toBe(720);
    expect(wide.sw / wide.sh).toBeCloseTo(4 / 3, 2);

    const tall = computeCenterCrop4x3(800, 1200);
    expect(tall.targetWidth / tall.targetHeight).toBeCloseTo(4 / 3, 2);
  });

  it("encodes and persists WebP blobs in Memory and Dexie stores", async () => {
    const sample = new Blob([new Uint8Array([1, 2, 3, 4, 5])], { type: "image/jpeg" });
    const encoded = await encodeImageTo4x3Webp(sample);
    expect(encoded.mimeType).toBe("image/webp");
    expect(resolveRecipeMediaBlobKey("rec_1")).toBe("recipe_media:rec_1");

    const stores = [
      new MemoryKitchenStore(),
      new DexieKitchenStore(`kitchen_os_v2_media_${Date.now()}`),
    ];

    for (const store of stores) {
      const key = await store.saveRecipePhoto("rec_chicken_rice_bowl", sample);
      expect(key).toBe("recipe_media:rec_chicken_rice_bowl");
      const retrieved = await store.getRecipePhoto(key);
      expect(retrieved).not.toBeNull();
      expect(retrieved?.type).toBe("image/webp");
    }
  });
});
