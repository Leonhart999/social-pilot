import type { PersonaProfile,PlatformId,PostDraft,SocialAccount } from "../api";
import type { DraftCreatePayload } from "./DraftEditorModal";
import { BriefForm } from "./promo/BriefForm";
import { DraftListSection } from "./promo/DraftListSection";
import { PreviewSection } from "./promo/PreviewSection";
import { usePromoStudioView } from "./promo/usePromoStudioView";

export interface PromoStudioViewProps {
  lang: "zh" | "en";
  uiMode?: "creator" | "pro";
  personas: PersonaProfile[];
  drafts: PostDraft[];
  busyKey: string | null;
  initialPlatform?: PlatformId | null;
  selectedAccounts: ReadonlyMap<PlatformId, SocialAccount>;
  onReview: () => void;
  onSaveOriginal: (payload: DraftCreatePayload) => Promise<PostDraft>;
  onGeneratePromo: (payload: {
    title: string;
    summary: string;
    url?: string;
    highlights?: string[];
    rawContent?: string;
    mediaPaths?: string[];
    personaId?: string;
    targetPlatforms: PlatformId[];
  }) => Promise<PostDraft[]>;
  onEditDraft: (draft: PostDraft) => void;
  onDeleteDraft: (draftId: string) => Promise<void>;
  onResubmitDraft: (draftId: string) => Promise<void>;
  onCopyText: (text: string) => void;
  onOpenExternalUrl?: (platform: PlatformId, url: string) => void;
}

export function PromoStudioView(props: PromoStudioViewProps) {
  const model = usePromoStudioView(props);
  const {
    c, saved, lang, isBusy, reset, setPreviewMode,
  } = model;
  return (
    <div className="mac-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{c.proTitle}</h1>
        </div>
        <div className="mac-row">
          <span className="mac-muted">{saved ? (lang === "zh" ? "输入已保存在本机" : "Saved locally") : (lang === "zh" ? "仅本次会话保存" : "Session only")}</span>
          <button className="mac-btn" disabled={isBusy} onClick={() => { if (reset(lang === "zh")) setPreviewMode("brief"); }}>{lang === "zh" ? "新建" : "New"}</button>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))",
          gap: 16,
          alignItems: "start",
        }}
      >
        {/* Left Column: Brief Form */}
        <BriefForm {...model.briefForm} />

        {/* Right Column: Live PlatformPreview + Generated Drafts */}
        <div className="mac-stack">
          <PreviewSection {...model.previewSection} />

          {/* Generated Drafts List */}
          <DraftListSection {...model.draftListSection} />
        </div>
      </div>
    </div>
  );
}

export default PromoStudioView;
