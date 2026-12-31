// Ties the model and the turning figure to the scroll position. CSS turns the values into places and sizes.
const FRAMES = 16;
// Seen edge on, the cape of these views comes loose from the back: the next one takes their place.
const SKIPPED_FRAMES = [6, 14];
const SETTLE_MS = 90;
// The hero's text fades over this part of the way: late enough to hand over to the sheet, before the model reaches it.
const HERO_FADE = [0.1, 0.3];
const clamp01 = (value) => Math.max(0, Math.min(1, value));
const ease = (value) => value * value * (3 - 2 * value);
const between = (value, from, to) => ease(clamp01((value - from) / (to - from)));

export function enhanceJourney() {
  const journey = document.querySelector(".journey");
  const layers = document.querySelector(".layers");
  const figure = document.querySelector(".turning");
  const stage = document.querySelector(".stage");
  const heroText = document.querySelector(".hero-text");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let now;
  let lastScroll = scrollY;
  let lastTime = 0;
  let frame = 0;

  /** Where the scroll position wants the model to be, each value from 0 to 1. */
  function target() {
    const height = innerHeight;
    const sheet = layers.getBoundingClientRect();
    const figureBox = figure.getBoundingClientRect();
    // How far the end of the layer texts has risen above the window's lower edge: the model closes, then the sheet leaves.
    const past = height - sheet.bottom;
    return {
      aside: between(height - sheet.top, 0, height * 0.45),
      open: between(height - sheet.top, height * 0.35, height) * (1 - between(past, height * 0.2, height * 0.65)),
      near: between(past, height * 0.35, height * 0.85),
      turn: clamp01((height - figureBox.top) / (height + figureBox.height)),
    };
  }

  function step(time) {
    frame = 0;
    const goal = target();
    const share = now ? 1 - Math.exp(-Math.min(time - lastTime, 100) / SETTLE_MS) : 1;
    now ??= goal;
    lastTime = time;
    let moving = false;
    for (const key of Object.keys(goal)) {
      const rest = goal[key] - now[key];
      if (Math.abs(rest) < 0.0005) now[key] = goal[key];
      else {
        now[key] += rest * share;
        moving = true;
      }
    }
    journey.style.setProperty("--aside", now.aside);
    journey.style.setProperty("--open", now.open);
    journey.style.setProperty("--near", now.near);
    journey.toggleAttribute("data-labels", now.open > 0.75);
    const heroFade = clamp01((HERO_FADE[1] - now.aside) / (HERO_FADE[1] - HERO_FADE[0]));
    journey.style.setProperty("--hero-fade", heroFade);
    // Faded out it must not take clicks or focus; the calm version has no stage and never fades.
    heroText.inert = heroFade === 0 && stage.getClientRects().length > 0;
    // One and a half turns: the figure shows its cape twice and ends facing the reader.
    const view = Math.round(now.turn * FRAMES * 1.5 + FRAMES / 2) % FRAMES;
    figure.style.setProperty("--frame", calm.matches ? 0 : SKIPPED_FRAMES.includes(view) ? view + 1 : view);
    if (moving) request();
  }

  function request() {
    if (frame) return;
    frame = requestAnimationFrame(step);
  }

  function wake() {
    if (!frame) lastTime = performance.now() - 16;
    request();
  }
  function follow() {
    // A link jumps to its section at once: the model must not still be on its way across the text there.
    if (Math.abs(scrollY - lastScroll) > innerHeight) now = undefined;
    lastScroll = scrollY;
    wake();
  }
  addEventListener("scroll", follow, { passive: true });
  addEventListener("resize", wake);
  calm.addEventListener("change", wake);
  request();
}
