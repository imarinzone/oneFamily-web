import { describe, expect, it } from "vitest";
import { encodeInvitePayload, parseInviteCode } from "@/domain/familyQr";

describe("family invite QR codec", () => {
  it("round-trips a payload", () => {
    const payload = encodeInvitePayload("fam1ly", "Sharma Family");
    expect(payload).toBe("onefamily://join?code=FAM1LY&name=Sharma%20Family");
    expect(parseInviteCode(payload)).toBe("FAM1LY");
  });

  it("parses web links and key-value snippets", () => {
    expect(parseInviteCode("https://example.com/join?code=abc123")).toBe("ABC123");
    expect(parseInviteCode("Join us! code: XY12Z")).toBe("XY12Z");
    expect(parseInviteCode("invite code=Q7W8E9 next")).toBe("Q7W8E9");
  });

  it("parses bare codes with dashes or spaces", () => {
    expect(parseInviteCode("ABC123")).toBe("ABC123");
    expect(parseInviteCode("ABC-123")).toBe("ABC123");
    expect(parseInviteCode("ab 12 34")).toBe("AB1234");
  });

  it("rejects unrelated text", () => {
    expect(parseInviteCode("")).toBeNull();
    expect(parseInviteCode("Your OTP is 123456")).toBeNull();
    expect(parseInviteCode("hello world")).toBeNull();
  });
});
