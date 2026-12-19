import { EmbeddedBrowserManager } from "../embedded-browser.mjs";
import { runtime } from "./runtime.mjs";

export function getEmbeddedManager() {
  if (!runtime.embeddedBrowser) {
    runtime.embeddedBrowser = new EmbeddedBrowserManager(() => runtime.mainWindow);
  }
  return runtime.embeddedBrowser;
}

export function createEmbeddedHttpAdapter() {
  return {
    getState: () => getEmbeddedManager().getState(),
    openPlatform: (platform, targetUrl, accountKey) =>
      getEmbeddedManager().openPlatform(platform, targetUrl, accountKey),
    navigate: (platform, targetUrl, accountKey) =>
      getEmbeddedManager().navigate(platform, targetUrl, accountKey),
    reload: (platform, accountKey) =>
      getEmbeddedManager().reload(platform, accountKey),
    goBack: (platform, accountKey) =>
      getEmbeddedManager().goBack(platform, accountKey),
    goForward: (platform, accountKey) =>
      getEmbeddedManager().goForward(platform, accountKey),
    setZoom: (platform, factorOrAuto, accountKey) =>
      getEmbeddedManager().setZoom(platform, factorOrAuto, accountKey),
    hide: () => getEmbeddedManager().hide(),
    hibernate: (platform, accountKey) =>
      getEmbeddedManager().hibernate(platform, accountKey),
    checkAuth: (platform, accountKey) =>
      getEmbeddedManager().checkAuth(platform, accountKey),
    fillDraft: (platform, draft, accountKey) =>
      getEmbeddedManager().fillDraft(platform, draft, accountKey),
    syncComments: (platform, accountKey) =>
      getEmbeddedManager().syncComments(platform, accountKey),
    replyComment: (platform, target, replyText, accountKey) =>
      getEmbeddedManager().replyComment(platform, target, replyText, accountKey),
    readPage: (platform, options, accountKey) =>
      getEmbeddedManager().readPage(platform, options, accountKey),
    captureScreenshot: (platform, options, accountKey) =>
      getEmbeddedManager().captureScreenshot(platform, options, accountKey),
    interact: (platform, action, accountKey) =>
      getEmbeddedManager().interact(platform, action, accountKey),
    evaluate: (platform, script, accountKey) =>
      getEmbeddedManager().evaluate(platform, script, accountKey),
  };
}
