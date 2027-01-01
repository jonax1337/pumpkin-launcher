import { useState, type ReactNode } from "react";
import { Thumb } from "@/components/Thumb";
import { usePackImage } from "@/hooks/usePackImage";
import type { Instance } from "@/lib/types";
import { cn } from "@/lib/utils";
import { landscapeFor } from "@/store/look";

/** Bild des Modpacks, aus dem die Instanz stammt; hat sie keines oder lädt es nicht, `fallback`. Bis es bekannt ist, hält eine leere Fläche seinen Platz. */
export function PackImage({ instance, fallback = null, className }: { instance: Instance; fallback?: ReactNode; className?: string }) {
  const url = usePackImage(instance);
  const [broken, setBroken] = useState<string | null>(null);
  if (url === undefined) return <i className={cn("ico blank", className)} aria-hidden="true" />;
  if (url === null || url === broken) return fallback;
  return <img className={cn("ico", className)} src={url} alt="" draggable={false} referrerPolicy="no-referrer" onError={() => setBroken(url)} />;
}

/** Kleines Bild einer Instanz in Listen: das ihres Modpacks, sonst ihre Landschaft. Groß steht immer die Landschaft (`Thumb`). */
export const InstanceThumb = ({ instance, className }: { instance: Instance; className?: string }) => (
  <PackImage instance={instance} className={className} fallback={<Thumb landscape={landscapeFor(instance)} className={className} />} />
);
