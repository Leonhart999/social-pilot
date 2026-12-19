import type {
PlatformId
} from "../../api";
import {
formatAuditAction,
formatAuditActor,
formatPlatformName,
translateStatus
} from "../../i18n";
import { ALL_PLATFORMS,PlatformIcon } from "../../platforms";
import { sanitizeDetailText } from "./copy";
import type { useSettingsView } from "./useSettingsView";

type Props = ReturnType<typeof useSettingsView>["auditLogSection"];

export function AuditLogSection({
  c, filteredAudit, auditSearch, setAuditSearch, auditPlatform, setAuditPlatform, lang,
  auditStatus, setAuditStatus, auditStatuses, t,
}: Props) {
  return (
    <section
      className="mac-card mac-stack-sm"
      style={{
        background: "var(--bg-card, var(--bg-surface))",
        border: "1px solid var(--border-subtle, var(--border))",
      }}
    >
      <div className="mac-between">
        <strong style={{ fontSize: 15 }}>
          {c.auditTitle}{" "}
          <span className="mac-muted" style={{ fontVariantNumeric: "tabular-nums" }}>
            ({filteredAudit.length})
          </span>
        </strong>
      </div>

      <div className="mac-row" style={{ gap: 8 }}>
        <input
          type="search"
          className="mac-input"
          style={{ flex: 1, minWidth: 200 }}
          value={auditSearch}
          onChange={(e) => setAuditSearch(e.target.value)}
          placeholder={c.auditSearch}
          aria-label={c.auditSearch}
        />
        <select
          className="mac-input"
          style={{ width: 150 }}
          value={auditPlatform}
          onChange={(e) => setAuditPlatform(e.target.value as PlatformId | "all")}
          aria-label={c.colPlatform}
        >
          <option value="all">{c.allPlatforms}</option>
          {ALL_PLATFORMS.map((pid) => (
            <option key={pid} value={pid}>
              {formatPlatformName(lang, pid)}
            </option>
          ))}
        </select>
        <select
          className="mac-input"
          style={{ width: 135 }}
          value={auditStatus}
          onChange={(e) => setAuditStatus(e.target.value)}
          aria-label={c.colStatus}
        >
          <option value="all">{c.allStatuses}</option>
          {auditStatuses.map((st) => (
            <option key={st} value={st}>
              {translateStatus(t, st)}
            </option>
          ))}
        </select>
      </div>

      {filteredAudit.length === 0 ? (
        <div className="mac-empty">{c.emptyAudit}</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: 12.5,
            }}
          >
            <thead>
              <tr
                style={{
                  textAlign: "left",
                  borderBottom: "1px solid var(--border-subtle, var(--border))",
                  color: "var(--text-muted)",
                }}
              >
                <th style={{ padding: "8px 8px 8px 0", fontWeight: 600 }}>{c.colTime}</th>
                <th style={{ padding: "8px", fontWeight: 600 }}>{c.colStatus}</th>
                <th style={{ padding: "8px", fontWeight: 600 }}>{c.colAction}</th>
                <th style={{ padding: "8px", fontWeight: 600 }}>{c.colPlatform}</th>
                <th style={{ padding: "8px", fontWeight: 600 }}>{c.colActor}</th>
                <th style={{ padding: "8px 0 8px 8px", fontWeight: 600 }}>{c.colDetail}</th>
              </tr>
            </thead>
            <tbody>
              {filteredAudit.map((entry) => {
                const rawDetail = Object.keys(entry.detailJson).length
                  ? JSON.stringify(entry.detailJson)
                  : "-";
                const detailStr = sanitizeDetailText(lang, rawDetail);
                return (
                  <tr
                    key={entry.id}
                    style={{
                      borderBottom: "1px solid var(--border-subtle, var(--border))",
                    }}
                  >
                    <td
                      style={{
                        padding: "8px 8px 8px 0",
                        whiteSpace: "nowrap",
                        color: "var(--text-muted)",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {new Date(entry.createdAt).toLocaleString()}
                    </td>
                    <td style={{ padding: "8px", whiteSpace: "nowrap" }}>
                      <span
                        className={`mac-pill ${entry.status === "ok" ? "ok" : "danger"}`}
                      >
                        {translateStatus(t, entry.status)}
                      </span>
                    </td>
                    <td
                      style={{ padding: "8px", fontWeight: 600, whiteSpace: "nowrap" }}
                      title={entry.action}
                    >
                      {formatAuditAction(lang, entry.action)}
                    </td>
                    <td style={{ padding: "8px", whiteSpace: "nowrap" }}>
                      {entry.platform ? (
                        <span className="mac-pill neutral">
                          <PlatformIcon platform={entry.platform} size={11} />
                          {formatPlatformName(lang, entry.platform)}
                        </span>
                      ) : (
                        <span className="mac-muted">-</span>
                      )}
                    </td>
                    <td style={{ padding: "8px", whiteSpace: "nowrap", color: "var(--text-secondary)" }}>
                      {formatAuditActor(lang, entry.actor)}
                    </td>
                    <td
                      style={{
                        padding: "8px 0 8px 8px",
                        maxWidth: 260,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        color: "var(--text-muted)",
                      }}
                      title={detailStr}
                    >
                      {detailStr}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
