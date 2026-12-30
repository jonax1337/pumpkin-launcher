import { roomColors } from "@/stage/rooms";
import { landscapeFor } from "@/store/look";
import type { Instance } from "./types";

/** Kantenlänge des PNG: das größte Bild, das eine Windows-Icon-Datei als Eintrag nennen kann. */
const ICON_SIDE = 256;
/** Rand zwischen Kachel und Landschaft. */
const PADDING = 12;

/** Icon der Desktop-Verknüpfung als PNG (`data:`-URL): die Landschaft der Instanz auf der Farbe ihres Raums. */
export async function renderShortcutIcon(instance: Instance): Promise<string> {
  const landscape = landscapeFor(instance);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = ICON_SIDE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas unavailable");
  context.fillStyle = roomColors(landscape, false).room;
  context.fillRect(0, 0, ICON_SIDE, ICON_SIDE);
  const image = new Image();
  image.src = `/landscapes/${landscape}-day.webp`;
  await image.decode();
  const width = ICON_SIDE - 2 * PADDING;
  const height = (width * image.naturalHeight) / image.naturalWidth;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, PADDING, (ICON_SIDE - height) / 2, width, height);
  return canvas.toDataURL("image/png");
}
