import { describe, expect, it } from "vitest";
import { mergeCategories } from "@/domain/categories";
import { parseSpaceSeparatedTags } from "@/domain/tags";

describe("parseSpaceSeparatedTags", () => {
  it("splits, dedupes case-insensitively, and caps the list", () => {
    expect(parseSpaceSeparatedTags("family monthly #trip family")).toEqual([
      "family",
      "monthly",
      "trip",
    ]);
    expect(parseSpaceSeparatedTags("a b c d", 2)).toEqual(["a", "b"]);
    expect(parseSpaceSeparatedTags("   ")).toEqual([]);
  });
});

describe("mergeCategories", () => {
  it("appends unique custom categories after the built-ins", () => {
    const merged = mergeCategories([
      { name: "Pet Care", emoji: "🐾" },
      { name: "groceries", emoji: "" }, // duplicate of a built-in, case-insensitive
      { name: "  ", emoji: "" },
      { name: "Pet Care", emoji: "🐶" }, // duplicate custom
    ]);
    expect(merged.filter((row) => row.toLowerCase() === "pet care")).toEqual(["Pet Care"]);
    expect(merged.filter((row) => row.toLowerCase() === "groceries")).toHaveLength(1);
    expect(merged[merged.length - 1]).toBe("Pet Care");
  });
});
