/**
 * Lightweight bank/UPI SMS parser for the web.
 *
 * The Android app reads SMS directly; browsers cannot. This port lets users
 * paste an SMS alert and still get the same core extraction (amount, type,
 * bank, merchant, reference, date) with no guessing when a message is unclear.
 */

export interface ParsedSmsTransaction {
  amount: number;
  type: "EXPENSE" | "INCOME";
  bankName: string;
  dateMillis: number;
  merchant: string;
  reference: string;
  accountLast4: string;
  rawBody: string;
}

const BANK_KEYWORDS: ReadonlyArray<{ name: string; pattern: RegExp }> = [
  { name: "HDFC Bank", pattern: /hdfc/i },
  { name: "ICICI Bank", pattern: /icici/i },
  { name: "State Bank of India", pattern: /\bsbi\b|state bank/i },
  { name: "Axis Bank", pattern: /axis/i },
  { name: "Kotak Mahindra Bank", pattern: /kotak/i },
  { name: "Punjab National Bank", pattern: /\bpnb\b|punjab national/i },
  { name: "Bank of Baroda", pattern: /bank of baroda|\bbob\b/i },
  { name: "Canara Bank", pattern: /canara/i },
  { name: "Union Bank", pattern: /union bank/i },
  { name: "IDFC First Bank", pattern: /idfc/i },
  { name: "Yes Bank", pattern: /yes bank|yesbnk/i },
  { name: "Federal Bank", pattern: /federal|fedbnk/i },
  { name: "IndusInd Bank", pattern: /indusind|indus/i },
  { name: "Paytm Payments Bank", pattern: /paytm/i },
  { name: "PhonePe", pattern: /phonepe/i },
  { name: "Google Pay", pattern: /google ?pay|gpay/i },
  { name: "OneCard", pattern: /onecard/i },
  { name: "Amex", pattern: /amex|american express/i },
  { name: "RBL Bank", pattern: /\brbl\b/i },
  { name: "AU Small Finance Bank", pattern: /au bank|aubank/i },
  { name: "HSBC", pattern: /hsbc/i },
  { name: "Standard Chartered", pattern: /standard chartered|scbank/i },
  { name: "Citi Bank", pattern: /\bciti\b/i },
  { name: "DBS Bank", pattern: /\bdbs\b/i },
  { name: "Airtel Payments Bank", pattern: /airtel/i },
];

const AMOUNT_PATTERN = /(?:Rs\.?|INR|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/gi;
const BALANCE_CONTEXT = /(?:avl|available|closing|current|opening)\s*(?:bal|balance)?\.?\s*:?\s*$/i;
const DEBIT_PATTERN = /(?:debited|debit\b|withdrawn|withdrawal|spent|paid|purchase|\bsent\b|\bdr\b)/i;
const CREDIT_PATTERN = /(?:credited|credit\b|received|deposited|refund(?:ed)?|cashback|salary|\bcr\b)/i;
const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

function extractAmount(body: string): number | null {
  AMOUNT_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = AMOUNT_PATTERN.exec(body)) !== null) {
    const prefix = body.slice(Math.max(0, match.index - 30), match.index);
    if (BALANCE_CONTEXT.test(prefix)) continue; // Skip "Avl Bal Rs. …"
    const amount = Number.parseFloat(match[1].replace(/,/g, ""));
    if (Number.isFinite(amount) && amount > 0) return amount;
  }
  return null;
}

function normalizeYear(raw: string): number {
  const year = Number.parseInt(raw, 10);
  if (raw.length <= 2) return year >= 70 ? 1900 + year : 2000 + year;
  return year;
}

function extractDate(body: string, fallbackMillis: number): number {
  const numeric = body.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/);
  if (numeric) {
    const day = Number.parseInt(numeric[1], 10);
    const month = Number.parseInt(numeric[2], 10) - 1;
    const year = normalizeYear(numeric[3]);
    const date = new Date(year, month, day, 12);
    if (!Number.isNaN(date.getTime())) return date.getTime();
  }
  const textual = body.match(/\b(\d{1,2})[\s-]([A-Za-z]{3})[a-z]*[\s,-]+(\d{2,4})\b/);
  if (textual) {
    const month = MONTHS[textual[2].toLowerCase()];
    if (month !== undefined) {
      const date = new Date(normalizeYear(textual[3]), month, Number.parseInt(textual[1], 10), 12);
      if (!Number.isNaN(date.getTime())) return date.getTime();
    }
  }
  return fallbackMillis;
}

