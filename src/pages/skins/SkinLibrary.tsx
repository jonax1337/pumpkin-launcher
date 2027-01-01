import { FigureShot } from "./FigureShot";
import { useI18n } from "@/i18n";
import { ChoiceGroup, ContextMenu, IconButton, Menu, Skel, type MenuEntry } from "@/ui";
import type { LibrarySkin } from "@/lib/types";
import { isWorn, type LibraryEntry, type WornSkin } from "./skinLooks";

/** Ab so vielen Skins werden die Bilder kleiner. */
const MANY_SKINS = 10;
const SKELETONS = 4;

/** Die Skins der Bibliothek als Einfachauswahl; wählen probiert nur an. */
export function SkinLibrary({ entries, worn, chosen, menuOf, onPick }: {
  entries: LibraryEntry[];
  worn: WornSkin | undefined;
  /** ID des angezeigten Skins; fehlt, wenn die Figur einen Skin außerhalb der Bibliothek zeigt. */
  chosen: string | undefined;
  menuOf: (skin: LibrarySkin) => MenuEntry[];
  onPick: (id: string) => void;
}) {
  const { t } = useI18n();
  return (
    <ChoiceGroup label={t("skins.skin")} className={entries.length > MANY_SKINS ? "skins-grid skins-many" : "skins-grid"}>
      {entries.map((entry, i) => {
        const { id, name, variant } = entry.skin;
        const checked = id === chosen;
        const menu = menuOf(entry.skin);
        // Kachel und „Mehr“ teilen sich den Tab-Halt: Sonst stünde je Skin ein unsichtbarer Halt zwischen Bibliothek und Modell.
        const tabStop = checked || (!chosen && i === 0) ? 0 : -1;
        return (
          <ContextMenu key={id} items={menu}>
            <div className="skins-cell">
              <button type="button" role="radio" aria-checked={checked} tabIndex={tabStop} title={name} onClick={() => onPick(id)}>
                <FigureShot src={entry.src} variant={variant} />
                <b>{name}</b>
                <small>{!checked && isWorn(entry, worn) ? t("skins.worn") : ""}</small>
              </button>
              <Menu items={menu} trigger={<IconButton icon="more" className="skins-more" tabIndex={tabStop} label={t("skins.moreFor", { name })} />} />
            </div>
          </ContextMenu>
        );
      })}
    </ChoiceGroup>
  );
}

export function SkinLibrarySkeleton() {
  const { t } = useI18n();
  return (
    <div className="skins-grid" role="status" aria-label={t("components.common.loadingAria")}>
      {Array.from({ length: SKELETONS }, (_, i) => <Skel key={i} className="skins-skel" />)}
    </div>
  );
}
