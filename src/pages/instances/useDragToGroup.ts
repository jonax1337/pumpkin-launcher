import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

/** So weit (px) muss der Zeiger wandern, bevor aus dem Drücken ein Ziehen wird. */
const DRAG_START_PX = 6;
/** Randzone des Regals, in der es beim Ziehen mitscrollt, und der Schritt je Bewegung. */
const SCROLL_ZONE = { top: 40, bottom: 60, step: 12 };

/** Wohin das Gezogene fiele: in eine Gruppe (`null` = ohne) oder in eine neue. */
export type DropTarget = { group: string | null } | "new";
export type Drag = { ids: string[]; x: number; y: number; target?: DropTarget };

function targetAt(x: number, y: number): DropTarget | undefined {
  const hit = document.elementFromPoint(x, y);
  if (hit?.closest("[data-drop-new]")) return "new";
  const group = hit?.closest<HTMLElement>("[data-group]")?.dataset.group;
  return group === undefined ? undefined : { group: group || null };
}

/** Das Loslassen nach dem Ziehen zählte sonst als Klick und öffnete die Instanz. */
function swallowClick() {
  const swallow = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  document.addEventListener("click", swallow, { capture: true, once: true });
  setTimeout(() => document.removeEventListener("click", swallow, { capture: true }));
}

/**
 * Eine Instanz (oder mit ihr die ganze Auswahl, `idsFor`) in eine andere Gruppe ziehen. `onPointerDown` gehört ans Regal,
 * `drag` beschreibt das Gezogene; Escape bricht ab. Mit dem Finger wird gescrollt, nicht gezogen.
 */
export function useDragToGroup(idsFor: (id: string) => string[], onDrop: (ids: string[], target: DropTarget) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);

  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    const pressed = event.target as Element;
    const id = pressed.closest<HTMLElement>("[data-instance]")?.dataset.instance;
    if (!id || event.button || event.pointerType === "touch" || pressed.closest(".lib-quick, .lib-mark")) return;
    const shelf = event.currentTarget;
    const start = { x: event.clientX, y: event.clientY };
    let current: Drag | null = null;
    let cancelled = false;

    const move = ({ clientX: x, clientY: y }: PointerEvent) => {
      if (cancelled || (!current && Math.hypot(x - start.x, y - start.y) < DRAG_START_PX)) return;
      const box = shelf.getBoundingClientRect();
      if (y > box.bottom - SCROLL_ZONE.bottom) shelf.scrollTop += SCROLL_ZONE.step;
      else if (y < box.top + SCROLL_ZONE.top) shelf.scrollTop -= SCROLL_ZONE.step;
      current = { ids: current?.ids ?? idsFor(id), x, y, target: targetAt(x, y) };
      setDrag(current);
    };
    const end = (dropped: boolean) => {
      stop.current?.();
      if (!current) return;
      swallowClick();
      setDrag(null);
      if (dropped && !cancelled && current.target !== undefined) onDrop(current.ids, current.target);
    };
    const up = () => end(true);
    const lost = () => end(false);
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !current) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      cancelled = true;
      setDrag(null);
    };

    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", lost);
    addEventListener("keydown", key, true);
    stop.current = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", lost);
      removeEventListener("keydown", key, true);
    };
  }

  return { drag, onPointerDown };
}
