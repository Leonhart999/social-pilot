

export function normalizeTag(raw: string): string {
  const cleaned = raw.trim().replace(/^#+|#+$/g, "");
  return cleaned ? `#${cleaned}` : "";
}

export function parseTagsInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const token of raw.split(/[\s,，;；]+/)) {
    const normalized = normalizeTag(token);
    if (normalized && !seen.has(normalized.toLowerCase())) {
      seen.add(normalized.toLowerCase());
      result.push(normalized);
    }
  }
  return result;
}

export function formatTagsInput(tags: string[]): string {
  return tags.map((tag) => normalizeTag(tag)).filter(Boolean).join(" ");
}

export function parseMediaPaths(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}
