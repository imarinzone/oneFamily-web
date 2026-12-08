import { describe, expect, it } from "vitest";
import { resolveTheme } from "@/state/theme";

describe("resolveTheme", () => {
  it("uses light in light mode regardless of the OS setting", () => {
    expect(resolveTheme("light", true, true)).toBe("light");
  });

  it("uses dark in dark mode", () => {
    expect(resolveTheme("dark", false, false)).toBe("dark");
  });

  it("switches to amoled only in dark theme", () => {
    expect(resolveTheme("dark", true, false)).toBe("amoled");
    expect(resolveTheme("light", true, false)).toBe("light");
  });

  it("follows the OS setting in system mode", () => {
    expect(resolveTheme("system", false, true)).toBe("dark");
    expect(resolveTheme("system", false, false)).toBe("light");
  });
});
