import { useEffect, useRef, type MouseEvent } from "react";
import { InstanceThumb } from "@/components/InstanceThumb";
import { useServerStatus } from "@/hooks/useWorlds";
import { useI18n } from "@/i18n";
import { Icon } from "@/ui";
import { SHORTCUT, shortcutLabel } from "../shortcuts";
import type { PaletteAction, PaletteItem, PaletteSection } from "./paletteModel";
import { serverLine } from "./paletteProviders";

/** DOM-Kennung eines Eintrags; `aria-activedescendant` des Eingabefelds zeigt darauf. */
export const optionId = (listId: string, item: PaletteItem) => `${listId}-${item.id}`;

/** Abgefragter Stand eines Servers, bis zur ersten Antwort seine Adresse. Nur gezeigte Zeilen fragen an. */
function ServerDetail({ instanceId, address, place }: NonNullable<PaletteItem["server"]>) {
  const { t } = useI18n();
  const { data, isError } = useServerStatus(instanceId, address);
  if (isError) return serverLine(t("detail.servers.unreachable"), place);
  return serverLine(data ? t("palette.serverOnline", { online: data.playersOnline, max: data.playersMax }) : address, place);
}

/** Die Aktionen der markierten Zeile; die Tasten dazu gehören dem Eingabefeld, deshalb nicht in der Tab-Reihenfolge. */
function RowActions({ item, onRun }: { item: PaletteItem; onRun: (action: PaletteAction) => void }) {
  const { t } = useI18n();
  const keys = (shortcut: string) => shortcutLabel(shortcut, t).replaceAll("+", " ");
  const button = (action: PaletteAction, key: string) => (
    <button
      type="button"
      tabIndex={-1}
      onClick={(e: MouseEvent) => {
        // Sonst führte der Klick auf die Zeile darunter auch noch die erste Aktion aus.
        e.stopPropagation();
        onRun(action);
      }}
    >
      {action.verb}
      <kbd>{key}</kbd>
    </button>
  );
  return (
    <span className="finder-does">
      {item.second && button(item.second, keys(SHORTCUT.play))}
      {item.first && button(item.first, t("palette.key.enter"))}
    </span>
  );
}

function PaletteOption({ id, item, active, onActivate, onRun }: {
  id: string;
  item: PaletteItem;
  active: boolean;
  onActivate: (item: PaletteItem) => void;
  onRun: (item: PaletteItem, action: PaletteAction | undefined) => void;
}) {
  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      aria-disabled={!item.first || undefined}
      className="finder-row"
      onPointerMove={() => !active && onActivate(item)}
      onClick={() => onRun(item, item.first)}
    >
      {"instance" in item.art ? <InstanceThumb instance={item.art.instance} /> : <i><Icon name={item.art.icon} size={22} /></i>}
      <div className="finder-name">
        <b>{item.name}</b>
        {(item.server || item.detail) && <small>{item.server ? <ServerDetail {...item.server} /> : item.detail}</small>}
      </div>
      {active && <RowActions item={item} onRun={(action) => onRun(item, action)} />}
    </div>
  );
}

/** Die Treffer als Listbox in Gruppen; gewählt wird per `aria-activedescendant` des Eingabefelds, nicht per Fokus. */
export function PaletteList({ id, sections, active, onActivate, onRun }: {
  id: string;
  sections: PaletteSection[];
  active: PaletteItem | undefined;
  onActivate: (item: PaletteItem) => void;
  onRun: (item: PaletteItem, action: PaletteAction | undefined) => void;
}) {
  const { t } = useI18n();
  const list = useRef<HTMLDivElement>(null);
  const activeId = active && optionId(id, active);
  const atTop = active !== undefined && active === sections[0]?.items[0];

  // Die Auswahl bleibt sichtbar; ganz oben steht auch die Überschrift wieder da.
  useEffect(() => {
    if (atTop) list.current?.scrollTo({ top: 0 });
    else if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId, atTop]);

  return (
    <div ref={list} id={id} role="listbox" aria-label={t("palette.listLabel")} className="finder-list">
      {sections.map((section) => (
        <div key={section.id} role="group" aria-labelledby={`${id}-group-${section.id}`}>
          <div role="presentation" id={`${id}-group-${section.id}`} className="finder-group">{t(`palette.group.${section.id}`)}</div>
          {section.items.map((item) => (
            <PaletteOption
              key={item.id}
              id={optionId(id, item)}
              item={item}
              active={item.id === active?.id}
              onActivate={onActivate}
              onRun={onRun}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
