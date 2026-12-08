import { describe, expect, it } from "vitest";
import {
  buildTransactionsCsv,
  escapeCsvField,
  parseCsv,
  parseTransactionsCsv,
  suggestCsvFileName,
} from "@/domain/csv";
import type { ExpenseTransaction } from "@/domain/models";

function tx(overrides: Partial<ExpenseTransaction> = {}): ExpenseTransaction {
  return {
    id: crypto.randomUUID(),
    userId: "u1",
    userName: "Ritesh",
    householdId: "",
    title: "BigBasket",
    amount: 1234.5,
    type: "EXPENSE",
    category: "Groceries",
    accountName: "HDFC",
    paymentMode: "UPI",
    tags: ["family", "sms-auto"],
    notes: "",
    visibility: "PERSONAL",
    smsSignature: "",
    linkedSmsSignatures: [],
    rawSmsSender: "",
    rawSmsBody: "",
    rawSmsReceivedAtMillis: 0,
    linkedRawSmsMessages: [],
    referenceNumber: "REF123",
    isExcludedFromExpense: false,
    refundedAmount: 0,
    linkedRefundIds: [],
    refundOfTransactionId: "",
    transactionDateMillis: new Date(2026, 0, 10, 14, 30, 5).getTime(),
    memberUids: [],
    createdAtMillis: null,
    updatedAtMillis: null,
    ...overrides,
  };
}

describe("csv export", () => {
  it("escapes quotes, commas, and newlines", () => {
    expect(escapeCsvField("plain")).toBe("plain");
    expect(escapeCsvField("a,b")).toBe('"a,b"');
    expect(escapeCsvField('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvField("line\nbreak")).toBe("line break");
  });

  it("writes the Android column layout", () => {
    const csv = buildTransactionsCsv([tx()], "₹");
    const [header, row] = csv.trimEnd().split("\n");
    expect(header).toBe(
      "Date,Time,Merchant,Category,Type,Amount,Currency,Payment Mode,Account,Scope,Member,Reference,Tags",
    );
    expect(row).toBe(
      "2026-01-10,14:30:05,BigBasket,Groceries,EXPENSE,1234.50,₹,UPI,HDFC,Personal,Ritesh,REF123,family",
    );
  });

  it("suggests a file name from the period label", () => {
    expect(suggestCsvFileName("Jan 2026")).toBe("onefamily_transactions_jan_2026.csv");
    expect(suggestCsvFileName("")).toBe("onefamily_transactions_all_time.csv");
  });
});

describe("csv import", () => {
  it("parses quoted rows", () => {
    expect(parseCsv('a,b\n"x,y","say ""hi"""\n')).toEqual([
      ["a", "b"],
      ["x,y", 'say "hi"'],
    ]);
  });

  it("round-trips exported transactions", () => {
    const csv = buildTransactionsCsv([tx()], "₹");
    const result = parseTransactionsCsv(csv);
    expect(result.errors).toEqual([]);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].title).toBe("BigBasket");
    expect(result.rows[0].amount).toBe(1234.5);
    expect(result.rows[0].accountName).toBe("HDFC");
    expect(result.rows[0].paymentMode).toBe("UPI");
    expect(result.rows[0].tags).toEqual(["family"]);
    expect(result.rows[0].dateMillis).toBe(new Date(2026, 0, 10, 14, 30, 5).getTime());
  });

  it("skips invalid rows and reports them", () => {
    const csv = [
      "Date,Amount,Merchant",
      "2026-01-01,100,Coffee",
      "not-a-date,50,Broken",
      "2026-01-02,,NoAmount",
    ].join("\n");
    const result = parseTransactionsCsv(csv);
    expect(result.rows).toHaveLength(1);
    expect(result.skipped).toBe(2);
    expect(result.errors).toHaveLength(2);
  });

  it("requires date and amount columns", () => {
    const result = parseTransactionsCsv("Foo,Bar\n1,2");
    expect(result.rows).toHaveLength(0);
    expect(result.errors[0]).toMatch(/Date or Amount/);
  });
});
