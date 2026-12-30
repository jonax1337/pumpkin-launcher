// The page is one room. Whatever crosses the middle of the window decides its color and, on the journey, the layer in focus.
const root = document.documentElement;

export function enhanceRoom() {
  const inFocus = new Map();
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => inFocus.set(target, isIntersecting));
    paint();
  }, { rootMargin: "-50% 0px" });
  document.querySelectorAll("main [data-room], main [data-layer]").forEach((element) => observer.observe(element));

  const library = document.getElementById("library");
  library.addEventListener("change", (event) => {
    library.dataset.room = event.target.value;
    paint();
  });

  function paint() {
    const current = [...inFocus].filter(([, visible]) => visible).map(([element]) => element);
    const room = current.find((element) => element.dataset.room)?.dataset.room;
    // Between two sections nothing is in focus; the last color stays.
    if (room) root.dataset.room = room;
    const layer = current.find((element) => element.dataset.layer)?.dataset.layer;
    if (layer) root.dataset.layer = layer;
    else delete root.dataset.layer;
  }
}
