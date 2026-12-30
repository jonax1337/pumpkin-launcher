import { useEffect, useRef } from "react";
import { useSkinProfile } from "@/hooks/useSkins";
import { useSkinPixels } from "@/pages/skins/useSkinPixels";
import { accountName, type ActiveAccount } from "@/store/settings";
import { HEAD_EDGE, headPixels } from "./accountModel";
import "./accounts.css";

/**
 * Gesicht eines Kontos: bei einem Microsoft-Konto der Kopf des Skins, den Minecraft für es meldet. Offline-Namen haben keinen
 * Skin; für sie, und solange er lädt oder sich nicht holen lässt, steht der Anfangsbuchstabe da.
 */
export function AccountAvatar({ account, size = 24 }: { account: ActiveAccount; size?: number }) {
  const src = useSkinProfile(account.kind === "microsoft" ? account.id : null).data?.skin?.url;
  const skin = useSkinPixels(src);
  const style = { width: size, height: size };
  // Nach einem Kontowechsel liegen kurz noch die Pixel des vorigen Skins vor.
  if (skin && skin.src === src) return <Head pixels={skin.pixels} style={style} />;
  return <span className="face accounts-letter" style={style} aria-hidden>{accountName(account).charAt(0).toUpperCase()}</span>;
}

function Head({ pixels, style }: { pixels: ImageData; style: { width: number; height: number } }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    ref.current?.getContext("2d")?.putImageData(new ImageData(headPixels(pixels), HEAD_EDGE, HEAD_EDGE), 0, 0);
  }, [pixels]);
  return <canvas ref={ref} className="face" width={HEAD_EDGE} height={HEAD_EDGE} style={style} aria-hidden />;
}
