import { ArrowLeft,ArrowRight,Loader2,Minus,Plus,RotateCw } from "lucide-react";
import { requiresBrowserHandoff } from "../../../../src/shared/platform-rules";
import { isVideoFirst } from "./shortcuts";
import type { createBrowserActions } from "./browserActions";
import type { useEmbeddedBrowserSession } from "./useEmbeddedBrowserSession";

type Props = ReturnType<typeof useEmbeddedBrowserSession>["browserToolbar"] & { bridge: NonNullable<ReturnType<typeof useEmbeddedBrowserSession>["bridge"]> } & ReturnType<typeof createBrowserActions>;

export function BrowserToolbar({
  isZh, pageMeta, hibernated, platform, effectiveSessionKey, shortcuts, activeShortcutId,
  setHibernated, simple, showTools, setShowTools, drafts, selectedDraft, setSelectedDraftId,
  working, bridge, handleFillDraft, handleInjectMedia, handleSyncComments, handleHibernate,
}: Props) {
  return (
    <div className="embedded-bar">
      <div className="embedded-bar-left">
        <button
          className="mac-btn sm subtle embedded-icon-btn"
          title={isZh ? "后退" : "Back"}
          aria-label={isZh ? "后退" : "Back"}
          disabled={!pageMeta?.canGoBack || hibernated}
          onClick={() => void bridge.goBack(platform, effectiveSessionKey)}
        >
          <ArrowLeft size={14} strokeWidth={1.9} aria-hidden="true" />
        </button>
        <button
          className="mac-btn sm subtle embedded-icon-btn"
          title={isZh ? "前进" : "Forward"}
          aria-label={isZh ? "前进" : "Forward"}
          disabled={!pageMeta?.canGoForward || hibernated}
          onClick={() => void bridge.goForward(platform, effectiveSessionKey)}
        >
          <ArrowRight size={14} strokeWidth={1.9} aria-hidden="true" />
        </button>
        <button
          className="mac-btn sm subtle embedded-icon-btn"
          title={isZh ? "刷新" : "Reload"}
          aria-label={isZh ? "刷新" : "Reload"}
          disabled={hibernated}
          onClick={() => void bridge.reload(platform, effectiveSessionKey)}
        >
          {pageMeta?.loading ? (
            <Loader2 size={14} strokeWidth={1.9} className="spin" aria-hidden="true" />
          ) : (
            <RotateCw size={14} strokeWidth={1.9} aria-hidden="true" />
          )}
        </button>

        {bridge.setZoom && (
          <div className="embedded-zoom-group">
            <button
              className="mac-btn sm subtle embedded-icon-btn"
              title={isZh ? "缩小页面" : "Zoom out"}
              aria-label={isZh ? "缩小页面" : "Zoom out"}
              disabled={hibernated}
              onClick={() => {
                const cur = pageMeta?.zoomFactor ?? 1;
                void bridge.setZoom?.(platform, Math.max(0.6, Math.round((cur - 0.1) * 100) / 100), effectiveSessionKey);
              }}
            >
              <Minus size={13} strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              className="mac-btn sm subtle embedded-zoom-label"
              title={
                isZh
                  ? `点击恢复自适应宽度缩放（当前 ${Math.round((pageMeta?.zoomFactor ?? 1) * 100)}%）`
                  : `Click to reset auto-fit zoom (${Math.round((pageMeta?.zoomFactor ?? 1) * 100)}%)`
              }
              disabled={hibernated}
              onClick={() => void bridge.setZoom?.(platform, "auto", effectiveSessionKey)}
            >
              {Math.round((pageMeta?.zoomFactor ?? 1) * 100)}%
            </button>
            <button
              className="mac-btn sm subtle embedded-icon-btn"
              title={isZh ? "放大页面" : "Zoom in"}
              aria-label={isZh ? "放大页面" : "Zoom in"}
              disabled={hibernated}
              onClick={() => {
                const cur = pageMeta?.zoomFactor ?? 1;
                void bridge.setZoom?.(platform, Math.min(1.5, Math.round((cur + 0.1) * 100) / 100), effectiveSessionKey);
              }}
            >
              <Plus size={13} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="embedded-shortcuts">
          {shortcuts.map((s) => (
            <button
              key={s.id}
              className={`mac-btn sm ${activeShortcutId === s.id ? "primary" : "subtle"}`}
              onClick={() => {
                setHibernated(false);
                void bridge.navigate(platform, s.url, effectiveSessionKey);
              }}
            >
              {isZh ? s.labelZh : s.labelEn}
            </button>
          ))}
        </div>
      </div>

      {simple && <button className="mac-btn sm subtle" aria-expanded={showTools} onClick={() => setShowTools(!showTools)}>
        {showTools ? (isZh ? "收起工具" : "Hide tools") : (isZh ? "发布与同步" : "Publish & sync")}
      </button>}
      {(!simple || showTools) && <div className="embedded-bar-right">
        {drafts.length > 0 && (
          <>
            <select
              className="mac-input embedded-draft-select"
              value={selectedDraft?.id ?? ""}
              onChange={(e) => setSelectedDraftId(e.target.value)}
              disabled={working || hibernated}
              title={isZh ? "选择要填入的草稿" : "Select draft to fill"}
            >
              {drafts.map((d) => (
                <option key={d.id} value={d.id}>
                  {(d.title || d.body).slice(0, 22)}
                </option>
              ))}
            </select>
            <button
              className="mac-btn sm primary"
              disabled={working || hibernated}
              onClick={() => void handleFillDraft()}
            >
              {isZh ? "填入草稿" : "Fill Draft"}
            </button>
          </>
        )}
        {(!requiresBrowserHandoff(platform) || isVideoFirst(platform)) && (
          <button
            className="mac-btn sm"
            disabled={working || hibernated}
            onClick={() => void handleInjectMedia()}
          >
            {requiresBrowserHandoff(platform)
              ? isZh ? "选择视频" : "Select video"
              : isZh ? "传视频/图" : "Upload Media"}
          </button>
        )}
        <button
          className="mac-btn sm"
          disabled={working || hibernated}
          onClick={() => void handleSyncComments()}
        >
          {isZh ? "同步评论" : "Sync Comments"}
        </button>
        <button
          className="mac-btn sm subtle"
          disabled={hibernated}
          onClick={() => void handleHibernate()}
          title={isZh ? "休眠释放内存（保留登录态）" : "Hibernate to save RAM"}
        >
          {isZh ? "休眠" : "Sleep"}
        </button>
      </div>}
    </div>
  );
}
