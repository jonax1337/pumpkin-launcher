// Rechnen zur großen Bildansicht: Vergrößerung 1 = eingepasst, Verschiebung in Bildschirmpixeln ab der Mitte.

export type View = { zoom: number; x: number; y: number };
/** Maße auf dem Schirm: das eingepasste Bild, die Fläche darum und die Breite der Datei in Bildpunkten. */
export type Frame = { width: number; height: number; roomWidth: number; roomHeight: number; pixels: number };

export const FITTED: View = { zoom: 1, x: 0, y: 0 };
/** So weit lässt sich vergrößern; sehr große Bilder dürfen darüber, damit die Originalgröße erreichbar bleibt. */
const MAX_ZOOM = 6;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Vergrößerung, bei der das Bild in Originalgröße steht. Ein Bild, das schon hineinpasst, wird nie hochgezogen. */
export const actualZoom = (frame: Frame) => Math.max(1, frame.pixels / frame.width);

export const maxZoom = (frame: Frame) => Math.max(MAX_ZOOM, actualZoom(frame));

/** Verschieben geht nur so weit, wie das Bild über die Fläche übersteht. */
export function keepInside(view: View, frame: Frame): View {
  const limit = (value: number, size: number, room: number) => {
    const most = Math.max(0, (size * view.zoom - room) / 2);
    return clamp(value, -most, most);
  };
  return { zoom: view.zoom, x: limit(view.x, frame.width, frame.roomWidth), y: limit(view.y, frame.height, frame.roomHeight) };
}

/** Neue Vergrößerung; die Stelle unter `at` (von der Mitte der Fläche aus) bleibt dort. */
export function zoomAt(view: View, zoom: number, frame: Frame, at = { x: 0, y: 0 }): View {
  const next = clamp(zoom, 1, maxZoom(frame));
  const ratio = next / view.zoom;
  return keepInside({ zoom: next, x: at.x - (at.x - view.x) * ratio, y: at.y - (at.y - view.y) * ratio }, frame);
}
