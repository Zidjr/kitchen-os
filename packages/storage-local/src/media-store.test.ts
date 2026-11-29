import { describe, expect, it } from "vitest";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import {
  computeCenterCrop4x3,
  encodeImageTo4x3Webp,
  resolveRecipeMediaBlobKey,
} from "./media-store.js";
import { InMemoryStorageAdapter } from "./memory-adapter.js";
import { DexieStorageAdapter } from "./dexie-adapter.js";
import { createSpyStoragePort } from "./port.js";

describe("SLICE-12 Recipe Media 4:3 WebP Store", () => {
  it("computes deterministic 4:3 center-crop rectangles clamped to <= 960x720", () => {
    const wide = computeCenterCrop4x3(1920, 1080);
    expect(wide.sw / wide.sh).toBeCloseTo(4 / 3, 2);
    expect(wide.sx).toBe(240);
    expect(wide.sy).toBe(0);
    expect(wide.targetWidth).toBe(960);
    expect(wide.targetHeight).toBe(720);

    const portrait = computeCenterCrop4x3(1000, 1600);
    expect(portrait.sw).toBe(1000);
    expect(portrait.sh).toBe(750);
    expect(portrait.sx).toBe(0);
    expect(portrait.sy).toBe(425);
    expect(portrait.targetWidth).toBeLessThanOrEqual(960);
    expect(portrait.targetHeight).toBeLessThanOrEqual(720);
    expect(portrait.targetWidth / portrait.targetHeight).toBeCloseTo(4 / 3, 5);

    const small = computeCenterCrop4x3(400, 300);
    expect(small.targetWidth).toBe(400);
    expect(small.targetHeight).toBe(300);
  });

  it("encodes arbitrary image blobs into image/webp within 960x720 4:3 bounds", async () => {
    const raw = new Blob([new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4])], { type: "image/jpeg" });
    const encoded = await encodeImageTo4x3Webp(raw);
    expect(encoded.mimeType).toBe("image/webp");
    expect(encoded.blob.type).toBe("image/webp");
    expect(encoded.width).toBeLessThanOrEqual(960);
    expect(encoded.height).toBeLessThanOrEqual(720);
    expect(encoded.width / encoded.height).toBeCloseTo(4 / 3, 5);
  });

  it("persists, reads, and deletes WebP blobs in InMemoryStorageAdapter and SpyStoragePort", async () => {
    const spy = createSpyStoragePort(new InMemoryStorageAdapter());
    const key = resolveRecipeMediaBlobKey("meal_chicken_tahini_bowl");
    const sample = new Blob([new Uint8Array([10, 20, 30, 40])], { type: "image/webp" });

    expect(await spy.getRecipeMediaBlob(key)).toBeNull();
    await spy.saveRecipeMediaBlob(key, sample);

    const loaded = await spy.getRecipeMediaBlob(key);
    expect(loaded).not.toBeNull();
    expect(loaded?.type).toBe("image/webp");
    expect(new Uint8Array(await loaded!.arrayBuffer())).toEqual(new Uint8Array([10, 20, 30, 40]));

    await spy.deleteRecipeMediaBlob(key);
    expect(await spy.getRecipeMediaBlob(key)).toBeNull();
    expect(spy.calls.map((c) => c.method)).toEqual([
      "getRecipeMediaBlob",
      "saveRecipeMediaBlob",
      "getRecipeMediaBlob",
      "deleteRecipeMediaBlob",
      "getRecipeMediaBlob",
    ]);
  });

  it("persists WebP blobs across Dexie IndexedDB close + reopen cycles", async () => {
    const sharedFactory = new IDBFactory();
    const dbName = "kitchen_os_media_reopen_verify";
    const key = resolveRecipeMediaBlobKey("comp_foul_batch_pot");
    const bytes = new Uint8Array([82, 73, 70, 70, 99, 88, 77, 66]);

    const adapter1 = new DexieStorageAdapter({
      dbName,
      indexedDB: sharedFactory,
      IDBKeyRange,
    });
    await adapter1.saveRecipeMediaBlob(key, new Blob([bytes], { type: "image/png" }));
    expect(adapter1.listObjectStoreNames()).toContain("recipe_media");
    adapter1.close();

    const adapter2 = new DexieStorageAdapter({
      dbName,
      indexedDB: sharedFactory,
      IDBKeyRange,
    });
    try {
      const restored = await adapter2.getRecipeMediaBlob(key);
      expect(restored).not.toBeNull();
      expect(restored?.type).toBe("image/webp");
      expect(new Uint8Array(await restored!.arrayBuffer())).toEqual(bytes);

      await adapter2.deleteRecipeMediaBlob(key);
      expect(await adapter2.getRecipeMediaBlob(key)).toBeNull();
    } finally {
      adapter2.close();
    }
  });
});
