/**
 * Balance SMS records linked to an account.
 *
 * Ported from Android's `AccountBalanceSmsRecord`: entries are encoded as
 * delimiter-separated strings in `recentBalanceSmsEntries` (newest first, max 3)
 * so both clients can share them through Firestore.
 */

export interface AccountBalanceSmsRecord {
  receivedAtMillis: number;
  signature: string;
  sender: string;
  body: string;
  isBalanceOnlyAlert: boolean;
}

export const MAX_RECENT_BALANCE_SMS = 3;
const ENTRY_DELIM = "\u001f";

function normalizeBody(body: string): string {
  return body.trim().replace(/\s+/g, " ").toLowerCase();
}

export function formatBalanceSmsEntry(record: AccountBalanceSmsRecord): string {
  const cleanBody = record.body.trim().replaceAll(ENTRY_DELIM, " ").slice(0, 2000);
  if (!cleanBody) return "";
  const cleanSender =
    record.sender.trim() || "Bank SMS";
  const sender = cleanSender.replaceAll(ENTRY_DELIM, " ").slice(0, 100);
  const signature = record.signature.trim().replaceAll(ENTRY_DELIM, "_").slice(0, 160);
  const receivedAt = Math.max(record.receivedAtMillis, 0);
  const alertFlag = record.isBalanceOnlyAlert ? "B" : "T";
  return [String(receivedAt), alertFlag, signature, sender, cleanBody]
    .join(ENTRY_DELIM)
    .slice(0, 2300);
}

export function parseBalanceSmsEntry(raw: string): AccountBalanceSmsRecord | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parts = trimmed.split(ENTRY_DELIM);
  if (parts.length >= 5) {
    const [rawTs, rawFlag, rawSig, rawSender, ...bodyParts] = parts;
    const body = bodyParts.join(ENTRY_DELIM).trim();
    if (!body) return null;
    return {
      receivedAtMillis: Math.max(Number.parseInt(rawTs, 10) || 0, 0),
      isBalanceOnlyAlert: rawFlag.trim().toUpperCase() === "B",
      signature: rawSig.trim(),
      sender: rawSender.trim() || "Bank SMS",
      body,
    };
  }
  // Fallback for plain text or "sender\nbody" format.
  const lines = trimmed.split("\n", 2);
  if (lines.length === 2 && lines[0].length <= 100 && lines[1].trim()) {
    return {
      receivedAtMillis: 0,
      signature: "",
      sender: lines[0].trim(),
      body: lines[1].trim(),
      isBalanceOnlyAlert: false,
    };
  }
  return {
    receivedAtMillis: 0,
    signature: "",
    sender: "Bank SMS",
    body: trimmed,
    isBalanceOnlyAlert: false,
  };
}

/**
 * Merges existing and incoming balance SMS records, deduplicates, sorts newest
 * first, keeps only the latest [MAX_RECENT_BALANCE_SMS], and returns both the
 * kept and the dropped older records.
 */
export function mergeAndPruneBalanceSms(
  existingEntries: readonly string[],
  incomingRecords: readonly AccountBalanceSmsRecord[],
): { kept: AccountBalanceSmsRecord[]; dropped: AccountBalanceSmsRecord[] } {
  const existingParsed = existingEntries
    .map(parseBalanceSmsEntry)
    .filter((row): row is AccountBalanceSmsRecord => row !== null);
  const combined = [...existingParsed, ...incomingRecords]
    .filter((row) => row.body.trim().length > 0)
    .sort((a, b) => b.receivedAtMillis - a.receivedAtMillis);

  const deduped: AccountBalanceSmsRecord[] = [];
  for (const item of combined) {
    const normalizedBody = normalizeBody(item.body);
    const alreadyPresent = deduped.some((previous) => {
      const sameSignature =
        item.signature.trim() &&
        previous.signature.trim() &&
        previous.signature.replace(/^sms_/i, "").toLowerCase() ===
          item.signature.replace(/^sms_/i, "").toLowerCase();
      const sameBody =
        normalizeBody(previous.body) === normalizedBody &&
        Math.abs(previous.receivedAtMillis - item.receivedAtMillis) <= 120_000;
      return sameSignature || sameBody;
    });
    if (!alreadyPresent) deduped.push(item);
  }

  return {
    kept: deduped.slice(0, MAX_RECENT_BALANCE_SMS),
    dropped: deduped.slice(MAX_RECENT_BALANCE_SMS),
  };
}
