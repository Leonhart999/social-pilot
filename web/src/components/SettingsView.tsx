import React from "react";
import type {
AuditLogEntry,
BridgeStatus,
DashboardSummary,
PersonaProfile,
SocialAccount
} from "../api";
import { AccountsSection } from "./settings/AccountsSection";
import { AppearanceSection } from "./settings/AppearanceSection";
import { AuditLogSection } from "./settings/AuditLogSection";
import { BridgeSection } from "./settings/BridgeSection";
import { PersonasSection } from "./settings/PersonasSection";
import { useSettingsView } from "./settings/useSettingsView";

const TestCommentForm = React.lazy(() => import("./InboxView").then(m => ({ default: m.TestCommentForm })));

export interface SettingsViewProps {
  onIngestComment: (payload: Record<string, unknown>) => Promise<void>;
  autoExecuteL0: boolean;
  onChangeAutoExecuteL0: (enabled: boolean) => void;
  lang: "zh" | "en";
  theme: "light" | "dark" | "system";
  density: "comfortable" | "compact";
  uiMode?: "creator" | "pro";
  accounts: SocialAccount[];
  personas: PersonaProfile[];
  bridgeStatus: BridgeStatus | null;
  audit: AuditLogEntry[];
  dashboard: DashboardSummary | null;
  busyKey: string | null;
  onChangeLang: (lang: "zh" | "en") => void;
  onChangeTheme: (theme: "light" | "dark" | "system") => void;
  onChangeDensity: (density: "comfortable" | "compact") => void;
  onAddAccount: () => void;
  onEditAccount: (account: SocialAccount) => void;
  onDeleteAccount: (id: string) => Promise<void>;
  onVerifyAccount: (id: string) => Promise<void>;
  onVerifyAll: () => Promise<void>;
  onCreatePersona: (payload: Omit<PersonaProfile, "id">) => Promise<void>;
  onUpdatePersona: (id: string, patch: Partial<PersonaProfile>) => Promise<void>;
  onDeletePersona: (id: string) => Promise<void>;
  onExportWorkspace: () => Promise<void>;
  onOpenGuide: () => void;
}

export function SettingsView(props: SettingsViewProps) {
  const model = useSettingsView(props);
  const {
    c, navItems, activeSection, setSection, isPro, autoExecuteL0, onChangeAutoExecuteL0,
    lang, accounts, isBusy, onIngestComment,
  } = model;
  return (
    <div className="mac-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{c.title}</h1>
        </div>
      </div>

      <div className="settings-layout-grid">
        {/* Left Settings Directory Sub-Nav */}
        <nav
          aria-label={c.title}
          className="mac-card mac-stack-sm"
          style={{
            padding: 10,
            gap: 4,
            background: "var(--bg-card, var(--bg-surface))",
            border: "1px solid var(--border-subtle, var(--border))",
          }}
        >
          {navItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar-item ${active ? "active" : ""}`}
                onClick={() => setSection(item.id)}
                aria-current={active ? "page" : undefined}
              >
                <span>{item.label}</span>
                {item.count !== undefined && item.count > 0 && (
                  <span className="sidebar-count" style={{ fontVariantNumeric: "tabular-nums" }}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Section Panel */}
        <div className="mac-stack" style={{ minWidth: 0 }}>
          {/* ACCOUNTS SECTION */}
          {activeSection === "accounts" && (
            <AccountsSection {...model.accountsSection} />
          )}

          {/* PERSONAS / VOICE & STYLE SECTION */}
          {activeSection === "personas" && (
            <PersonasSection {...model.personasSection} />
          )}

          {/* BROWSER HELPER / BRIDGE SECTION */}
          {activeSection === "bridge" && (
            <BridgeSection {...model.bridgeSection} />
          )}

          {/* APPEARANCE & BACKUP SECTION */}
          {activeSection === "appearance" && (
            <AppearanceSection {...model.appearanceSection} />
          )}

          {/* AUDIT LOG SECTION (Pro mode only) */}
          {isPro && activeSection === "audit" && <>
            <label className="mac-card mac-row">
              <input type="checkbox" checked={autoExecuteL0} onChange={e => onChangeAutoExecuteL0(e.target.checked)}/>
              {lang === "zh" ? "批量分诊时自动执行 L0 低风险回复（仅本次会话）" : "Auto-execute L0 replies during batch triage (this session only)"}
            </label>
            <details className="mac-card">
              <summary>{lang === "zh" ? "开发者工具 · 模拟评论" : "Developer tools · Test comment"}</summary>
              <TestCommentForm lang={lang} accounts={accounts} isBusy={isBusy} onIngestComment={onIngestComment}/>
            </details>
          </>}
          {isPro && activeSection === "audit" && (
            <AuditLogSection {...model.auditLogSection} />
          )}
        </div>
      </div>
    </div>
  );
}

export default SettingsView;
