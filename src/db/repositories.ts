import type { DatabaseSync } from "node:sqlite";
import type { collections } from "./database.js";
import type { SocialAccount, PersonaProfile, PostDraft, InboxComment, ApprovalItem, AuditLogEntry, ApprovalActionType } from "../shared/types.js";

class Repository<T extends {id:string}> {
  constructor(private db: DatabaseSync, private table: typeof collections[number]) {}
  create(value:T):T {
    this.db.prepare(`INSERT INTO ${this.table}(id,body) VALUES(?,?)`).run(value.id,JSON.stringify(value));
    return value;
  }
  get(id:string):T | undefined {
    const row = this.db.prepare(`SELECT body FROM ${this.table} WHERE id=?`).get(id);
    return row ? JSON.parse(String(row.body)) as T : undefined;
  }
  list():T[] {
    return this.db.prepare(`SELECT body FROM ${this.table} ORDER BY rowid`).all().map(row=>JSON.parse(String(row.body)) as T);
  }
  update(value:T):T {
    const result=this.db.prepare(`UPDATE ${this.table} SET body=? WHERE id=?`).run(JSON.stringify(value),value.id);
    if (!result.changes) throw new Error("Record not found: "+value.id);
    return value;
  }
  delete(id:string):boolean {
    return Boolean(this.db.prepare(`DELETE FROM ${this.table} WHERE id=?`).run(id).changes);
  }
}

export class SocialPilotStore {
  readonly accounts; readonly personas; readonly drafts; readonly inboxComments; readonly approvalQueue; readonly auditLogs;
  readonly rateLimits;
  constructor(readonly db:DatabaseSync) {
    this.accounts=new Repository<SocialAccount>(db,"accounts");
    this.personas=new Repository<PersonaProfile>(db,"personas");
    this.drafts=new Repository<PostDraft>(db,"drafts");
    this.inboxComments=new Repository<InboxComment>(db,"inboxComments");
    this.approvalQueue=new Repository<ApprovalItem>(db,"approvalQueue");
    this.auditLogs=new Repository<AuditLogEntry>(db,"auditLogs");
    this.rateLimits = {
      incrementAndCheckDailyQuota: this.incrementAndCheckDailyQuota.bind(this),
      getDailyUsage: this.getDailyUsage.bind(this),
      decrementDailyQuota: this.decrementDailyQuota.bind(this),
    };
  }
  incrementAndCheckDailyQuota(accountId:string,action:ApprovalActionType,limit:number,now=new Date()):boolean {
    if (!Number.isSafeInteger(limit)||limit<0) throw new RangeError("Invalid daily quota");
    if (!limit) return false;
    const day=now.toISOString().slice(0,10);
    return Boolean(this.db.prepare(`INSERT INTO rateLimits(accountId,action,day,used) VALUES(?,?,?,1)
      ON CONFLICT(accountId,action,day) DO UPDATE SET used=used+1 WHERE used<?`).run(accountId,action,day,limit).changes);
  }
  getDailyUsage(accountId:string,action:ApprovalActionType,day=new Date().toISOString().slice(0,10)):number {
    const row = this.db.prepare("SELECT used FROM rateLimits WHERE accountId=? AND action=? AND day=?").get(accountId,action,day);
    return row ? Number(row.used) : 0;
  }
  decrementDailyQuota(accountId:string,action:ApprovalActionType,day=new Date().toISOString().slice(0,10)):void {
    this.db.prepare("UPDATE rateLimits SET used=MAX(0,used-1) WHERE accountId=? AND action=? AND day=?").run(accountId,action,day);
  }
}
