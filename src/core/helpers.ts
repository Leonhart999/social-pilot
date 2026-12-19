import crypto from "node:crypto";
import { SocialPilotStore } from "../db/repositories.js";
import type { AuditLogEntry } from "../shared/types.js";

const SECRET_KEY_PATTERN = /secret|token|password|cookie|private|bearer|key|auth/i;

export function normalizeAuthorKey(value?: string | null): string {
  return (value ?? "").trim().replace(/^@+/, "").toLowerCase();
}

export function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEY_PATTERN.test(k) && v !== null && v !== undefined && v !== "") {
        out[k] = "***";
      } else {
        out[k] = redactSecrets(v);
      }
    }
    return out;
  }
  return value;
}

export function logAudit(store: SocialPilotStore, entry: Omit<AuditLogEntry, "id" | "createdAt">): AuditLogEntry {
  return store.auditLogs.create({
    id: `audit-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
    ...entry,
  });
}
