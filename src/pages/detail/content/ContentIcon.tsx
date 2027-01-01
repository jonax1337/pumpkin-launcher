import { useState } from "react";
import { TYPE_ICONS } from "@/components/catalog/labels";
import { Icon } from "@/ui";
import type { Mod } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Bild eines Inhalts; ohne Bild oder wenn es nicht lädt das Zeichen seiner Art. */
export function ContentIcon({ mod, url, className = "ico" }: { mod: Mod; url: string | null | undefined; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (!url || broken === url) return <span className={cn(className, "blank")} aria-hidden="true"><Icon name={TYPE_ICONS[mod.kind]} /></span>;
  return <img className={className} src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(url)} />;
}
