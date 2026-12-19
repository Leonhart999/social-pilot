import { expect, it } from "vitest";
import { openDatabase } from "../src/db/database.js";
import { SocialPilotStore } from "../src/db/repositories.js";
import { seedDemoData } from "../src/db/seed.js";
import { ALL_PLATFORMS } from "../src/shared/platform-rules.js";

it("seeds without replacing edits, round-trips records, and deletes exactly once",()=>{
  const db=openDatabase(":memory:");
  try {
    const store=new SocialPilotStore(db);
    seedDemoData(store);
    const account=store.accounts.list()[0]!;
    store.accounts.update({...account,displayName:"Edited"});
    seedDemoData(store);
    expect(store.accounts.get(account.id)?.displayName).toBe("Edited");
    expect(store.accounts.list().map(a=>a.platform).sort()).toEqual([...ALL_PLATFORMS].sort());
    expect(store.personas.list()).toHaveLength(1);
    expect(store.drafts.list()).toHaveLength(3);
    expect(store.inboxComments.list()).toHaveLength(4);
    expect(store.approvalQueue.list()).toHaveLength(2);
    expect(store.inboxComments.list().find(c=>c.injectionRisk)?.status).toBe("blocked");
    expect(store.accounts.delete(account.id)).toBe(true);
    expect(store.accounts.delete(account.id)).toBe(false);
    expect(()=>store.accounts.update(account)).toThrow();
  } finally {db.close();}
});
it("enforces independent UTC daily account and action limits",()=>{
  const db=openDatabase(":memory:");
  try {
    const store=new SocialPilotStore(db), take=store.rateLimits.incrementAndCheckDailyQuota;
    const today=new Date("2026-12-01T23:59:59Z"), tomorrow=new Date("2026-12-02T00:00:00Z");
    expect(take("a","publish_post",0,today)).toBe(false);
    expect(take("a","publish_post",1,today)).toBe(true);
    expect(take("a","publish_post",1,today)).toBe(false);
    expect(take("b","publish_post",1,today)).toBe(true);
    expect(take("a","reply_comment",1,today)).toBe(true);
    expect(take("a","publish_post",1,tomorrow)).toBe(true);
    expect(()=>take("a","reply_comment",-1,today)).toThrow();
  } finally {db.close();}
});
