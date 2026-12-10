import { describe, expect, it } from "vitest";
import { isValidSlug, slugify } from "../src";

describe("slugs", () => {
  it("accepts what the renderer accepts", () => {
    for (const ok of ["abc", "abebe-kebede", "shop_2", "a".repeat(64)]) expect(isValidSlug(ok)).toBe(true);
    for (const bad of ["", "ab", "-abc", "abc-", "Abc", "ab c", "a".repeat(65), "../x", "ሰላም"]) expect(isValidSlug(bad)).toBe(false);
  });

  it("suggests a slug from a page name", () => {
    expect(slugify("Abebe's Café")).toBe("abebes-cafe");
    expect(slugify("  Spring   sale 2026! ")).toBe("spring-sale-2026");
    expect(slugify("ሰላም ካፌ")).toBe("");
    expect(slugify("A")).toBe("");
    const long = slugify("word ".repeat(30));
    expect(long.length).toBeLessThanOrEqual(64);
    expect(isValidSlug(long)).toBe(true);
  });
});
