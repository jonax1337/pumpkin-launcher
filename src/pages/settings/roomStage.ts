import { sheetWidth, TOP } from "@/app/Screen";
import { useSkinProfile } from "@/hooks/useSkins";
import type { SettingsSection } from "@/lib/routes";
import { useSkinPixels } from "@/pages/skins/useSkinPixels";
import { FIGURE_SIZE } from "@/stage/figure";
import type { StageSpec } from "@/stage/StageProvider";
import { useCurrentInstance } from "@/store/current";
import { landscapeFor } from "@/store/look";
import { useUsableAccount } from "@/store/offline";

/** Abstand des Modells zur Liste der Bereiche und zum Rand. */
const GAP = 28;
/** Darunter steht lieber kein Modell als eine Briefmarke. */
const LEAST_HEIGHT = 150;
/** Ausmaße einer Landschaft als Anteile der Kantenlänge; aufgeklappt ist sie höher. */
const LANDSCAPE = { width: 0.78, height: 0.84, openHeight: 1.12 };

type RoomModel = Pick<StageSpec, "model" | "open" | "active" | "build">;

/** Stellt das Modell unter die Liste der Bereiche (`nav`), nie dahinter. */
export function placed(what: RoomModel, nav: () => HTMLElement | null): StageSpec {
  const figure = typeof what.model !== "string";
  const space = (width: number, height: number) => {
    const top = (nav()?.getBoundingClientRect().bottom ?? TOP) + GAP;
    return { top, wide: width - sheetWidth(width) - 2 * GAP, high: height - GAP - top };
  };
  const size = (width: number, height: number) => {
    const { wide, high } = space(width, height);
    if (high < LEAST_HEIGHT) return 0;
    if (figure) return Math.min(high / FIGURE_SIZE.height, wide);
    return Math.min(wide / LANDSCAPE.width, high / (what.open ? LANDSCAPE.openHeight : LANDSCAPE.height));
  };
  return {
    ...what,
    size,
    x: (width) => (width - sheetWidth(width)) / 2,
    y: (width, height) => {
      const { top, high } = space(width, height);
      // Die Figur steht unten auf, die Landschaft schwebt mittig.
      return figure ? top + high - size(width, height) * FIGURE_SIZE.down : top + high / 2;
    },
  };
}

/** Skin und Umhang des aktiven Microsoft-Kontos als Figur; ohne Konto `undefined`. */
function useAccountFigure(): StageSpec["model"] | undefined {
  const active = useUsableAccount();
  const profile = useSkinProfile(active?.kind === "microsoft" ? active.id : null).data;
  const skin = useSkinPixels(profile?.skin?.url);
  const cape = useSkinPixels(profile?.capes.find((c) => c.active)?.url);
  if (!profile?.skin || !skin) return undefined;
  return { skin: skin.pixels, slim: profile.skin.variant === "slim", cape: cape?.pixels, id: `${skin.src}|${cape?.src ?? ""}` };
}

/**
 * Was beim gewählten Bereich im Raum steht: das, worum es geht. „Speicher“ stellt sein Modell selbst hin
 * (`StorageStage`), „Über“ handelt von nichts im Spiel.
 */
export function useRoomStage(section: SettingsSection, nav: () => HTMLElement | null): StageSpec | null {
  const current = useCurrentInstance();
  const figure = useAccountFigure();
  const landscape = current && landscapeFor(current);

  function model(): RoomModel | undefined {
    switch (section) {
      case "accounts":
        // Ohne Konto steht nur der Sockel da, wie beim ersten Start.
        return figure ? { model: figure } : landscape && { model: landscape, build: 1 };
      case "game":
        return landscape && { model: landscape, open: 1, active: "low" };
      case "backups":
      case "look":
        return landscape && { model: landscape };
      case "storage":
      case "about":
        return undefined;
    }
  }
  const what = model();
  return what ? placed(what, nav) : null;
}
