import React,{ useEffect,useMemo,useState } from "react";
import type {
PlatformId,
SocialAccount
} from "../../api";
import {
MESSAGES
} from "../../i18n";
import type { EmbeddedBrowserState } from "../EmbeddedPlatformView";
import type { SettingsViewProps } from "../SettingsView";
import { buildCopy,SettingsSection } from "./copy";
import { emptyPersonaForm,parsePersonaForm,PersonaFormState,toPersonaForm } from "./personaForm";

export function useSettingsView({
  lang,
  theme,
  density,
  uiMode = "creator",
  accounts,
  personas,
  bridgeStatus,
  audit,
  dashboard,
  busyKey,
  onChangeLang,
  onChangeTheme,
  onChangeDensity, onIngestComment, autoExecuteL0, onChangeAutoExecuteL0,
  onAddAccount,
  onEditAccount,
  onDeleteAccount,
  onVerifyAccount,
  onVerifyAll,
  onCreatePersona,
  onUpdatePersona,
  onDeletePersona,
  onExportWorkspace,
  onOpenGuide,
}: SettingsViewProps) {
  const isPro = uiMode === "pro";
  const hasEmbeddedDesktop = Boolean(
    typeof window !== "undefined" && window.socialPilotDesktop?.embeddedBrowser,
  );
  const t = MESSAGES[lang];
  const c = buildCopy(lang, isPro, hasEmbeddedDesktop);
  const isBusy = busyKey !== null;

  const [section, setSection] = useState<SettingsSection>("accounts");
  const activeSection: SettingsSection = !isPro && (section === "audit" || (hasEmbeddedDesktop && section === "bridge")) ? "accounts" : section;
  const [confirmDeleteAccId, setConfirmDeleteAccId] = useState<string | null>(null);
  const [embeddedState, setEmbeddedState] = useState<EmbeddedBrowserState | null>(null);

  useEffect(() => {
    if (!hasEmbeddedDesktop || activeSection !== "bridge") return;
    let cancelled = false;
    window.socialPilotDesktop?.embeddedBrowser
      ?.getState?.()
      .then((st) => {
        if (!cancelled) setEmbeddedState(st);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hasEmbeddedDesktop, activeSection]);

  // Voice & style management state
  const [creatingNewPersona, setCreatingNewPersona] = useState(false);
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>(() => personas[0]?.id ?? "");
  const [personaForm, setPersonaForm] = useState<PersonaFormState>(() =>
    personas[0] ? toPersonaForm(personas[0]) : emptyPersonaForm()
  );
  const [personaDirtyId, setPersonaDirtyId] = useState<string | null>(null);

  const activePersona = useMemo(() => {
    if (creatingNewPersona) return null;
    return personas.find((p) => p.id === selectedPersonaId) ?? personas[0] ?? null;
  }, [creatingNewPersona, personas, selectedPersonaId]);

  const effectiveForm = useMemo(() => {
    if (creatingNewPersona) return personaForm;
    if (!activePersona) return personaForm;
    if (personaDirtyId === activePersona.id) return personaForm;
    return toPersonaForm(activePersona);
  }, [creatingNewPersona, activePersona, personaDirtyId, personaForm]);

  const updateFormField = <K extends keyof PersonaFormState>(
    field: K,
    value: PersonaFormState[K]
  ) => {
    const base = effectiveForm;
    setPersonaForm({ ...base, [field]: value });
    if (!creatingNewPersona && activePersona) {
      setPersonaDirtyId(activePersona.id);
    }
  };

  // Audit filter state (Pro mode)
  const [auditPlatform, setAuditPlatform] = useState<PlatformId | "all">("all");
  const [auditStatus, setAuditStatus] = useState<string>("all");
  const [auditSearch, setAuditSearch] = useState("");

  const auditStatuses = useMemo(() => {
    const set = new Set<string>(["ok", "error", "blocked"]);
    for (const entry of audit) {
      if (entry.status) set.add(entry.status);
    }
    return Array.from(set);
  }, [audit]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return audit.filter((entry) => {
      if (auditPlatform !== "all" && entry.platform !== auditPlatform) return false;
      if (auditStatus !== "all" && entry.status !== auditStatus) return false;
      if (q) {
        const hay = [
          entry.action,
          entry.actor,
          entry.targetId ?? "",
          entry.platform ?? "",
          JSON.stringify(entry.detailJson),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [audit, auditPlatform, auditStatus, auditSearch]);

  const allBridgeTabs = useMemo(
    () => (bridgeStatus?.clients ?? []).flatMap((client) => client.tabs),
    [bridgeStatus],
  );

  const handleSavePersona = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = parsePersonaForm(effectiveForm);
    if (!payload.name) return;
    try {
      if (creatingNewPersona) {
        await onCreatePersona(payload);
        setCreatingNewPersona(false);
        setPersonaDirtyId(null);
      } else if (activePersona) {
        await onUpdatePersona(activePersona.id, payload);
        setPersonaDirtyId(null);
      }
    } catch {
      // Error notice is displayed by App; preserve unsaved edits.
    }
  };

  const toggleAutoReplyCategory = (cat: string) => {
    const current = effectiveForm.autoReplyCategoriesText
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const next = current.includes(cat) ? current.filter((x) => x !== cat) : [...current, cat];
    updateFormField("autoReplyCategoriesText", next.join(", "));
  };

  const navItems: Array<{ id: SettingsSection; label: string; count?: number }> = [
    { id: "accounts", label: c.nav.accounts, count: accounts.length },
    { id: "personas", label: c.nav.personas, count: personas.length },
    ...(isPro || !hasEmbeddedDesktop ? [{ id: "bridge" as const, label: c.nav.bridge, count: hasEmbeddedDesktop ? undefined : allBridgeTabs.length }] : []),
    { id: "appearance", label: c.nav.appearance },
    ...(isPro ? [{ id: "audit" as const, label: c.nav.audit, count: audit.length }] : []),
  ];

  const accountStatusTone = (status: SocialAccount["status"]) => {
    if (status === "connected") return "ok";
    if (status === "error") return "danger";
    return "warn";
  };

  return {
    c,
    navItems,
    activeSection,
    setSection,
    isPro,
    autoExecuteL0,
    onChangeAutoExecuteL0,
    lang,
    accounts,
    isBusy,
    onIngestComment,
    accountsSection: {
      c, isBusy, accounts, onVerifyAll, onAddAccount, accountStatusTone, confirmDeleteAccId,
      lang, onVerifyAccount, onEditAccount, setConfirmDeleteAccId, onDeleteAccount,
      hasEmbeddedDesktop,
    },
    personasSection: {
      c, isBusy, setCreatingNewPersona, setPersonaForm, setPersonaDirtyId, personas,
      creatingNewPersona, activePersona, setSelectedPersonaId, handleSavePersona,
      effectiveForm, updateFormField, isPro, toggleAutoReplyCategory, lang, onDeletePersona,
    },
    bridgeSection: {
      hasEmbeddedDesktop, c, onOpenGuide, embeddedState, lang, bridgeStatus, allBridgeTabs,
      isPro,
    },
    appearanceSection: {
      t, onOpenGuide, lang, c, theme, onChangeTheme, isPro, density, onChangeDensity,
      onChangeLang, dashboard, isBusy, onExportWorkspace,
    },
    auditLogSection: {
      c, filteredAudit, auditSearch, setAuditSearch, auditPlatform, setAuditPlatform, lang,
      auditStatus, setAuditStatus, auditStatuses, t,
    },
  };
}
