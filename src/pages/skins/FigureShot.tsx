import { useEffect, useRef } from "react";
import { useNight } from "@/app/theme";
import { figureBlocks, plinthBlocks } from "@/stage/figure";
import type { SkinVariant } from "@/lib/types";
import { drawFigure, PICTURE_RATIO } from "./isoFigure";
import { useSkinPixels } from "./useSkinPixels";

/** Bildpunkte in der Höhe: die höchste Kachel (184 px) auf doppelt dichtem Bildschirm. */
const HEIGHT = 368;

/** Standbild einer Figur aus ihrer Skin-Textur; die Größe bestimmt das CSS des Elternteils. */
export function FigureShot({ src, variant, capeSrc, back = false }: { src: string | undefined; variant: SkinVariant; capeSrc?: string; back?: boolean }) {
  const skin = useSkinPixels(src);
  const cape = useSkinPixels(capeSrc);
  const night = useNight();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = ref.current?.getContext("2d");
    if (!context || !skin) return;
    drawFigure(context, [...plinthBlocks(), ...figureBlocks(skin.pixels, variant === "slim", cape?.pixels)], { night, back });
  }, [skin, cape, variant, night, back]);
  return (
    <span className="skins-figure">
      <canvas ref={ref} width={Math.round(HEIGHT * PICTURE_RATIO)} height={HEIGHT} aria-hidden />
    </span>
  );
}
