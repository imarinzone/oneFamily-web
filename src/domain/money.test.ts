import { describe, expect, it } from "vitest";
import { formatCompactCurrency, formatCurrency } from "@/domain/money";

describe("formatCurrency", () => {
  it("uses Indian digit grouping", () => {
    expect(formatCurrency(1234567)).toBe("₹12,34,567");
    expect(formatCurrency(100000)).toBe("₹1,00,000");
  });

  it("drops decimals for whole amounts", () => {
    expect(formatCurrency(1240)).toBe("₹1,240");
  });

  it("keeps up to two decimals for fractional amounts", () => {
    expect(formatCurrency(1240.5)).toBe("₹1,240.5");
    expect(formatCurrency(99.99)).toBe("₹99.99");
  });

  it("supports other currency symbols", () => {
    expect(formatCurrency(1250, "$")).toBe("$1,250");
  });

  it("handles invalid numbers", () => {
    expect(formatCurrency(Number.NaN)).toBe("₹0");
  });
});

describe("formatCompactCurrency", () => {
  it("compacts thousands and lakhs", () => {
    expect(formatCompactCurrency(1500)).toBe("₹1.5k");
    expect(formatCompactCurrency(250000)).toBe("₹2.5L");
    expect(formatCompactCurrency(0)).toBe("₹0");
  });
});
