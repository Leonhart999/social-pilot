import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export const collections = ["accounts","personas","drafts","inboxComments","approvalQueue","auditLogs"] as const;

export function openDatabase(dbPath = "data/social-pilot.sqlite"): DatabaseSync {
  if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA busy_timeout = 5000;");
    if (dbPath !== ":memory:") {
      db.exec("PRAGMA journal_mode = WAL;");
    }
    db.exec("BEGIN IMMEDIATE");
    for (const name of collections) db.exec(`CREATE TABLE IF NOT EXISTS ${name} (
      id TEXT PRIMARY KEY NOT NULL, body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body,'$.id') IS 'text' AND json_extract(body,'$.id')=id)
    ) STRICT`);
    db.exec(`CREATE TABLE IF NOT EXISTS rateLimits (
      accountId TEXT NOT NULL, action TEXT NOT NULL, day TEXT NOT NULL, used INTEGER NOT NULL CHECK(used>=0),
      PRIMARY KEY(accountId,action,day)
    ) STRICT; COMMIT`);
    return db;
  } catch (error) { db.close(); throw error; }
}
