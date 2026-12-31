import { prefetchSkinLibrary } from "@/hooks/useSkins";
import type { TKey } from "@/i18n";
import type { IconName } from "@/ui";
import { withMod } from "./shortcuts";

type MainTab = { to: string; key: TKey; icon: IconName; match: (pathname: string) => boolean; shortcut: string; /** Beim Zeigen: liest vor, was die Seite sonst nachreicht. */ prefetch?: () => void };

// Hauptbereiche; `key` ist der Wörterbuchschlüssel, die Beschriftung entsteht erst beim Rendern.
const AREAS: Omit<MainTab, "shortcut">[] = [
  { to: "/", key: "ui.nav.home", icon: "home", match: (p) => p === "/" },
  { to: "/instances", key: "ui.nav.library", icon: "library", match: (p) => p.startsWith("/instances") },
  { to: "/discover", key: "ui.nav.discover", icon: "discover", match: (p) => p.startsWith("/discover") },
  { to: "/skins", key: "ui.nav.skins", icon: "skins", match: (p) => p.startsWith("/skins"), prefetch: prefetchSkinLibrary },
];

/** Die Reihenfolge ist die der Titelleiste und bestimmt das Kürzel: der n-te Bereich ist Strg+n. */
export const TABS: MainTab[] = AREAS.map((area, index) => ({ ...area, shortcut: withMod(String(index + 1)) }));
