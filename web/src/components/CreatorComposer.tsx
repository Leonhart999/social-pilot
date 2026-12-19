import { useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { PlatformId, PostDraft } from "../api";
import { formatPlatformName, MESSAGES, translateStatus } from "../i18n";
import { Icons, PlatformIcon } from "../platforms";
import { draftText, isDemoAccount, platformOrder } from "../workspace";
import { PlatformPreview } from "./PlatformPreview";
import type { PromoStudioViewProps } from "./PromoStudioView";
import { useComposition } from "./useComposition";

function truncateByGrapheme(text: string, maxLength: number): string {
  const Segmenter = (Intl as typeof Intl & { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (typeof Segmenter === "function") {
    const segmenter = new Segmenter(undefined, { granularity: "grapheme" });
    let result = "";
    let count = 0;
    for (const { segment } of segmenter.segment(text)) {
      if (count >= maxLength) break;
      result += segment;
      count += 1;
    }
    return result;
  }
  return Array.from(text).slice(0, maxLength).join("");
}

export default function CreatorComposer({
  lang,
  personas,
  drafts,
  selectedAccounts,
  busyKey,
  initialPlatform = null,
  onGeneratePromo,
  onEditDraft,
  onDeleteDraft,
  onCopyText,
  onReview,
  onSaveOriginal,
}: PromoStudioViewProps) {
  const zh = lang === "zh";
  const name = (pid: PlatformId) => formatPlatformName(lang, pid);
  const connected = platformOrder.filter((id) => {
    const a = selectedAccounts.get(id);
    return a && a.status === "connected" && !isDemoAccount(a);
  });
  const { form, field, reset, saved } = useComposition("creator", initialPlatform, connected);
  const { title, summary, url, highlightsText, personaId, targetPlatforms: targets } = form;
  const [preview, setPreview] = useState<PlatformId | null>(null);
  const [results, setResults] = useState<PostDraft[]>([]);
  const [history, setHistory] = useState(false);
  const previewRef = useRef<HTMLElement>(null);
  const current = preview && targets.includes(preview) ? preview : targets[0];
  const account = current && selectedAccounts.get(current);
  const belongs = (d: PostDraft) => !d.accountId || d.accountId === selectedAccounts.get(d.platform)?.id;
  const visible = drafts.filter(belongs).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const result = results.find((d) => d.platform === current && belongs(d));
  const generated = result && visible.find((d) => d.id === result.id);
  const highlights = highlightsText
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
  const tags = [
    ...new Set(
      form.customTagInput
        .split(/[\s,，]+/)
        .map((x) => x.replace(/^#+/, ""))
        .filter(Boolean),
    ),
  ];
  const mediaPaths = form.mediaInput
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
  const body = [summary.trim(), ...highlights, url.trim()].filter(Boolean).join("\n\n");
  const busy = !!busyKey;
  const change = () => setResults([]);
  const compose = async (manual: boolean) => {
    if (busy || !current || !summary.trim()) return;
    try {
      if (manual) {
        const draft = await onSaveOriginal({
          platform: current,
          accountId: account?.id,
          title: title.trim() || null,
          body,
          tags,
          mediaPaths,
        });
        setResults([draft]);
      } else {
        const generatedDrafts = await onGeneratePromo({
          title: title.trim() || truncateByGrapheme(summary.trim(), 48),
          summary: summary.trim(),
          url: url.trim() || undefined,
          highlights,
          personaId: personas.find((p) => p.id === personaId)?.id,
          rawContent: tags.length ? tags.map((t) => `#${t}`).join(" ") : undefined,
          mediaPaths,
          targetPlatforms: targets,
        });
        setResults(generatedDrafts);
      }
      setHistory(false);
      if (window.innerWidth < 850)
        requestAnimationFrame(() => previewRef.current?.scrollIntoView({ block: "start" }));
    } catch {
      /* Keep local input on failure. */
    }
  };
  return (
    <div className="mac-stack creator-compose">
      <div className="page-header">
        <h1 className="page-title">{zh ? "创作" : "Create"}</h1>
        <div className="mac-row">
          <button
            className="mac-btn subtle"
            disabled={busy}
            onClick={() => {
              if (reset(zh)) {
                change();
                setPreview(null);
                setHistory(false);
              }
            }}
          >
            <Plus size={14} />
            {zh ? "新建" : "New"}
          </button>
          <button
            className="mac-btn"
            aria-pressed={history}
            onClick={() => {
              setHistory(!history);
              if (window.innerWidth < 850)
                requestAnimationFrame(() => previewRef.current?.scrollIntoView({ block: "start" }));
            }}
          >
            {history ? (zh ? "返回预览" : "Preview") : zh ? "草稿箱" : "Drafts"}{" "}
            {!history && visible.length > 0 ? visible.length : ""}
          </button>
          <button className="mac-btn" onClick={onReview}>
            {zh ? "待确认" : "Review"}
          </button>
        </div>
      </div>
      <div className="compose-grid">
        <form
          className="mac-card mac-stack-sm"
          onChange={change}
          onSubmit={(e) => {
            e.preventDefault();
            void compose((e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "original");
          }}
        >
          <fieldset disabled={busy} className="mac-stack-sm">
            <label className="mac-label" htmlFor="promo-title">
              {zh ? "标题（选填）" : "Title (optional)"}
            </label>
            <input
              id="promo-title"
              className="mac-input"
              value={title}
              onChange={(e) => field("title")(e.target.value)}
            />
            <label className="mac-label" htmlFor="promo-summary">
              {zh ? "正文" : "Content"}
            </label>
            <textarea
              id="promo-summary"
              className="mac-input composer-text"
              rows={6}
              required
              value={summary}
              onChange={(e) => field("summary")(e.target.value)}
              placeholder={
                zh ? "直接写正文，或输入想让 AI 整理的内容…" : "Write your post or give AI a brief…"
              }
            />
            <details
              className="compose-options"
              onInvalidCapture={(e) => {
                e.currentTarget.open = true;
              }}
            >
              <summary>{zh ? "链接、标签、媒体与写作风格" : "Link, tags, media and style"}</summary>
              <div className="mac-stack-sm">
                <label>
                  {zh ? "链接" : "Link"}
                  <input
                    type="url"
                    className="mac-input"
                    value={url}
                    placeholder="https://"
                    onChange={(e) => field("url")(e.target.value)}
                  />
                </label>
                <label>
                  {zh ? "标签（空格分隔）" : "Tags (space separated)"}
                  <input
                    className="mac-input"
                    value={form.customTagInput}
                    onChange={(e) => field("customTagInput")(e.target.value)}
                  />
                </label>
                <label>
                  {zh ? "媒体路径或链接（每行一个）" : "Media paths or URLs (one per line)"}
                  <textarea
                    rows={2}
                    className="mac-input"
                    value={form.mediaInput}
                    onChange={(e) => field("mediaInput")(e.target.value)}
                  />
                </label>
                <label>
                  {zh ? "补充要点" : "Highlights"}
                  <textarea
                    rows={2}
                    className="mac-input"
                    value={highlightsText}
                    onChange={(e) => field("highlightsText")(e.target.value)}
                  />
                </label>
                {personas.length > 0 && (
                  <label>
                    {zh ? "写作风格" : "Writing style"}
                    <select
                      className="mac-input"
                      value={personaId}
                      onChange={(e) => field("personaId")(e.target.value)}
                    >
                      <option value="">{zh ? "默认" : "Default"}</option>
                      {personas.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </details>
            <strong>{zh ? "目标平台" : "Platforms"}</strong>
            <div className="mac-row compose-targets">
              {platformOrder.map((pid) => {
                const selected = targets.includes(pid);
                const target = selectedAccounts.get(pid);
                return (
                  <button
                    type="button"
                    className="mac-btn"
                    key={pid}
                    aria-pressed={selected}
                    onClick={() => {
                      field("targetPlatforms")(
                        selected ? targets.filter((id) => id !== pid) : [...targets, pid],
                      );
                      if (!selected) setPreview(pid);
                      change();
                    }}
                  >
                    <PlatformIcon platform={pid} size={14} />
                    {name(pid)}
                    {selected && target && <small>{target.handle}</small>}
                  </button>
                );
              })}
            </div>
            {targets.some((pid) => !selectedAccounts.has(pid)) && (
              <small className="mac-muted">
                {zh
                  ? "未绑定账号的内容会保存为本地草稿，绑定账号后可提交。"
                  : "Connect an account before submitting a draft for that platform."}
              </small>
            )}
            <div className="mac-between compose-submit">
              <span className="mac-muted" role="status">
                {!saved
                  ? zh
                    ? "仅本次会话保存"
                    : "Session only"
                  : zh
                    ? "输入已保存在本机"
                    : "Saved locally"}
              </span>
              <div className="mac-row">
                <button
                  className="mac-btn"
                  type="submit"
                  value="original"
                  disabled={!summary.trim() || !current}
                >
                  {zh ? "保存原文" : "Save original"}
                  {current ? ` · ${name(current)}` : ""}
                </button>
                <button
                  className="mac-btn primary"
                  type="submit"
                  disabled={!summary.trim() || !targets.length}
                >
                  <Icons.Sparkles size={14} />
                  {busyKey === "generate-promo"
                    ? zh
                      ? "生成中…"
                      : "Generating…"
                    : zh
                      ? "生成文案"
                      : "Generate"}
                </button>
              </div>
            </div>
          </fieldset>
        </form>
        <section className="mac-card mac-stack-sm compose-preview" ref={previewRef}>
          {history ? (
            <>
              <strong>{zh ? "当前账号的草稿" : "Drafts for active accounts"}</strong>
              {!visible.length && <div className="mac-empty">{zh ? "暂无草稿" : "No drafts"}</div>}
              {visible.map((d) => (
                <article key={d.id} className="history-item mac-stack-sm">
                  <div className="mac-between">
                    <span>
                      {name(d.platform)} ·{" "}
                      {d.accountId
                        ? selectedAccounts.get(d.platform)?.handle
                        : zh
                          ? "未绑定账号"
                          : "Unassigned"}
                    </span>
                    <span className="mac-muted">{translateStatus(MESSAGES[lang], d.status)}</span>
                  </div>
                  <strong>{d.title || d.body.slice(0, 70)}</strong>
                  <div className="mac-row">
                    <button className="mac-btn sm" disabled={busy} onClick={() => onEditDraft(d)}>
                      {zh ? "编辑" : "Edit"}
                    </button>
                    <button
                      className="mac-btn sm subtle"
                      onClick={() => onCopyText(draftText(d))}
                    >
                      {zh ? "复制" : "Copy"}
                    </button>
                    <button
                      className="mac-btn sm subtle"
                      aria-label={zh ? "删除草稿" : "Delete draft"}
                      disabled={busy}
                      onClick={() => void onDeleteDraft(d.id).catch(() => {})}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </article>
              ))}
            </>
          ) : (
            <>
              <strong>
                {generated ? (zh ? "草稿预览" : "Draft preview") : zh ? "实时预览" : "Live preview"}
              </strong>
              {!current ? (
                <div className="mac-empty">
                  {zh ? "选择目标平台查看预览" : "Select a platform to preview"}
                </div>
              ) : (
                <>
                  <div className="mac-segmented">
                    {targets.map((pid) => (
                      <button
                        key={pid}
                        className={`seg-btn ${current === pid ? "active" : ""}`}
                        aria-pressed={current === pid}
                        onClick={() => setPreview(pid)}
                      >
                        {name(pid)}
                      </button>
                    ))}
                  </div>
                  <PlatformPreview
                    lang={lang}
                    platform={current}
                    title={generated ? generated.title : title}
                    body={generated?.body ?? body}
                    tags={generated?.tags ?? tags}
                    mediaPaths={generated?.mediaPaths ?? mediaPaths}
                    authorName={account?.displayName ?? "SocialPilot"}
                    authorHandle={account?.handle ?? "@socialpilot"}
                  />
                  {generated && (
                    <div className="mac-row">
                      <span className="mac-muted">{translateStatus(MESSAGES[lang], generated.status)}</span>
                      <button className="mac-btn" onClick={() => onEditDraft(generated)}>
                        {zh ? "编辑草稿" : "Edit draft"}
                      </button>
                      <button className="mac-btn subtle" onClick={change}>
                        {zh ? "查看原文" : "Original"}
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
