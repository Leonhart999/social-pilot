// Shared by the main process and serialized page scripts. Do not rely on module scope.
export function trustedPage(cfg, rawUrl, publishing = false) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" || url.port || url.username || url.password || !cfg.matchHosts.includes(url.hostname)) return false;
    if (cfg.loginUrlHints.some((hint) => url.href.toLowerCase().includes(hint.toLowerCase()))) return false;
    if (!publishing) return true;
    const host = new URL(cfg.publishUrl).hostname;
    if (url.hostname !== host && !(cfg.platform === "weibo" && url.hostname === "www.weibo.com")) return false;
    return cfg.publishPaths.some((prefix) => prefix === "/" ? url.pathname === "/"
      : url.pathname === prefix || url.pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`));
  } catch {
    return false;
  }
}

// Executed in the main frame only. Recheck the live URL after navigation and reject
// sign-in/verification overlays even if the underlying editor is still mounted.
function pageContext(cfg, publishing, trusted) {
  const allowed = () => window === window.top && trusted(cfg, location.href, publishing);
  if (!allowed()) return null;
  const visible = (el) => {
    if (!el?.getClientRects().length || el.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
    const style = el.ownerDocument.defaultView.getComputedStyle(el);
    return style.visibility !== "hidden" && style.display !== "none" && style.opacity !== "0";
  };
  const first = (selectors) => {
    for (const sel of selectors) {
      for (const el of document.querySelectorAll(sel)) if (visible(el)) return el;
    }
  };
  const blocked = () => first([
    'iframe[src*="captcha" i], [class*="captcha" i], [id*="captcha" i], .geetest_panel, iframe[src*="geetest" i]',
    'input[placeholder*="验证码"], input[type="password"], [class*="login-dialog" i], [class*="login-modal" i]',
  ]);
  if (blocked()) return null;
  const profile = first(cfg.authSelectors);
  if (!profile || /^(登录|注册|未登录|log in|sign in)$/i.test((profile.textContent || profile.getAttribute("alt") || "").trim())) return null;

  function postField(el) {
    if (el.disabled || el.readOnly || el.closest(':disabled, [inert], [aria-disabled="true"], [aria-readonly="true"], [role="search"], [role="searchbox"]')) return false;
    if ((cfg.replySelectors || []).some((sel) => el.closest(sel)) || (cfg.commentItemSelectors || []).some((sel) => el.closest(sel))) return false;
    for (let node = el; node; node = node.parentElement) {
      const hints = ["id", "class", "name", "placeholder", "data-placeholder", "aria-label", "type"]
        .map((attr) => {
          const value = node.getAttribute(attr) || "";
          return cfg.platform === "douban" && node.id === "isay-cont" && attr === "name" && value === "comment" ? "" : value;
        }).join(" ");
      if (/search|reply|comment|搜索|搜一搜|回复|评论/i.test(hints)) return false;
    }
    return true;
  }
  return { cfg, allowed: () => allowed() && !blocked() && visible(profile), visible, postField, profile, url: location.origin + location.pathname };
}

export function pageContextScript(cfg, publishing = false) {
  return `(${pageContext})(${JSON.stringify(cfg)}, ${publishing}, ${trustedPage})`;
}
