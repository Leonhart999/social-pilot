import React,{ useEffect,useMemo,useState } from "react";
import type { PlatformId,PostDraft } from "../../api";
import { isDemoAccount,platformOrder } from "../../workspace";
import type { PromoStudioViewProps } from "../PromoStudioView";
import { useComposition } from "../useComposition";
import { COPY,VIDEO_EXAMPLE } from "./copy";

export function usePromoStudioView({
  lang,
  personas,
  drafts,
  busyKey,
  selectedAccounts,
  initialPlatform = null,
  onGeneratePromo,
  onEditDraft,
  onDeleteDraft,
  onResubmitDraft,
  onCopyText,
  onOpenExternalUrl,
}: PromoStudioViewProps) {
  const c = COPY[lang];
  const isBusy = busyKey !== null;

  const defaultPersonaId = useMemo(
    () => personas.find((p) => p.isDefault)?.id ?? personas[0]?.id ?? "",
    [personas]
  );

  const defaults = platformOrder.filter(id => {
    const account = selectedAccounts.get(id);
    return account && account.status === "connected" && !isDemoAccount(account);
  });
  const { form, field, reset, saved } = useComposition("pro", initialPlatform, defaults);
  const { title, summary, url, highlightsText, personaId, tags, customTagInput, mediaPaths, mediaInput, targetPlatforms } = form;
  const setTitle = field("title");
  const setSummary = field("summary");
  const setUrl = field("url");
  const setHighlightsText = field("highlightsText");
  const setPersonaId = field("personaId");
  const setTags = field("tags");
  const setCustomTagInput = field("customTagInput");
  const setMediaPaths = field("mediaPaths");
  const setMediaInput = field("mediaInput");
  const setTargetPlatforms = field("targetPlatforms");
  const [previewPlatform, setPreviewPlatform] = useState<PlatformId>("bilibili");
  const [previewMode, setPreviewMode] = useState<"brief" | "draft">("brief");
  const [draftFilter, setDraftFilter] = useState<PlatformId | "all">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (initialPlatform) {
      setPreviewPlatform(initialPlatform);
    }
  }, [initialPlatform]);

  const effectivePersonaId = personaId || defaultPersonaId;
  const activePersona = useMemo(
    () => personas.find((p) => p.id === effectivePersonaId) ?? null,
    [personas, effectivePersonaId]
  );

  const effectivePreviewPlatform: PlatformId = useMemo(() => {
    if (targetPlatforms.includes(previewPlatform)) return previewPlatform;
    return targetPlatforms[0] ?? "bilibili";
  }, [targetPlatforms, previewPlatform]);

  const parsedHighlights = useMemo(
    () =>
      highlightsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    [highlightsText]
  );

  const livePreviewBody = useMemo(() => {
    const parts: string[] = [];
    if (summary.trim()) parts.push(summary.trim());
    if (parsedHighlights.length > 0) {
      parts.push(parsedHighlights.map((h) => `- ${h}`).join("\n"));
    }
    if (url.trim()) parts.push(url.trim());
    return parts.join("\n\n");
  }, [summary, parsedHighlights, url]);

  const sortedDrafts = useMemo(
    () =>
      drafts
        .filter(d => !d.accountId || d.accountId === selectedAccounts.get(d.platform)?.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [drafts, selectedAccounts]
  );

  const filteredDrafts = useMemo(
    () =>
      draftFilter === "all"
        ? sortedDrafts
        : sortedDrafts.filter((d) => d.platform === draftFilter),
    [sortedDrafts, draftFilter]
  );

  const latestDraftForPreview = useMemo(
    () => sortedDrafts.find((d) => d.platform === effectivePreviewPlatform) ?? null,
    [sortedDrafts, effectivePreviewPlatform]
  );

  const normalizeTag = (raw: string) => raw.trim().replace(/^#+/, "");

  const toggleTag = (raw: string) => {
    const clean = normalizeTag(raw);
    if (!clean) return;
    setTags((prev) =>
      prev.includes(clean) ? prev.filter((item) => item !== clean) : [...prev, clean]
    );
  };

  const addCustomTag = () => {
    const clean = normalizeTag(customTagInput);
    if (!clean) return;
    setTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setCustomTagInput("");
  };

  const addMediaPath = () => {
    const clean = mediaInput.trim();
    if (!clean) return;
    setMediaPaths((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setMediaInput("");
  };

  const togglePlatform = (pid: PlatformId) => {
    setPreviewMode("brief");
    if (!targetPlatforms.includes(pid)) setPreviewPlatform(pid);
    setTargetPlatforms(targetPlatforms.includes(pid) ? targetPlatforms.filter(id => id !== pid) : [...targetPlatforms, pid]);
  };

  const handleFillExample = () => {
    const example = VIDEO_EXAMPLE[lang];
    if (!reset(lang === "zh")) return;
    setTitle(example.title);
    setSummary(example.summary);
    setUrl(example.url);
    setHighlightsText(example.highlights);
    setTags(example.tags);
    if (targetPlatforms.length === 0) {
      setTargetPlatforms(defaults);
      setPreviewPlatform("bilibili");
    }
    setPreviewMode("brief");
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim() || targetPlatforms.length === 0) return;
    const rawContent = tags.length > 0 ? `Tags: ${tags.map((t) => `#${t}`).join(" ")}` : undefined;
    try {
      await onGeneratePromo({
        title: title.trim(),
        summary: summary.trim(),
        url: url.trim() || undefined,
        highlights: parsedHighlights.length > 0 ? parsedHighlights : undefined,
        rawContent,
        mediaPaths: mediaPaths.length > 0 ? mediaPaths : undefined,
        personaId: effectivePersonaId || undefined,
        targetPlatforms,
      });
      setPreviewMode("draft");
    } catch {
      // Error notice is displayed by App; preserve form state.
    }
  };

  const handleCopyDraft = (draft: PostDraft) => {
    const chunks = [
      draft.title ? draft.title : "",
      draft.body,
      draft.tags.length > 0 ? draft.tags.map((t) => (t.startsWith("#") ? t : `#${t}`)).join(" ") : "",
    ].filter(Boolean);
    onCopyText(chunks.join("\n\n"));
    setCopiedId(draft.id);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === draft.id ? null : cur));
    }, 1600);
  };

  const previewSource =
    previewMode === "draft" && latestDraftForPreview
      ? {
          title: latestDraftForPreview.title,
          body: latestDraftForPreview.body,
          tags: latestDraftForPreview.tags,
          mediaPaths: latestDraftForPreview.mediaPaths ?? [],
        }
      : {
          title: title.trim() || null,
          body: livePreviewBody,
          tags,
          mediaPaths,
        };

  const statusLabels = c.proStatusMap;

  return {
    c,
    saved,
    lang,
    isBusy,
    reset,
    setPreviewMode,
    briefForm: {
      setPreviewMode, handleGenerate, c, handleFillExample, targetPlatforms, title, setTitle,
      summary, setSummary, url, setUrl, effectivePersonaId, setPersonaId, personas,
      highlightsText, setHighlightsText, lang, tags, toggleTag, customTagInput,
      setCustomTagInput, addCustomTag, setTags, mediaInput, setMediaInput, addMediaPath,
      mediaPaths, setMediaPaths, setTargetPlatforms, togglePlatform, selectedAccounts,
      isBusy, busyKey,
    },
    previewSection: {
      c, previewMode, setPreviewMode, latestDraftForPreview, targetPlatforms,
      effectivePreviewPlatform, setPreviewPlatform, lang, previewSource, activePersona,
    },
    draftListSection: {
      c, filteredDrafts, draftFilter, setDraftFilter, sortedDrafts, lang, selectedAccounts,
      statusLabels, isBusy, onEditDraft, handleCopyDraft, copiedId, onResubmitDraft,
      onOpenExternalUrl, onDeleteDraft,
    },
  };
}
