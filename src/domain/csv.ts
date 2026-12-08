import { normalizeCategory } from "@/domain/categories";
import type { ExpenseTransaction, PaymentMode } from "@/domain/models";

export const CSV_COLUMNS = [
  "Date",
  "Time",
  "Merchant",
  "Category",
  "Type",
  "Amount",
  "Currency",
  "Payment Mode",
  "Account",
  "Scope",
  "Member",
  "Reference",
  "Tags",
] as const;

export function escapeCsvField(value: string): string {
  const cleaned = value.replace(/\r\n|\n|\r/g, " ").trim();
  const needsQuotes = cleaned.includes(",") || cleaned.includes('"');
  return needsQuotes ? `"${cleaned.replace(/"/g, '""')}"` : cleaned;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** CSV in the same column layout as the Android exporter. */
export function buildTransactionsCsv(
  transactions: ExpenseTransaction[],
  currencySymbol = "₹",
): string {
  const lines: string[] = [CSV_COLUMNS.map(escapeCsvField).join(",")];
  const sorted = [...transactions].sort((a, b) => b.transactionDateMillis - a.transactionDateMillis);
  for (const tx of sorted) {
    const date = new Date(tx.transactionDateMillis);
    const category = normalizeCategory(tx.category);
    const cleanAmount = Number.isInteger(tx.amount)
      ? String(tx.amount)
      : tx.amount.toFixed(2);
    const scope = tx.visibility === "SHARED" && tx.householdId ? "Household" : "Personal";
    const row = [
      `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
      `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`,
      tx.title || category,
      category,
      tx.type,
      cleanAmount,
      currencySymbol,
      tx.paymentMode,
      tx.accountName,
      scope,
      tx.userName || "Me",
      tx.referenceNumber,
      tx.tags.filter((tag) => tag !== "sms-auto" && tag !== "mock-sample").join("; "),
    ];
    lines.push(row.map(escapeCsvField).join(","));
  }
  return `${lines.join("\n")}\n`;
}

export function suggestCsvFileName(periodLabel: string): string {
  const slug = periodLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `onefamily_transactions_${slug || "all_time"}.csv`;
}

/** RFC-4180-ish CSV parser: handles quoted fields, escaped quotes, and CRLF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const input = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (inQuotes) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") index += 1;
      row.push(field);
      field = "";
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  }
  return rows;
}

export interface ImportedCsvTransaction {
  title: string;
  category: string;
  type: "EXPENSE" | "INCOME";
  amount: number;
  dateMillis: number;
  paymentMode: PaymentMode;
  accountName: string;
  member: string;
  reference: string;
  tags: string[];
}

export interface CsvImportResult {
  rows: ImportedCsvTransaction[];
  skipped: number;
  errors: string[];
}

const PAYMENT_MODES: readonly PaymentMode[] = ["UPI", "BANK", "CARD", "WALLET", "CASH"];

/** Parses the One Family CSV layout (headers are matched case-insensitively). */
export function parseTransactionsCsv(text: string): CsvImportResult {
  const table = parseCsv(text);
  const errors: string[] = [];
  if (table.length < 2) return { rows: [], skipped: 0, errors: ["The file has no data rows."] };

  const headers = table[0].map((header) => header.trim().toLowerCase());
  const column = (name: string) => headers.indexOf(name.toLowerCase());
  const dateIndex = column("Date");
  const amountIndex = column("Amount");
  if (dateIndex === -1 || amountIndex === -1) {
    return {
      rows: [],
      skipped: 0,
      errors: ["Missing required Date or Amount columns."],
    };
  }

  const rows: ImportedCsvTransaction[] = [];
  let skipped = 0;
  for (let line = 1; line < table.length; line += 1) {
    const cells = table[line];
    const read = (name: string): string => {
      const index = column(name);
      return index >= 0 ? (cells[index] ?? "").trim() : "";
    };

    const rawDate = cells[dateIndex]?.trim() ?? "";
    const rawTime = read("Time") || "12:00:00";
    const amount = Number.parseFloat((cells[amountIndex] ?? "").replace(/[^0-9.-]/g, ""));
    const date = new Date(`${rawDate}T${rawTime}`);
    if (!rawDate || !Number.isFinite(amount) || amount <= 0 || Number.isNaN(date.getTime())) {
      skipped += 1;
      if (errors.length < 5) errors.push(`Row ${line + 1}: invalid date or amount.`);
      continue;
    }

    const rawType = read("Type").toUpperCase();
    const rawMode = read("Payment Mode").toUpperCase() as PaymentMode;
    rows.push({
      title: read("Merchant"),
      category: normalizeCategory(read("Category")),
      type: rawType === "INCOME" ? "INCOME" : "EXPENSE",
      amount,
      dateMillis: date.getTime(),
      paymentMode: PAYMENT_MODES.includes(rawMode) ? rawMode : "UPI",
      accountName: read("Account") || "Cash",
      member: read("Member"),
      reference: read("Reference"),
      tags: read("Tags")
        .split(";")
        .map((tag) => tag.trim())
        .filter(Boolean),
    });
  }
  return { rows, skipped, errors };
}

/** Quotes a value for download helpers. */
export function downloadableText(value: string): Blob {
  return new Blob([value], { type: "text/plain;charset=utf-8" });
}
