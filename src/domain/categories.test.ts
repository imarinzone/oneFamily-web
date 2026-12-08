import { describe, expect, it } from "vitest";
import {
  categoryAccentColor,
  isIncomeCategory,
  isSelfTransferCategory,
  normalizeCategory,
} from "@/domain/categories";

describe("normalizeCategory", () => {
  it("maps aliases to canonical categories", () => {
    expect(normalizeCategory("salary")).toBe("Salary & Income");
    expect(normalizeCategory("Food")).toBe("Food & Dining");
    expect(normalizeCategory("grocery")).toBe("Groceries");
    expect(normalizeCategory("utilities")).toBe("Bills & Utilities");
    expect(normalizeCategory("own account transfer")).toBe("Self Transfer");
  });

  it("collapses unknown-ish names", () => {
    expect(normalizeCategory("")).toBe("Unknown");
    expect(normalizeCategory("  ")).toBe("Unknown");
    expect(normalizeCategory("misc")).toBe("Unknown");
  });

  it("preserves genuine custom categories", () => {
    expect(normalizeCategory("Pet Care")).toBe("Pet Care");
  });

  it("is case-insensitive for canonical names", () => {
    expect(normalizeCategory("groceries")).toBe("Groceries");
    expect(normalizeCategory("SHOPPING")).toBe("Shopping");
  });

  it("truncates very long input", () => {
    expect(normalizeCategory("x".repeat(120))).toHaveLength(60);
  });
});

describe("category predicates", () => {
  it("detects income categories", () => {
    expect(isIncomeCategory("Salary & Income")).toBe(true);
    expect(isIncomeCategory("cashback")).toBe(true);
    expect(isIncomeCategory("Groceries")).toBe(false);
  });

  it("detects self transfers", () => {
    expect(isSelfTransferCategory("Self Transfer")).toBe(true);
    expect(isSelfTransferCategory("self-transfer")).toBe(true);
    expect(isSelfTransferCategory("Shopping")).toBe(false);
  });

  it("returns distinct accent colors", () => {
    expect(categoryAccentColor("Groceries")).not.toBe(categoryAccentColor("Food & Dining"));
    expect(categoryAccentColor("Unknown")).toBe("#64748B");
  });
});