function extractBank(body: string): string {
  return BANK_KEYWORDS.find((bank) => bank.pattern.test(body))?.name ?? "";
}

function extractMerchant(body: string): string {
  const vpa = body.match(/\b([a-z0-9][a-z0-9._-]{1,30}@[a-z][a-z0-9.-]{2,20})\b/i);
  if (vpa) return vpa[1];
  const at = body.match(/\bat\s+([A-Za-z0-9&._' -]{2,40}?)(?=\s+(?:on|via|using|ref|from)\b|[.,;]|$)/i);
  if (at) return at[1].trim();
  const to = body.match(/\bto\s+([A-Za-z0-9&._' -]{2,40}?)(?=\s+(?:on|via|using|ref)\b|[.,;]|$)/i);
  if (to) return to[1].trim();
  const from = body.match(/\bfrom\s+([A-Za-z0-9&._' -]{2,40}?)(?=\s+(?:on|via|using|ref)\b|[.,;]|$)/i);
  if (from) return from[1].trim();
  return "";
}

function extractReference(body: string): string {
  const labelled = body.match(/\b(?:ref(?:erence)?(?:\s*(?:no\.?|number))?|upi\s*ref|txn)\s*[:#-]?\s*([A-Z0-9]{6,})/i);
  if (labelled) return labelled[1];
  const upiRef = body.match(/\b(\d{12})\b/);
  return upiRef?.[1] ?? "";
}

function extractAccountLast4(body: string): string {
  const match = body.match(
    /(?:a\/c|ac|account|card)\s*(?:no\.?|number)?\s*(?:ending|xx+|\*+)?\s*[x*]*(\d{4})\b/i,
  );
  return match?.[1] ?? "";
}

// ---------------------------------------------------------------------------
// Additional transaction rules (ported from the Android parser registry)
// ---------------------------------------------------------------------------

const AUTOPAY_GUARD_PHRASES = [
  "failed", "declined", "unsuccessful", "could not be processed",
  "pre-debit", "pre debit", "will be debited", "shall be debited",
  "upcoming", "scheduled", "reminder",
  "registered", "registration", "created", "approved",
  "cancelled", "canceled", "revoked", "paused", "modified", "setup",
] as const;

const AUTOPAY_SUCCESS_HEADER = /autopay\s*(?:\([^)]*\))?\s*success(?:ful(?:ly)?)?!/i;
const AUTOPAY_SUCCESS_FALLBACK = /\b(?:autopay|e-?mandate)\b[\s\S]*\bsuccess(?:ful(?:ly)?)?\b/i;
const TXN_AMT_PATTERN = /txn\s*amt\s*[:-]?\s*(?:Rs\.?|INR\.?|₹)?\s*([0-9,]+(?:\.[0-9]{1,2})?)/i;
const FOR_MERCHANT_LINE = /(?:^|\n)\s*for\s+([^\n\r]{2,60})/gi;
const VIA_LINE = /(?:^|\n)\s*via\s*[:-]?\s*([^\n\r]{2,80})/i;
const MANDATE_ID_PATTERN = /mandate\s*id\s*[:-]?\s*([A-Za-z0-9_-]{4,32})/i;
const CARD_OR_ACCOUNT_DIGITS =
  /(?:cc|dc|credit\s*card|debit\s*card|card|a\/c|acct|account)\s*(?:no\.?|ending|#)?\s*[xX*•-]*\s*([0-9]{3,4})\b/i;
const IGNORED_FOR_PREFIXES = [
  "queries", "query", "dispute", "help", "assistance", "support",
  "details", "more info", "any query", "blocking", "block",
] as const;

const CARD_UPI_AMOUNT = /\btxn\s+(?:Rs\.?|INR\.?|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i;
const CARD_UPI_ON_CARD =
  /\bon\s+([A-Za-z\s]{2,30}?)\s*(?:bank\s+)?(?:credit\s+|debit\s+)?card\s*(?:no\.?|ending)?\s*[xX*•-]*\s*([0-9]{3,4})\b/i;
const CARD_UPI_AT_MERCHANT =
  /(?:^|\n|\s)at\s+([A-Za-z0-9*._\-@\s&'/]{2,45}?)(?=\s*\n|\s+by\s+upi\b|\s+on\b|\s+not\s+you\b|$)/i;
const CARD_UPI_REF = /\b(?:by|via)\s+upi[\s:/-]+([0-9]{6,18})\b/i;

// Generic non-transaction filters (ported from BankParser's diagnoseRejectionReason).
const STRICT_NON_TXN_PHRASES = [
  "pre-debit", "pre debit", "will be debited", "shall be debited",
  "scheduled for debit", "going to be debited", "upcoming debit",
  "upcoming autopay", "upcoming emi", "approve mandate",
  "create mandate", "modify mandate", "revoke mandate",
  "mandate created", "mandate registered", "mandate approved",
  "mandate revoked", "mandate cancelled", "e-mandate registered",
  "si registration", "si created", "autopay setup",
  "autopay registered", "autopay registration", "autopay created",
  "autopay cancelled", "autopay revoked",
  "auto-debit setup", "auto-debit registered", "auto debit setup",
  "recurring payment setup", "recurring mandate",
  "requested money", "collect request", "has requested",
  "bill is generated", "bill generated", "statement is ready",
  "statement is generated", "statement generated",
  "minimum amount due", "min amount due", "min amt due", "min due",
  "minimum due", "total amount due", "total amt due", "total due",
  "bill is due", "bill due", "payment due", "payment is due",
  "amount due", "amt due", "is due on",
  "ensure sufficient balance", "maintain sufficient balance",
  "emi due", "transaction failed", "payment failed", "txn failed",
  "has failed", "was declined", "has been declined", "txn declined",
  "transaction declined", "card declined",
  "could not be processed", "was unsuccessful", "is unsuccessful",
] as const;

const SOFT_NON_TXN_PHRASES = [
  "mandate", "e-mandate", "emandate", "umn:", "umn ",
  "nach ", "e-nach", "enach", "standing instruction",
  "autopay active",
  "statement for", "stmt for", "e-statement", "estatement",
  "due on ", "due date", "due by ", "pay by ", "pay before", "payable by",
  "bill of rs", "bill for rs", "reminder", "kindly pay",
  "please pay", "to avoid late", "late payment",
  "ignore if already paid", "ignore if paid",
  "overdue",
] as const;

const COMPLETED_TXN_OVERRIDE_PHRASES = [
  "has been debited", "is debited", "debited from", "debited by",
  "debited for", "debited with", "debited towards", "a/c debited", "acct debited",
  "auto-debited", "auto debited",
  "has been credited", "is credited", "credited to your", "credited to a/c",
  "credited with", "a/c credited",
  "spent on", "has been spent", "paid rs", "paid inr", "paid ₹",
  "sent rs", "sent inr", "txn rs", "txn inr", "txn ₹",
  "withdrawn from", "payment of rs", "payment of inr",
  "received towards", "received in your", "successfully paid",
] as const;

const OTP_PATTERN = /\b(?:otp|one[- ]time password|verification code)\b/i;

/** True for OTPs, pre-debit/setup/failed alerts, and bill/statement reminders. */
function looksLikeNonTransaction(body: string): boolean {
  const lower = body.toLowerCase();
  if (OTP_PATTERN.test(lower)) return true;
  if (STRICT_NON_TXN_PHRASES.some((phrase) => lower.includes(phrase))) return true;
  const hasCompletedSignal = COMPLETED_TXN_OVERRIDE_PHRASES.some((phrase) =>
    lower.includes(phrase),
  );
  if (!hasCompletedSignal && SOFT_NON_TXN_PHRASES.some((phrase) => lower.includes(phrase))) {
    return true;
  }
  return false;
}

function parseAmountGroup(raw: string | undefined): number | null {
  if (!raw) return null;
  const amount = Number.parseFloat(raw.replace(/,/g, "").trim());
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

/**
 * AutoPay / E-Mandate execution alerts. Mirrors Android's
 * `AutoPayEmandateSuccessRule`: only completed debits, never setup or
 * pre-debit notices.
 */
function parseAutopayEmandate(body: string, receivedMillis: number): ParsedSmsTransaction | null {
  const lower = body.toLowerCase();
  if (AUTOPAY_GUARD_PHRASES.some((phrase) => lower.includes(phrase))) return null;

  const hasAmount = TXN_AMT_PATTERN.test(body) || AMOUNT_PATTERN.test(body);
  AMOUNT_PATTERN.lastIndex = 0;
  const isSuccess =
    AUTOPAY_SUCCESS_HEADER.test(body) || (AUTOPAY_SUCCESS_FALLBACK.test(body) && hasAmount);
  if (!isSuccess) return null;

  const amount = parseAmountGroup(TXN_AMT_PATTERN.exec(body)?.[1]) ?? extractAmount(body);
  if (amount === null) return null;

  const viaClause = VIA_LINE.exec(body)?.[1]?.trim() ?? "";
  const bankName = extractBank(`${viaClause} ${body}`);

  let merchant = "";
  for (const match of body.matchAll(FOR_MERCHANT_LINE)) {
    const candidate = match[1]
      .split(/txn amt/i)[0]
      .trim()
      .replace(/[.,;:/-]+$/, "");
    const candidateLower = candidate.toLowerCase();
    if (candidate.length < 2) continue;
    if (IGNORED_FOR_PREFIXES.some((prefix) => candidateLower.startsWith(prefix))) continue;
    if (candidateLower.includes("call 1800") || candidateLower.includes("sms block")) continue;
    merchant = candidate.slice(0, 40);
    break;
  }

  const digits =
    CARD_OR_ACCOUNT_DIGITS.exec(viaClause)?.[1] ?? CARD_OR_ACCOUNT_DIGITS.exec(body)?.[1] ?? "";
  const reference =
    MANDATE_ID_PATTERN.exec(body)?.[1]?.trim() ?? extractReference(body);

  return {
    amount,
    type: "EXPENSE",
    bankName,
    dateMillis: extractDate(body, receivedMillis),
    merchant,
    reference,
    accountLast4: digits.length >= 3 ? digits : extractAccountLast4(body),
    rawBody: body.trim(),
  };
}

/**
 * RuPay credit card / bank card UPI alerts: `Txn Rs.X On <Bank> Card NNNN
 * At <merchant/VPA> by UPI <ref>`. Mirrors Android's `CardUpiTxnRule`.
 */
function parseCardUpi(body: string, receivedMillis: number): ParsedSmsTransaction | null {
  const amount = parseAmountGroup(CARD_UPI_AMOUNT.exec(body)?.[1]);
  const cardMatch = CARD_UPI_ON_CARD.exec(body);
  const upiRef = CARD_UPI_REF.exec(body)?.[1]?.trim() ?? "";
  if (amount === null || !cardMatch || !upiRef) return null;

  const rawMerchant = CARD_UPI_AT_MERCHANT.exec(body)?.[1]?.trim() ?? "";
  let merchant = rawMerchant.replace(/[.,;:-]+$/, "");
  const maskedVpa = merchant.match(/^\*([A-Za-z0-9._-]{2,32}@[A-Za-z0-9._-]{2,20})$/);
  if (maskedVpa) merchant = maskedVpa[1];
  merchant = merchant.slice(0, 40);

  const bankHint = cardMatch[1]?.trim() ?? "";
  return {
    amount,
    type: "EXPENSE",
    bankName: extractBank(`${bankHint} ${body}`),
    dateMillis: extractDate(body, receivedMillis),
    merchant,
    reference: upiRef || extractReference(body),
    accountLast4: cardMatch[2] ?? "",
    rawBody: body.trim(),
  };
}

/** Parses a bank/UPI SMS body. Returns null when no amount can be found. */
export function parseBankSms(
  body: string,
  receivedMillis = Date.now(),
): ParsedSmsTransaction | null {
  const raw = body.trim();
  if (!raw) return null;

  // Additional rules run first, like the Android registry does in BankParserFactory.
  const ruleMatch = parseAutopayEmandate(raw, receivedMillis) ?? parseCardUpi(raw, receivedMillis);
  if (ruleMatch) return ruleMatch;

  if (looksLikeNonTransaction(raw)) return null;

  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  const amount = extractAmount(cleaned);
  if (amount === null) return null;

  const isDebit = DEBIT_PATTERN.test(cleaned);
  const isCredit = CREDIT_PATTERN.test(cleaned);
  const type = isDebit ? "EXPENSE" : isCredit ? "INCOME" : "EXPENSE";

  return {
    amount,
    type,
    bankName: extractBank(cleaned),
    dateMillis: extractDate(cleaned, receivedMillis),
    merchant: extractMerchant(cleaned),
    reference: extractReference(cleaned),
    accountLast4: extractAccountLast4(cleaned),
    rawBody: cleaned,
  };
}
