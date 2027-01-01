// The page is one room. Whatever crosses the middle of the window decides its color, the section marked in the
// navigation and, on the journey, the model's light and the layer in focus.
const root = document.documentElement;
const STORAGE_KEY = "pumpkin-landscape";

export function enhanceRoom() {
  const inFocus = new Map();
  const navLinks = [...document.querySelectorAll('.site-header nav a[href^="#"]')];
  // A pointer or the keyboard on a layer's label shows that layer, wherever the page is scrolled to.
  let pointedLayer;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => inFocus.set(target, isIntersecting));
    paint();
  }, { rootMargin: "-50% 0px" });
  document.querySelectorAll("main [data-room], main [data-layer], main section[id]").forEach((element) => observer.observe(element));

  document.querySelectorAll(".layer-tabs a").forEach((tab) => {
    const { layer } = document.querySelector(tab.hash).dataset;
    const point = (pointed) => () => {
      pointedLayer = pointed;
      paint();
    };
    ["pointerenter", "focus"].forEach((type) => tab.addEventListener(type, point(layer)));
    ["pointerleave", "blur"].forEach((type) => tab.addEventListener(type, point(undefined)));
  });

  const library = document.getElementById("library");
  // The chosen landscape also colors what follows the library.
  const chosenRooms = [library, document.getElementById("faq"), document.getElementById("download")];
  const choose = (landscape) => chosenRooms.forEach((section) => { section.dataset.room = landscape; });
  library.addEventListener("change", (event) => {
    choose(event.target.value);
    remember(event.target.value);
    paint();
  });
  const remembered = recall();
  const saved = [...library.querySelectorAll('input[name="landscape"]')].find((input) => input.value === remembered);
  if (saved) {
    saved.checked = true;
    choose(saved.value);
  }

  function paint() {
    const current = [...inFocus].filter(([, visible]) => visible).map(([element]) => element);
    const room = current.find((element) => element.dataset.room)?.dataset.room;
    // Between two sections nothing is in focus; the last color stays.
    if (room && room !== root.dataset.room) {
      // Into and out of the night the colors must not blend (see style.css).
      root.toggleAttribute("data-cut", room === "night" || root.dataset.room === "night");
      root.dataset.room = room;
    }
    const light = current.find((element) => element.dataset.room && element.closest(".journey"))?.dataset.room;
    if (light) root.dataset.light = light;
    navLinks.forEach((link) => {
      if (current.some((element) => link.hash === `#${element.id}`)) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    const layer = pointedLayer ?? current.find((element) => element.dataset.layer)?.dataset.layer;
    if (layer) root.dataset.layer = layer;
    else delete root.dataset.layer;
  }
}

// Storage can be switched off or full; the choice then lasts for this visit only.
function remember(landscape) {
  try {
    localStorage.setItem(STORAGE_KEY, landscape);
  } catch {}
}

function recall() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
