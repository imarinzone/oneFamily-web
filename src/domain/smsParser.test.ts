import { describe, expect, it } from "vitest";
import { parseBankSms } from "@/domain/smsParser";

const REFERENCE = new Date(2026, 5, 15, 10).getTime();

describe("bank SMS parser", () => {
  it("parses a UPI debit", () => {
    const parsed = parseBankSms(
      "Dear Customer, Rs.1,234.50 debited from A/c XX1234 on 05-01-26 to VPA swiggy@axisbank. Ref 123456789012.",
      REFERENCE,
    );
    expect(parsed).not.toBeNull();
    expect(parsed!.amount).toBe(1234.5);
    expect(parsed!.type).toBe("EXPENSE");
    expect(parsed!.bankName).toBe("Axis Bank");
    expect(parsed!.merchant).toBe("swiggy@axisbank");
    expect(parsed!.reference).toBe("123456789012");
    expect(parsed!.accountLast4).toBe("1234");
    expect(new Date(parsed!.dateMillis).getDate()).toBe(5);
  });

  it("parses a salary credit", () => {
    const parsed = parseBankSms(
      "Rs 85,000 credited to your HDFC Bank A/c ending 4321 on 01-Jan-2026. Salary. Ref SAL2026.",
      REFERENCE,
    );
    expect(parsed!.amount).toBe(85000);
    expect(parsed!.type).toBe("INCOME");
    expect(parsed!.bankName).toBe("HDFC Bank");
    expect(parsed!.accountLast4).toBe("4321");
  });

  it("ignores the available balance amount", () => {
    const parsed = parseBankSms(
      "INR 500.00 spent on your ICICI Bank Credit Card XX8890 at Amazon on 10-02-26. Avl Bal INR 45,000.00",
      REFERENCE,
    );
    expect(parsed!.amount).toBe(500);
    expect(parsed!.merchant).toBe("Amazon");
    expect(parsed!.type).toBe("EXPENSE");
  });

  it("falls back to the received date when the body has none", () => {
    const parsed = parseBankSms("Rs.99 debited for Netflix subscription", REFERENCE);
    expect(parsed!.dateMillis).toBe(REFERENCE);
  });

  it("returns null for messages without an amount", () => {
    expect(parseBankSms("Your OTP is 123456. Do not share it.", REFERENCE)).toBeNull();
    expect(parseBankSms("", REFERENCE)).toBeNull();
  });

  it("parses a completed AutoPay e-mandate debit", () => {
    const parsed = parseBankSms(
      "AutoPay (E-mandate) Success!\nFor Rentomojo\nTxn Amt:INR4579.00\nDt:03/12/2026\nVia:HDFC Bank CC 2112\nMandate ID: YTeaxVQ4j4\nFor queries/block+reissue, Call 18002586161/SMS BLOCK CC 2112 to 7308080808",
      REFERENCE,
    );
    expect(parsed).not.toBeNull();
    expect(parsed!.amount).toBe(4579);
    expect(parsed!.type).toBe("EXPENSE");
    expect(parsed!.bankName).toBe("HDFC Bank");
    expect(parsed!.merchant).toBe("Rentomojo");
    expect(parsed!.reference).toBe("YTeaxVQ4j4");
    expect(parsed!.accountLast4).toBe("2112");
  });

  it("ignores AutoPay setup, pre-debit, and failed notices", () => {
    expect(
      parseBankSms(
        "AutoPay e-mandate registered successfully for Rentomojo. Txn Amt:INR4579.00 will be debited on 03/12.",
        REFERENCE,
      ),
    ).toBeNull();
    expect(
      parseBankSms("AutoPay (E-mandate) failed for Rentomojo. Txn Amt:INR4579.00", REFERENCE),
    ).toBeNull();
  });

  it("parses a card UPI transaction alert", () => {
    const parsed = parseBankSms(
      "Txn Rs.300.00\nOn HDFC Bank Card 5589\nAt *ky8k@pty \nby UPI 042364139744\nOn 06-12\nNot You?\nCall 18002586161/SMS BLOCK CC 5589 to 7308080808",
      REFERENCE,
    );
    expect(parsed).not.toBeNull();
    expect(parsed!.amount).toBe(300);
    expect(parsed!.type).toBe("EXPENSE");
    expect(parsed!.bankName).toBe("HDFC Bank");
    expect(parsed!.merchant).toBe("ky8k@pty");
    expect(parsed!.reference).toBe("042364139744");
    expect(parsed!.accountLast4).toBe("5589");
  });
});
