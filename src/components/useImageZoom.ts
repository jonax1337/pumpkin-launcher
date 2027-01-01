import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { actualZoom, FITTED, keepInside, maxZoom, zoomAt, type Frame, type View } from "./imageZoomModel";

/** Vergrößern mit Knöpfen und Tasten; das Mausrad geht in kleineren Schritten. */
const BUTTON_STEP = 1.5;
const WHEEL_STEP = 1.2;
/** Doppelklick auf das eingepasste Bild. */
const DOUBLE_CLICK_ZOOM = 2;

type Point = { x: number; y: number };

/** Maße des eingepassten Bilds und seiner Fläche; null, solange das Bild nicht geladen ist. */
function useFrame(plate: HTMLElement | null, image: HTMLImageElement | null) {
  const [frame, setFrame] = useState<Frame | null>(null);
  useEffect(() => {
    if (!plate || !image) return;
    const measure = () => setFrame(image.naturalWidth && image.offsetWidth
      ? { width: image.offsetWidth, height: image.offsetHeight, roomWidth: plate.clientWidth, roomHeight: plate.clientHeight, pixels: image.naturalWidth }
      : null);
    const observer = new ResizeObserver(measure);
    observer.observe(plate);
    observer.observe(image);
    image.addEventListener("load", measure);
    return () => {
      observer.disconnect();
      image.removeEventListener("load", measure);
      setFrame(null);
    };
  }, [plate, image]);
  return frame;
}

/**
 * Zoom und Verschieben eines eingepassten Bilds: Knöpfe und Tasten, Mausrad auf die Zeigerstelle, Doppelklick, Ziehen.
 * Bei einem anderen Bild (`src`) beginnt es wieder eingepasst. `setPlate` und `setImage` gehören an Fläche und Bild.
 */
export function useImageZoom(src: string) {
  const [plate, setPlate] = useState<HTMLElement | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const frame = useFrame(plate, image);
  const [held, setHeld] = useState({ src, ...FITTED });
  const current: View = held.src === src ? held : FITTED;
  const view = frame ? keepInside(current, frame) : FITTED;
  const drag = useRef<(Point & { view: View }) | null>(null);

  const change = useCallback((next: (from: View, frame: Frame) => View) => {
    if (frame) setHeld((now) => ({ src, ...next(now.src === src ? now : FITTED, frame) }));
  }, [src, frame]);
  const zoomBy = useCallback((factor: number, at?: Point) => change((from, size) => zoomAt(from, from.zoom * factor, size, at)), [change]);

  // Das Mausrad darf nicht zugleich die Seite vergrößern (Strg+Rad), und das geht nur mit einem nicht passiven Zuhörer.
  useEffect(() => {
    if (!plate) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!e.deltaY) return;
      const box = plate.getBoundingClientRect();
      zoomBy(e.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP, { x: e.clientX - box.left - box.width / 2, y: e.clientY - box.top - box.height / 2 });
    };
    plate.addEventListener("wheel", onWheel, { passive: false });
    return () => plate.removeEventListener("wheel", onWheel);
  }, [plate, zoomBy]);

  const actual = frame ? actualZoom(frame) : 1;
  const endDrag = () => void (drag.current = null);

  return {
    setPlate,
    setImage,
    transform: `translate(${view.x}px,${view.y}px) scale(${view.zoom})`,
    zoomed: view.zoom > 1,
    /** Größe in Prozent der Originalgröße; null, bis das Bild geladen ist. */
    percent: frame ? Math.round((view.zoom / actual) * 100) : null,
    isFit: view.zoom === 1,
    isActual: !!frame && view.zoom === actual,
    canZoomIn: !!frame && view.zoom < maxZoom(frame),
    canZoomOut: view.zoom > 1,
    zoomIn: () => zoomBy(BUTTON_STEP),
    zoomOut: () => zoomBy(1 / BUTTON_STEP),
    /** Verschiebt das vergrößerte Bild um so viele Bildpunkte. */
    panBy: (x: number, y: number) => change((from, size) => keepInside({ zoom: from.zoom, x: from.x + x, y: from.y + y }, size)),
    fit: () => change(() => FITTED),
    actualSize: () => change((from, size) => zoomAt(from, actualZoom(size), size)),
    /** Zeiger-Ereignisse der Fläche: Ziehen verschiebt, Doppelklick wechselt zwischen eingepasst und vergrößert. */
    plateProps: {
      onDoubleClick: () => change((from, size) => (from.zoom > 1 ? FITTED : zoomAt(from, DOUBLE_CLICK_ZOOM, size))),
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        if (e.button !== 0) return;
        drag.current = { x: e.clientX, y: e.clientY, view };
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const from = drag.current;
        if (from) change((now, size) => keepInside({ zoom: now.zoom, x: from.view.x + e.clientX - from.x, y: from.view.y + e.clientY - from.y }, size));
      },
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
    },
  };
}
