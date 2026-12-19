import fs from "node:fs";
import path from "node:path";
import { pageContextScript, trustedPage } from "./handoff.mjs";

export const VIDEO_EXTS = new Set([".mp4", ".mov", ".mkv", ".webm", ".avi", ".flv", ".m4v"]);
export const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"]);

export function getTargetFrames(wc) {
  try {
    const frames = wc.mainFrame && wc.mainFrame.framesInSubtree;
    if (Array.isArray(frames) && frames.length > 0) return frames;
  } catch {}
  return [wc];
}

export async function waitForEditorReady(manager, wc, selectors, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  const selectorJson = JSON.stringify(Array.isArray(selectors) ? selectors : []);
  while (Date.now() < deadline) {
    if (wc.isDestroyed()) return false;
    try {
      let ready = false;
    for (const frame of manager.getTargetFrames(wc)) {
      try {
        if (await frame.executeJavaScript(`(() => {
          const selectors = ${selectorJson};
          const docs = [document];
          for (const f of document.querySelectorAll("iframe")) {
            try { if (f.contentDocument) docs.push(f.contentDocument); } catch {}
          }
          for (const doc of docs) {
            for (const sel of selectors) {
              try {
                for (const el of doc.querySelectorAll(sel)) {
                  if (!el || typeof el.getClientRects !== "function" || !el.getClientRects().length) continue;
                  const s = (el.ownerDocument.defaultView || window).getComputedStyle(el);
                  if (s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0") {
                    return true;
                  }
                }
              } catch {}
            }
          }
          return false;
        })()`)) { ready = true; break; }
      } catch {}
    }
      if (ready) return true;
    } catch {
      // Ignore transient navigation/execution errors while page updates.
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

// CDP evaluates in the main frame by default. Use that exact element's remote
// object ID rather than searching a flattened tree (which also includes iframes).
function videoInput(page, ext) {
  if (!page?.cfg.videoFirst) return null;
  const types = { ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".mkv": "video/x-matroska", ".avi": "video/x-msvideo", ".m4v": "video/x-m4v", ".flv": "video/x-flv" };
  const inputs = Array.from(document.querySelectorAll('input[type="file"]')).filter((el) => {
    if (!page.postField(el) || el.webkitdirectory || el.closest('[class*="avatar" i], [class*="cover" i]')) return false;
    return el.accept.toLowerCase().split(",").some((s) => ["video/*", types[ext], ext].includes(s.trim()));
  });
  if (inputs.length !== 1 || inputs[0].files.length || document.querySelector('video[src]:not([src=""]), video source[src]:not([src=""])')) return null;
  return inputs[0];
}

export async function injectFilesViaCdp(wc, filePaths, options) {
  const validFiles = (Array.isArray(filePaths) ? filePaths : [])
    .filter((p) => typeof p === "string" && p.trim() && fs.existsSync(p.trim()))
    .map((p) => path.resolve(p.trim()));
  if (!validFiles.length) {
    return { injected: 0, reason: "No existing local files provided." };
  }

  const preferKind = options.preferKind || "any";
  const waitMs = typeof options.waitMs === "number" ? options.waitMs : 10000;
  const hasVideo =
    preferKind === "video" ||
    (preferKind === "any" &&
      validFiles.some((f) => VIDEO_EXTS.has(path.extname(f).toLowerCase())));
  const hasImage =
    preferKind === "image" ||
    (preferKind === "any" &&
      validFiles.some((f) => IMAGE_EXTS.has(path.extname(f).toLowerCase())));

  const cfg = options.manual;
  const ext = path.extname(validFiles[0]).toLowerCase();
  const manualUpload = { injected: 0, reason: "Check the selected video or upload it manually, then retry." };
  if (cfg && (!cfg.videoFirst || !VIDEO_EXTS.has(ext) || !trustedPage(cfg, wc.getURL(), true))) return manualUpload;
  const dbg = wc.debugger;
  let attachedHere = false;
  let objectId;
  try {
    if (!dbg.isAttached()) {
      dbg.attach("1.3");
      attachedHere = true;
    }
    if (cfg) {
      const { result } = await dbg.sendCommand("Runtime.evaluate", {
        expression: `(${videoInput})(${pageContextScript(cfg, true)}, ${JSON.stringify(ext)})`,
      });
      if (result?.subtype !== "node" || !result.objectId) return manualUpload;
      objectId = result.objectId;
      if (!trustedPage(cfg, wc.getURL(), true)) return manualUpload;
      await dbg.sendCommand("DOM.setFileInputFiles", { objectId, files: [validFiles[0]] });
      return { injected: 1 };
    }
    await dbg.sendCommand("DOM.enable");

    const deadline = Date.now() + waitMs;
    let bestNodeId = null;
    let sawAnyFileInput = false;

    while (Date.now() <= deadline) {
      const { nodes = [] } = await dbg.sendCommand("DOM.getFlattenedDocument", {
        depth: -1,
        pierce: true,
      });

      let candidateId = null;
      let bestScore = -1;
      for (const node of nodes) {
        if ((node.nodeName || "").toUpperCase() !== "INPUT") continue;
        const attrs = Array.isArray(node.attributes) ? node.attributes : [];
        let inputType = "";
        let accept = "";
        for (let i = 0; i < attrs.length; i += 2) {
          const k = String(attrs[i] || "").toLowerCase();
          const v = String(attrs[i + 1] || "").toLowerCase();
          if (k === "type") inputType = v;
          else if (k === "accept") accept = v;
        }
        if (inputType !== "file") continue;
        sawAnyFileInput = true;

        const acceptsVideo = accept.includes("video") || accept.includes(".mp4");
        const acceptsImage =
          accept.includes("image") ||
          accept.includes(".jpg") ||
          accept.includes(".png") ||
          accept.includes(".jpeg");

        if (preferKind === "video" && acceptsImage && !acceptsVideo) {
          continue;
        }
        if (preferKind === "image" && acceptsVideo && !acceptsImage) {
          continue;
        }

        let score = 0;
        if (hasVideo && acceptsVideo) score += 10;
        if (hasImage && !hasVideo && acceptsImage) score += 10;
        if (!accept) score += 1;
        if (score > bestScore) {
          bestScore = score;
          candidateId = node.nodeId;
        }
      }

      if (candidateId !== null) {
        bestNodeId = candidateId;
        break;
      }
      await new Promise((r) => setTimeout(r, 400));
    }

    if (bestNodeId === null) {
      return {
        injected: 0,
        reason: sawAnyFileInput
          ? `No compatible ${preferKind} file input found on this page.`
          : "No file upload input found on this page yet.",
      };
    }

    await dbg.sendCommand("DOM.setFileInputFiles", {
      nodeId: bestNodeId,
      files: validFiles,
    });

    return { injected: validFiles.length };
  } catch (err) {
    return cfg ? manualUpload : { injected: 0, reason: err instanceof Error ? err.message : String(err) };
  } finally {
    if (objectId && !attachedHere) {
      try { await dbg.sendCommand("Runtime.releaseObject", { objectId }); } catch {}
    }
    if (attachedHere && dbg.isAttached()) {
      try {
        dbg.detach();
      } catch {
        // Ignore detach errors.
      }
    }
  }
}

export async function runInTargetFrames(manager, wc, script) {
  for (const frame of manager.getTargetFrames(wc)) {
    try {
      const res = await frame.executeJavaScript(script);
      if (res) return res;
    } catch {
      // Ignore cross-origin or detached frame errors.
    }
  }
  return false;
}

export async function uploadBilibiliCover(manager, wc, coverPath, cover43Path) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clickByTextScript = (labels, insideModalOnly) => `(() => {
      const labels = ${JSON.stringify(labels)};
      const insideModalOnly = ${Boolean(insideModalOnly)};
      const modalSel = "[class*=\"cover\" i], [class*=\"crop\" i], [class*=\"modal\" i], [class*=\"dialog\" i], .bcc-dialog, .cover-editor";
      const isVisible = (el) => {
        if (!el || typeof el.getClientRects !== "function" || !el.getClientRects().length) return false;
        const s = (el.ownerDocument.defaultView || window).getComputedStyle(el);
        return s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0";
      };
      const nodes = document.querySelectorAll("button, a, span, div, li, p");
      for (const el of nodes) {
        if (!isVisible(el)) continue;
        if (insideModalOnly && !(el.closest && el.closest(modalSel))) continue;
        const txt = (el.textContent || "").trim().replace(/\s+/g, "");
        if (!txt || txt.length > 24) continue;
        if (labels.some((l) => txt === l || txt.includes(l))) {
          el["click"]();
          return txt;
        }
      }
      return false;
    })()`;

  // 1. Open Bilibili cover editor modal (e.g. "更换封面" / "上传封面")
  await manager.runInTargetFrames(
    wc,
    `(() => {
        const isVisible = (el) => {
          if (!el || typeof el.getClientRects !== "function" || !el.getClientRects().length) return false;
          const s = (el.ownerDocument.defaultView || window).getComputedStyle(el);
          return s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0";
        };
        const selectors = [
          ".cover-upload-mask",
          ".cover-preview",
          "[class*=\"cover-upload\" i]",
          "[class*=\"cover-btn\" i]",
          "[class*=\"change-cover\" i]",
        ];
        for (const sel of selectors) {
          const el = document.querySelector(sel);
          if (el && isVisible(el)) {
            el["click"]();
            return sel;
          }
        }
        for (const el of document.querySelectorAll("button, span, div, a")) {
          if (!isVisible(el)) continue;
          const txt = (el.textContent || "").trim().replace(/\s+/g, "");
          if (txt === "更换封面" || txt === "上传封面" || txt === "编辑封面") {
            el["click"]();
            return txt;
          }
        }
        return false;
      })()`
  );
  await sleep(700);

  // 2. Switch to "上传封面" tab inside the cover modal if it opened on frame capture
  await manager.runInTargetFrames(wc, clickByTextScript(["上传封面", "自定义封面"], true));
  await sleep(500);

  // 3. Inject primary 16:10 cover via CDP
  const primaryRes = await manager.injectFilesViaCdp(wc, [coverPath], {
    preferKind: "image",
    waitMs: 5000,
  });
  const coverInjected = (primaryRes.injected || 0) > 0;
  let cover43Injected = false;
  let coverReason = primaryRes.reason;

  if (!coverInjected) {
    return { coverInjected: false, cover43Injected: false, coverReason };
  }

  await sleep(1200);

  // 4. Advance to second aspect ratio step ("下一步") or switch to 4:3 / 3:4 tab
  const steppedNext = await manager.runInTargetFrames(
    wc,
    clickByTextScript(["下一步"], true)
  );
  if (steppedNext) {
    await sleep(800);
  }

  // 5. If a separate 4:3 / 3:4 cover was supplied, switch to its tab (if present) and inject via CDP
  if (cover43Path) {
    await manager.runInTargetFrames(
      wc,
      clickByTextScript(["4:3", "4：3", "3:4", "3：4", "竖屏封面", "竖版封面"], true)
    );
    await sleep(500);
    const secondaryRes = await manager.injectFilesViaCdp(wc, [cover43Path], {
      preferKind: "image",
      waitMs: 4000,
    });
    cover43Injected = (secondaryRes.injected || 0) > 0;
    if (!cover43Injected && secondaryRes.reason) {
      coverReason = secondaryRes.reason;
    }
    if (cover43Injected) {
      await sleep(1000);
    }
  }

  // 6. Confirm / finish the cover modal
  await manager.runInTargetFrames(
    wc,
    clickByTextScript(["完成", "确定", "确认"], true)
  );
  await sleep(600);

  return { coverInjected, cover43Injected, coverReason };
}

export async function uploadXiaohongshuCover(manager, wc, coverPath) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clickByTextScript = (labels, insideModalOnly) => `(() => {
      const labels = ${JSON.stringify(labels)};
      const insideModalOnly = ${Boolean(insideModalOnly)};
      const modalSel = "[class*=\"cover\" i], [class*=\"crop\" i], [class*=\"modal\" i], [class*=\"dialog\" i], .d-modal, .d-drawer";
      const isVisible = (el) => {
        if (!el || typeof el.getClientRects !== "function" || !el.getClientRects().length) return false;
        const s = (el.ownerDocument.defaultView || window).getComputedStyle(el);
        return s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0";
      };
      const nodes = document.querySelectorAll("button, a, span, div, li, p");
      for (const el of nodes) {
        if (!isVisible(el)) continue;
        if (insideModalOnly && !(el.closest && el.closest(modalSel))) continue;
        const txt = (el.textContent || "").trim().replace(/\\s+/g, "");
        if (!txt || txt.length > 20) continue;
        if (labels.some((l) => txt === l || txt.includes(l))) {
          el["click"]();
          return txt;
        }
      }
      return false;
    })()`;

  // 1. Open Xiaohongshu cover editor modal ("设置封面" / "修改封面" / "编辑封面")
  const opened = await manager.runInTargetFrames(
    wc,
    `(() => {
        const isVisible = (el) => {
          if (!el || typeof el.getClientRects !== "function" || !el.getClientRects().length) return false;
          const s = (el.ownerDocument.defaultView || window).getComputedStyle(el);
          return s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0";
        };
        const selectors = [
          "[class*=\"edit-cover\" i]",
          "[class*=\"change-cover\" i]",
          "[class*=\"cover-btn\" i]",
          "[class*=\"cover-upload\" i]",
          ".cover-edit",
        ];
        for (const sel of selectors) {
          const el = document.querySelector(sel);
          if (el && isVisible(el)) {
            el["click"]();
            return sel;
          }
        }
        for (const el of document.querySelectorAll("button, span, div, a")) {
          if (!isVisible(el)) continue;
          const txt = (el.textContent || "").trim().replace(/\\s+/g, "");
          if (txt === "设置封面" || txt === "修改封面" || txt === "编辑封面" || txt === "上传封面") {
            el["click"]();
            return txt;
          }
        }
        return false;
      })()`
  );
  if (!opened) {
    return { coverInjected: false, coverReason: "Xiaohongshu cover button not found yet." };
  }
  await sleep(800);

  // 2. Switch to "上传封面" / "自定义封面" tab inside modal if present
  await manager.runInTargetFrames(
    wc,
    clickByTextScript(["上传封面", "自定义封面", "本地上传"], true)
  );
  await sleep(500);

  // 3. Inject cover image via CDP
  const res = await manager.injectFilesViaCdp(wc, [coverPath], {
    preferKind: "image",
    waitMs: 5000,
  });
  const coverInjected = (res.injected || 0) > 0;
  const coverReason = res.reason;
  if (!coverInjected) {
    return { coverInjected: false, coverReason };
  }

  await sleep(1200);

  // 4. Confirm / save cover modal
  await manager.runInTargetFrames(
    wc,
    clickByTextScript(["确定", "完成", "保存"], true)
  );
  await sleep(600);

  return { coverInjected, coverReason };
}
