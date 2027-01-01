/** So viele Texturen bleiben im Speicher (je 16 KB), bevor die am längsten ungenutzte geht. */
const MAX_TEXTURES = 64;
const ATLAS_WIDTH = 64;

const textures = new Map<string, Promise<ImageData>>();

async function readPixels(src: string): Promise<ImageData> {
  const image = new Image();
  // Ohne CORS-Anfrage wären die Pixel nicht lesbar; Mojangs Texturserver erlaubt jeden Ursprung.
  image.crossOrigin = "anonymous";
  image.src = src;
  await image.decode();
  const { naturalWidth: width, naturalHeight: height } = image;
  if (width % ATLAS_WIDTH !== 0 || (height !== width && height * 2 !== width)) throw new Error(`unerwartete Größe ${width}×${height}`);
  const context = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("keine 2D-Zeichenfläche");
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, width, height);
}

/**
 * Die Pixel einer Skin- oder Umhangtextur (data:-URL oder textures.minecraft.net). Dieselbe Adresse liefert dasselbe Objekt.
 * Schlägt das Laden fehl, scheitert das Promise, und der nächste Aufruf versucht es neu.
 */
export function skinPixels(src: string): Promise<ImageData> {
  const known = textures.get(src);
  const pixels = known ?? readPixels(src).catch((cause: unknown) => {
    textures.delete(src);
    // data:-Adressen sind lang; der Anfang genügt zum Wiederfinden.
    throw new Error(`Textur ${src.slice(0, 80)} lässt sich nicht laden`, { cause });
  });
  textures.delete(src);
  textures.set(src, pixels);
  if (textures.size > MAX_TEXTURES) textures.delete(textures.keys().next().value!);
  return pixels;
}
