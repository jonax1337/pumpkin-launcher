// Ties the model and the turning figure to the scroll position. CSS turns the values into places and sizes.
const FRAMES = 16;
const SETTLE_MS = 90;
const clamp01 = (value) => Math.max(0, Math.min(1, value));
const ease = (value) => value * value * (3 - 2 * value);
const between = (value, from, to) => ease(clamp01((value - from) / (to - from)));

export function enhanceJourney() {
  const journey = document.querySelector(".journey");
  const layers = document.querySelector(".layers");
  const figure = document.querySelector(".turning");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let now;
  let lastTime = 0;
  let frame = 0;

  /** Where the scroll position wants the model to be, each value from 0 to 1. */
  function target() {
    const height = innerHeight;
    const sheet = layers.getBoundingClientRect();
    const figureBox = figure.getBoundingClientRect();
    const near = between(height - sheet.bottom, 0, height * 0.9);
    return {
      aside: between(height - sheet.top, 0, height * 0.8),
      open: between(height - sheet.top, height * 0.35, height) * (1 - between(height - sheet.bottom, -height * 0.1, height * 0.55)),
      near,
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
    // One and a half turns: the figure shows its cape twice and ends facing the reader.
    figure.style.setProperty("--frame", calm.matches ? 0 : Math.round(now.turn * FRAMES * 1.5 + FRAMES / 2) % FRAMES);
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
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", wake);
  calm.addEventListener("change", wake);
  request();
}
