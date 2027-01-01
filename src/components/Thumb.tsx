import { useNight } from "@/app/theme";
import { cn } from "@/lib/utils";
import type { Landscape } from "@/stage/landscapes";

/** Bild einer Landschaft, passend zu Tag und Nacht. `light` legt die Tageszeit fest (Welten). Maße per `className`. */
export function Thumb({ landscape, light, className }: { landscape: Landscape; light?: "day" | "evening" | "night"; className?: string }) {
  const night = useNight();
  return <img src={`/landscapes/${landscape}-${light ?? (night ? "night" : "day")}.webp`} alt="" draggable={false} className={cn("object-contain", className)} />;
}
