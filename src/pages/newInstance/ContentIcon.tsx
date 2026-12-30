import { useState } from "react";
import { Icon } from "@/ui";

/** Bild eines Projekts; ohne Bild, oder wenn es sich nicht laden lässt, ein Paket. */
export function ContentIcon({ url }: { url: string | null | undefined }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!url || failed === url) return <i className="ico blank"><Icon name="package" /></i>;
  return <img className="ico" src={url} alt="" loading="lazy" draggable={false} onError={() => setFailed(url)} />;
}
