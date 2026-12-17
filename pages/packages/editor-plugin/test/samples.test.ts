import { getCatalog, createFromTemplate, isSampleAssetId, mapAssetIds, sampleAssetIds } from "@tololink-pages/core";
import { describe, expect, it } from "vitest";
import { SAMPLE_IMAGES } from "../src/samples/images.generated";
import { sampleFile } from "../src/samples";

describe("template pictures", () => {
  const used = new Set(getCatalog().templates.flatMap((t) => sampleAssetIds(createFromTemplate(t.template_id))));

  it("ships a picture for every sample id a template uses, and no others", () => {
    expect([...used].sort()).toEqual(Object.keys(SAMPLE_IMAGES).sort());
  });

  it("ships images the host will accept (WebP, well under the upload limit)", () => {
    for (const [id, image] of Object.entries(SAMPLE_IMAGES)) {
      expect(isSampleAssetId(id)).toBe(true);
      expect(image.type).toBe("image/webp");
      expect(image.data.length * 0.75, id).toBeLessThan(120 * 1024);
      const file = sampleFile(image);
      expect(file.type).toBe("image/webp");
      expect(file.size).toBe(Math.floor((image.data.length * 3) / 4) - (image.data.endsWith("==") ? 2 : image.data.endsWith("=") ? 1 : 0));
    }
  });

  it("swaps or removes asset ids anywhere in a document", () => {
    const doc = { a: { avatar_asset_id: "tpl_x", name: "tpl_x" }, items: [{ asset_id: "tpl_y" }, { asset_id: "a_real" }, { asset_id: null }] };
    expect(sampleAssetIds(doc)).toEqual(["tpl_x", "tpl_y"]);
    const out = mapAssetIds(doc, (id) => (isSampleAssetId(id) ? (id === "tpl_x" ? "a_1" : null) : id));
    expect(out).toEqual({ a: { avatar_asset_id: "a_1", name: "tpl_x" }, items: [{ asset_id: null }, { asset_id: "a_real" }, { asset_id: null }] });
    expect(doc.a.avatar_asset_id).toBe("tpl_x");
  });
});
