import { clipboard } from "electron";
import { pageContextScript, trustedPage } from "./handoff.mjs";

export async function syncCommentsInView(platform, wc, cfg) {
  const blocked = { ok: false, comments: [], error: "Open the platform page, sign in and complete verification first." };
  if (cfg.manualHandoff && !trustedPage(cfg, wc.getURL())) return blocked;
  try {
    const comments = await wc.executeJavaScript(`(() => {
        const page = ${cfg.manualHandoff ? pageContextScript(cfg) : "null"};
        if (${Boolean(cfg.manualHandoff)} && !page) return null;
        const cfg = ${JSON.stringify({
          platform,
          itemSelectors: cfg.commentItemSelectors || [],
          authorSelectors: cfg.commentAuthorSelectors || [],
          bodySelectors: cfg.commentBodySelectors || [],
        })};
        const results = [];
        const seen = new Set();
        const items = [];
        for (const sel of cfg.itemSelectors) {
          try {
            document.querySelectorAll(sel).forEach((n) => {
              if (!page || page.visible(n)) items.push(n);
            });
          } catch {}
        }
        const isSelfAuthoredItem = (item) => {
          try {
            if (
              item.querySelector(
                '.up-icon, .up-tag, .bili-comment-up-icon, [class*="up-tag"], [class*="author-tag"], [class*="is-up"], [class*="is-author"], [data-is-up="true"]'
              )
            ) {
              return true;
            }
            const badges = item.querySelectorAll('span, i, em, [class*="badge"], [class*="tag"], [class*="label"]');
            for (const b of badges) {
              const txt = (b.textContent || "").trim();
              if (/^(up|up主|作者|博主|答主|author)$/i.test(txt)) {
                return true;
              }
            }
          } catch {}
          return false;
        };
        const receivedAt = new Date().toISOString();
        for (const item of items.slice(0, 50)) {
          if (isSelfAuthoredItem(item)) continue;
          let body = "";
          for (const sel of cfg.bodySelectors) {
            const b = item.querySelector(sel);
            if (b && (!page || page.visible(b)) && (b.innerText || b.textContent || "").trim()) {
              body = (b.innerText || b.textContent || "").trim().slice(0, 1500);
              break;
            }
          }
          if (!body) continue;
          let authorName = "Unknown";
          for (const sel of cfg.authorSelectors) {
            const a = item.querySelector(sel);
            if (a && (!page || page.visible(a)) && (a.textContent || "").trim()) {
              authorName = (a.textContent || "")
                .trim()
                .replace(/\\s*(UP主|UP|作者|Author)\\s*$/i, "")
                .trim()
                .slice(0, 80);
              break;
            }
          }
          const key = (page ? page.url + "|" : "") + authorName + "|" + body;
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({
            platform: cfg.platform,
            externalCommentId: "emb-" + cfg.platform + "-" + Math.abs(key.split("").reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 0)),
            externalPostId: page ? page.url : location.href,
            externalPostTitle: (document.title || "").trim().slice(0, 160),
            authorHandle: authorName,
            authorName,
            body,
            receivedAt,
          });
        }
        return results;
      })()`);
    if (cfg.manualHandoff && (!Array.isArray(comments) || !trustedPage(cfg, wc.getURL()))) return blocked;
    return { ok: true, comments: Array.isArray(comments) ? comments : [] };
  } catch (err) {
    return { ok: false, comments: [], error: err instanceof Error ? err.message : String(err) };
  }
}

export async function handOffReply(manager, platform, url, replyText, accountKey, cfg = {}) {
  const blocked = { ok: false, error: "Open the original comment on the platform and sign in before copying a reply." };
  if (cfg.manualHandoff && !trustedPage(cfg, url)) return blocked;
  const openRes = await manager.openPlatform(platform, url, accountKey);
  if (!openRes.ok) {
    return { ok: false, error: openRes.error || "Failed to open platform page." };
  }
  if (cfg.manualHandoff) {
    if (!trustedPage(cfg, openRes.url)) return blocked;
    const auth = await manager.checkAuth(platform, accountKey);
    if (!auth.ok || !auth.loggedIn || !trustedPage(cfg, auth.url)) return blocked;
    if (!replyText?.trim() || !clipboard?.writeText) return { ok: false, error: "No reply to copy or clipboard unavailable." };
    url = auth.url;
  }
  if (typeof replyText === "string" && replyText.trim() && clipboard?.writeText) {
    try {
      clipboard.writeText(replyText);
    } catch {
      if (cfg.manualHandoff) return { ok: false, error: "Could not copy the reply. Paste it manually on the platform." };
    }
  }
  return { ok: true, mode: "embedded_handoff", url: cfg.manualHandoff ? url : openRes.url || url };
}
