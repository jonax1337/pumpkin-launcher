// Prüft das Rechnen der großen Bildansicht: node src/components/imageZoomModel.check.mjs
import assert from "node:assert/strict";
import { actualZoom, FITTED, keepInside, maxZoom, zoomAt } from "./imageZoomModel.ts";

// Ein 1920er Bild, eingepasst auf 960 × 540, in einer Fläche von 1000 × 540.
const frame = { width: 960, height: 540, roomWidth: 1000, roomHeight: 540, pixels: 1920 };

assert.equal(actualZoom(frame), 2);
// Ein kleines Bild steht schon in Originalgröße da.
assert.equal(actualZoom({ ...frame, pixels: 640, width: 640 }), 1);
assert.equal(maxZoom(frame), 6);
// Ein riesiges Bild muss bis zur Originalgröße kommen.
assert.equal(maxZoom({ ...frame, pixels: 9600 }), 10);

// Unter „eingepasst“ und über dem Höchstwert ist Schluss.
assert.deepEqual(zoomAt(FITTED, 0.5, frame), { zoom: 1, x: 0, y: 0 });
assert.equal(zoomAt(FITTED, 99, frame).zoom, 6);

// Die Stelle unter dem Zeiger bleibt: rechts von der Mitte vergrößern schiebt das Bild nach links.
assert.deepEqual(zoomAt(FITTED, 2, frame, { x: 100, y: -50 }), { zoom: 2, x: -100, y: 50 });

// Verschieben nur so weit, wie das Bild übersteht: (960·2 − 1000) / 2 und (540·2 − 540) / 2.
assert.deepEqual(keepInside({ zoom: 2, x: 9999, y: -9999 }, frame), { zoom: 2, x: 460, y: -270 });
// Eingepasst lässt sich nichts verschieben.
assert.deepEqual(keepInside({ zoom: 1, x: 40, y: 40 }, frame), { zoom: 1, x: 0, y: 0 });

console.log("imageZoomModel: ok");
