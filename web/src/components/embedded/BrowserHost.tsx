import type { useEmbeddedBrowserSession } from "./useEmbeddedBrowserSession";

type Props = ReturnType<typeof useEmbeddedBrowserSession>["browserHost"];

export function BrowserHost({
  hostRef, hibernated, isZh, setHibernated, suspended, pageMeta,
}: Props) {
  return (
    <div ref={hostRef} className="embedded-browser-host">
      {hibernated ? (
        <div className="embedded-placeholder">
          <div style={{ fontWeight: 600, fontSize: 15 }}>
            {isZh ? "页面已休眠（登录状态已保留）" : "Page hibernated (sign-in preserved)"}
          </div>
          <button
            className="mac-btn primary"
            onClick={() => setHibernated(false)}
          >
            {isZh ? "唤醒页面" : "Wake Page"}
          </button>
        </div>
      ) : suspended ? (
        <div className="embedded-placeholder">
          <span className="mac-muted">{isZh ? "弹窗打开中，内置网页已暂隐" : "Paused while dialog is open"}</span>
        </div>
      ) : (
        <div className="embedded-placeholder">
          <span className="mac-muted">
            {pageMeta?.loading
              ? isZh
                ? "正在加载平台页面…"
                : "Loading platform page…"
              : isZh
                ? "内置浏览器已就绪"
                : "Built-in browser ready"}
          </span>
        </div>
      )}
    </div>
  );
}
