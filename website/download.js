// Progressive enhancement for the download section. Local only: reads the browser's own OS hints, makes no request.
const MOBILE_PATTERN = /Android|iPhone|iPad|iPod|Mobi|Windows Phone|CrOS/i;

// Returns "windows", "macos" or "linux"; null for phones, tablets, ChromeOS and anything unknown.
export function detectDesktopOs({ platform = "", userAgent = "", mobile = false, maxTouchPoints = 0 }) {
  if (mobile || MOBILE_PATTERN.test(userAgent)) return null;
  const hint = platform || userAgent;
  if (/win/i.test(hint)) return "windows";
  // iPadOS reports itself as a Mac but has a touch screen.
  if (/mac/i.test(hint)) return maxTouchPoints > 1 ? null : "macos";
  if (/linux|x11/i.test(hint)) return "linux";
  return null;
}

function readBrowserHints() {
  return {
    platform: navigator.userAgentData?.platform,
    userAgent: navigator.userAgent,
    mobile: navigator.userAgentData?.mobile,
    maxTouchPoints: navigator.maxTouchPoints,
  };
}

export function enhanceDownloadSection() {
  const list = document.querySelector("[data-platform-list]");
  const os = detectDesktopOs(readBrowserHints());
  const platform = os && list.querySelector(`[data-platform="${os}"]`);
  document.querySelector("[data-desktop-note]").toggleAttribute("data-visible", !platform);
  if (!platform) return;
  // Moving the node keeps the visual order and the keyboard order identical.
  platform.toggleAttribute("data-recommended", true);
  platform.querySelector(".platform-main").classList.add("block");
  list.prepend(platform);
  document.querySelector("[data-download-cta]").textContent = `Download for ${platform.dataset.osName}`;
}
