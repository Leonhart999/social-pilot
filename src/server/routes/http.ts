import { z } from "zod";

export async function parseBody<T>(
  c: { req: { text: () => Promise<string> } },
  schema: z.ZodType<T>,
  label: string,
  allowEmpty = false
): Promise<{ ok: true; data: T } | { ok: false; error: string; issues?: z.ZodIssue[] }> {
  const raw = await c.req.text();
  let json: unknown;
  if (!raw.trim()) {
    if (!allowEmpty) return { ok: false, error: `Invalid ${label}` };
    json = {};
  } else {
    try {
      json = JSON.parse(raw);
    } catch {
      return { ok: false, error: `Invalid JSON for ${label}` };
    }
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: `Invalid ${label}`, issues: parsed.error.issues };
  }
  return { ok: true, data: parsed.data };
}

export function isNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /not found/i.test(msg);
}
