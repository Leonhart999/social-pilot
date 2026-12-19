(() => {
  const url = new URL(location.href);
  if (url.protocol !== "https:" || url.port || url.username || url.password) return;
  const config = Object.values(globalThis.SocialPilotCN).find((cfg) => cfg.matchHosts.includes(url.hostname));
  if (config) installPlatform(config);
})();
