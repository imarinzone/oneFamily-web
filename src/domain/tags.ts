/** Tag parsing shared by the tag field and the transaction dialog. */

/** Splits space-separated input into unique tags (Android's `parseSpaceSeparatedTags`). */
export function parseSpaceSeparatedTags(raw: string, maxTags = 10): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const token of raw.split(/\s+/)) {
    const tag = token.replace(/^#+/, "").trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
    if (result.length >= maxTags) break;
  }
  return result;
}
