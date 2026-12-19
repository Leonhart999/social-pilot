import {
formatAuditAction,
formatAuditActor,
translateStatus
} from "../../i18n";
import type { usePlatformModuleView } from "./usePlatformModuleView";

type Props = ReturnType<typeof usePlatformModuleView>["auditTab"];

export function AuditTab({
  platformAudit, t, pText, locale,
}: Props) {
  return (
    <div className="mac-card mac-stack-sm">
      {platformAudit.length === 0 ? (
        <div className="mac-empty" style={{ padding: 12 }}>
          {t.emptyPlatformAudit(pText.name)}
        </div>
      ) : (
        platformAudit.map((entry) => (
          <div key={entry.id} className="audit-row">
            <div className="mac-row">
              <span className={`mac-pill ${entry.status === "ok" ? "ok" : "danger"}`}>
                {translateStatus(t, entry.status)}
              </span>
              <strong style={{ fontSize: 13 }}>
                {formatAuditAction(locale, entry.action)}
              </strong>
              <span className="mac-muted" style={{ fontSize: 12 }}>
                {t.byActor(formatAuditActor(locale, entry.actor))}
              </span>
            </div>
            <span className="mac-muted" style={{ fontSize: 12 }}>
              {new Date(entry.createdAt).toLocaleTimeString()}
            </span>
          </div>
        ))
      )}
    </div>
  );
}
