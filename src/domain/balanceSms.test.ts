import { describe, expect, it } from "vitest";
import {
  MAX_RECENT_BALANCE_SMS,
  formatBalanceSmsEntry,
  mergeAndPruneBalanceSms,
  parseBalanceSmsEntry,
  type AccountBalanceSmsRecord,
} from "@/domain/balanceSms";

function record(overrides: Partial<AccountBalanceSmsRecord> = {}): AccountBalanceSmsRecord {
  return {
    receivedAtMillis: 1_800_000_000_000,
    signature: "sms_abc",
    sender: "AD-HDFCBK-S",
    body: "Avl Bal INR 45,000.00 in your HDFC Bank A/c ending 4321",
    isBalanceOnlyAlert: true,
    ...overrides,
  };
}

describe("balance SMS entries", () => {
  it("round-trips an encoded entry", () => {
    const entry = formatBalanceSmsEntry(record());
    const parsed = parseBalanceSmsEntry(entry);
    expect(parsed).not.toBeNull();
    expect(parsed!.receivedAtMillis).toBe(1_800_000_000_000);
    expect(parsed!.isBalanceOnlyAlert).toBe(true);
    expect(parsed!.signature).toBe("sms_abc");
    expect(parsed!.sender).toBe("AD-HDFCBK-S");
    expect(parsed!.body).toContain("45,000.00");
  });

  it("falls back to plain text entries", () => {
    const parsed = parseBalanceSmsEntry("HDFC Bank\nAvl Bal INR 1,000");
    expect(parsed!.sender).toBe("HDFC Bank");
    expect(parsed!.body).toBe("Avl Bal INR 1,000");
  });

  it("keeps only the latest three after merging", () => {
    const existing = [
      formatBalanceSmsEntry(record({ receivedAtMillis: 3000, body: "three", signature: "sms_three" })),
      formatBalanceSmsEntry(record({ receivedAtMillis: 2000, body: "two", signature: "sms_two" })),
      formatBalanceSmsEntry(record({ receivedAtMillis: 1000, body: "one", signature: "sms_one" })),
    ];
    const { kept, dropped } = mergeAndPruneBalanceSms(existing, [
      record({ receivedAtMillis: 4000, body: "four", signature: "sms_four" }),
    ]);
    expect(kept).toHaveLength(MAX_RECENT_BALANCE_SMS);
    expect(kept.map((row) => row.body)).toEqual(["four", "three", "two"]);
    expect(dropped.map((row) => row.body)).toEqual(["one"]);
  });

  it("dedupes by signature or by identical body within two minutes", () => {
    const existing = [formatBalanceSmsEntry(record({ receivedAtMillis: 1000 }))];
    const sameSignature = mergeAndPruneBalanceSms(existing, [
      record({ receivedAtMillis: 9000, signature: "abc", body: "different body" }),
    ]);
    expect(sameSignature.kept).toHaveLength(1);

    const sameBody = mergeAndPruneBalanceSms(existing, [
      record({ receivedAtMillis: 90_000, signature: "other", body: record().body }),
    ]);
    expect(sameBody.kept).toHaveLength(1);

    const laterBody = mergeAndPruneBalanceSms(existing, [
      record({ receivedAtMillis: 500_000, signature: "other", body: record().body }),
    ]);
    expect(laterBody.kept).toHaveLength(2);
  });
});
