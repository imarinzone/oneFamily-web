/**
 * Family invite QR payload codec.
 *
 * Ported from Android's `FamilyInviteQrCodec` so a QR shown on one client can
 * be scanned/parsed by any other.
 */

const URI_SCHEME = "onefamily";
const URI_HOST = "join";

export function encodeInvitePayload(joinCode: string, householdName: string): string {
  const cleanCode = joinCode.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  const encodedName = encodeURIComponent(householdName.trim().slice(0, 60));
  return `${URI_SCHEME}://${URI_HOST}?code=${cleanCode}&name=${encodedName}`;
}

/**
 * Extracts a OneFamily household invite code from a scanned QR string.
 * Supports:
 * - `onefamily://join?code=ABC123&name=My+Family`
 * - Any URL/query containing `code=ABC123`
 * - Key-value text (`code: ABC123` / `code=ABC123`)
 * - Bare 6-character alphanumeric invite codes (`ABC123` or `ABC-123`)
 */
export function parseInviteCode(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  // 1. URI format (`onefamily://join?code=...` or a web link with `code=...`).
  try {
    const url = new URL(trimmed);
    const queryCode = url.searchParams
      .get("code")
      ?.replace(/[^A-Za-z0-9]/g, "")
      .toUpperCase();
    if (queryCode && queryCode.length >= 4 && queryCode.length <= 12) {
      return queryCode;
    }
  } catch {
    // Not a URL - fall through to text parsing.
  }

  // 2. Key-value text snippet (`code: ABC123` / `code=ABC123`).
  const kvMatch = trimmed.match(/\bcode\s*[:=]\s*([A-Za-z0-9]{4,12})\b/i);
  if (kvMatch) return kvMatch[1].toUpperCase();

  // 3. Bare 6-character invite code (optional spaces/dashes allowed).
  const stripped = trimmed.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (stripped.length === 6 && trimmed.length <= 10) return stripped;

  return null;
}
