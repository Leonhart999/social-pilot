import { pageContextScript, trustedPage } from "./handoff.mjs";

export async function checkAuthInView(platform, wc, cfg) {
  const currentUrl = wc.getURL() || "";
  if (cfg.manualHandoff) {
    const signedOut = { ok: true, loggedIn: false, loaded: true };
    if (!trustedPage(cfg, currentUrl)) return signedOut;
    try {
      const result = await wc.executeJavaScript(`((page) => {
        if (!page) return null;
        const el = page.profile;
        const name = (el.getAttribute("alt") || el.textContent || "").trim().slice(0, 60);
        const handle = /^(avatar|头像|用户头像)$/i.test(name) ? null : name || null;
        return { handle, url: page.url };
      })(${pageContextScript(cfg)})`);
      return result && currentUrl === wc.getURL() ? { ...signedOut, ...result, loggedIn: true } : signedOut;
    } catch {
      return { ...signedOut, ok: false, error: "Cannot verify this page. Sign in and complete verification first." };
    }
  }
  const onLoginPage = (cfg.loginUrlHints || []).some((h) => currentUrl.toLowerCase().includes(h));
  if (onLoginPage) {
    return { ok: true, loggedIn: false, loaded: true, url: currentUrl };
  }

  try {
    const res = await wc.executeJavaScript(`(async () => {
        const cleanHandle = (raw) => {
          const s = String(raw || "").replace(/\\s+/g, " ").trim();
          if (!s) return null;
          const cleaned = s
            .replace(/^(点击打开|查看|进入)\\s*/, "")
            .replace(/的(个人)?主页$/, "")
            .replace(/的?头像$/, "")
            .trim();
          return (cleaned || s).slice(0, 60) || null;
        };
        if (${JSON.stringify(platform)} === "xiaohongshu") {
          for (const apiUrl of [
            "https://creator.xiaohongshu.com/api/galaxy/user/info",
            "https://edith.xiaohongshu.com/api/sns/web/v2/user/me",
          ]) {
            try {
              const resp = await fetch(apiUrl, { credentials: "include" });
              if (!resp.ok) continue;
              const json = await resp.json();
              const d = json && json.data;
              if (d && !d.guest) {
                const name = d.userName || d.nickName || d.nickname || d.name || d.redId || d.user_id;
                if (name) {
                  return { loggedIn: true, handle: cleanHandle(name) };
                }
              }
            } catch {}
          }
          // Fallback for new Xiaohongshu creator dashboard DOM
          try {
            const bodyText = document.body?.innerText || "";
            if (/小红书账号[:：]\s*\d+/.test(bodyText)) {
              const headerName =
                document.querySelector('[class*="header"] [class*="name"], [class*="account"] [class*="name"], [class*="user"] [class*="name"]')?.textContent ||
                "";
              const cleaned = cleanHandle(headerName);
              return { loggedIn: true, handle: cleaned };
            }
          } catch {}
        }
        if (${JSON.stringify(platform)} === "bilibili") {
          try {
            const resp = await fetch("https://api.bilibili.com/x/web-interface/nav", { credentials: "include" });
            const json = await resp.json();
            if (json && json.code === 0 && json.data && json.data.isLogin) {
              const handle = cleanHandle(json.data.uname || json.data.mid);
              return { loggedIn: true, handle };
            }
          } catch {}
        }
        if (${JSON.stringify(platform)} === "zhihu") {
          try {
            const resp = await fetch("https://www.zhihu.com/api/v4/me", { credentials: "include" });
            if (resp.ok) {
              const json = await resp.json();
              if (json && (json.name || json.url_token || json.id)) {
                const handle = cleanHandle(json.name || json.url_token || json.id);
                return { loggedIn: true, handle };
              }
            }
          } catch {}
        }
        if (${JSON.stringify(platform)} === "wechat_mp") {
          const nickEl = document.querySelector(".weui-desktop-account__nickname, [class*='account__nickname']");
          if (nickEl) {
            return { loggedIn: true, handle: cleanHandle(nickEl.textContent) };
          }
          if (/[?&]token=\d+/.test(location.href)) {
            return { loggedIn: true, handle: null };
          }
        }
        if (${JSON.stringify(platform)} === "x") {
          const btn = document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]');
          if (btn) {
            const txt = (btn.innerText || btn.textContent || "").trim();
            const atMatch = txt.match(/@[A-Za-z0-9_]+/);
            const firstLine = txt.split(/\\r?\\n/).map((s) => s.trim()).find(Boolean) || "";
            return { loggedIn: true, handle: cleanHandle(atMatch ? atMatch[0] : firstLine) };
          }
        }
        if (${JSON.stringify(platform)} === "bluesky") {
          try {
            const raw = localStorage.getItem("BSKY_STORAGE");
            if (raw) {
              const parsed = JSON.parse(raw);
              const handle = parsed?.session?.currentAccount?.handle;
              if (handle) return { loggedIn: true, handle: cleanHandle(handle) };
            }
          } catch {}
        }
        const selectors = ${JSON.stringify(cfg.authSelectors || [])};
        for (const sel of selectors) {
          try {
            const el = document.querySelector(sel);
            if (el) {
              const imgAlt = el.getAttribute?.("alt") || el.querySelector?.("img[alt]")?.getAttribute?.("alt") || "";
              const handle = cleanHandle(imgAlt || el.textContent || "");
              return { loggedIn: true, handle };
            }
          } catch {}
        }
        return { loggedIn: false, handle: null };
      })()`);
    return { ok: true, loaded: true, url: currentUrl, ...res };
  } catch (err) {
    return { ok: false, loggedIn: false, error: err instanceof Error ? err.message : String(err) };
  }
}
