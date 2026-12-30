import { useEffect, useState } from "react";
import { skinPixels } from "@/stage/skinPixels";

/** Die Pixel einer Textur. Beim Wechsel bleibt die alte stehen, bis die neue gelesen ist, damit die Figur nicht verschwindet. */
export function useSkinPixels(src: string | undefined): { src: string; pixels: ImageData } | undefined {
  const [loaded, setLoaded] = useState<{ src: string; pixels: ImageData }>();
  useEffect(() => {
    if (!src) return;
    let wanted = true;
    skinPixels(src).then(
      (pixels) => wanted && setLoaded({ src, pixels }),
      (error: unknown) => console.warn("Skin-Vorschau fehlt", error),
    );
    return () => {
      wanted = false;
    };
  }, [src]);
  return src ? loaded : undefined;
}
