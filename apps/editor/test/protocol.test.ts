import { describe, expect, it } from "vitest";
import { isPreviewMessage } from "../src/preview/protocol";

describe("preview protocol", () => {
  it("accepts only render messages", () => {
    expect(isPreviewMessage({ type: "tololink-pages:render", doc: {}, context: {} })).toBe(true);
    expect(isPreviewMessage({ type: "other" })).toBe(false);
    expect(isPreviewMessage("tololink-pages:render")).toBe(false);
    expect(isPreviewMessage(null)).toBe(false);
  });
});
