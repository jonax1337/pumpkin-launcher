import { useState } from "react";
import { Icon } from "@/ui";
import type { CatalogType } from "@/lib/content-types";
import { TYPE_ICONS } from "./labels";

/** Bild eines Projekts; ohne eines, oder wenn es nicht lädt, das Zeichen seiner Art. */
export function ProjectImage({ url, type, size }: { url?: string | null; type: CatalogType; size: number }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (!url || url === broken) return <span className="ico blank" aria-hidden="true"><Icon name={TYPE_ICONS[type]} size={size} /></span>;
  return <img className="ico" src={url} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={() => setBroken(url)} />;
}
