const NEAR_IN_WINDOWS = 1.5;

export function enhanceNavigation() {
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", navigateToSection);
  });
}

function navigateToSection(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = document.getElementById(event.currentTarget.hash.slice(1));
  if (!target) return;

  event.preventDefault();
  // Preserve the keyboard reading position as native fragment navigation would.
  target.focus({ preventScroll: true });
  // The layer labels live in the stage, ahead of their section in the document: Tab has to start before them.
  // In the calm version the stage is hidden, so this does nothing.
  document.querySelector(`[data-start-of="${target.id}"]`)?.focus({ preventScroll: true });
  const distance = target.id === "top" ? scrollY : Math.abs(target.getBoundingClientRect().top);
  // Gliding past whole scenes would replay them all; only neighbors scroll smoothly.
  const smooth = distance < innerHeight * NEAR_IN_WINDOWS && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const behavior = smooth ? "smooth" : "instant";
  if (target.id === "top") scrollTo({ top: 0, behavior });
  else target.scrollIntoView({ block: "start", behavior });
}
