export const isSmokeTest = process.argv.includes("--smoke-test");

export const runtime = {
  mainWindow: null,
  tray: null,
  runningServer: null,
  embeddedBrowser: null,
  isQuitting: false,
};

export function isSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getAllowedOrigin() {
  if (!runtime.runningServer?.url) return null;
  try {
    return new URL(runtime.runningServer.url).origin;
  } catch {
    return null;
  }
}
