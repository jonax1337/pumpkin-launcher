import { useId, useState, type KeyboardEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { create } from "zustand";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import { usePlay } from "@/hooks/usePlay";
import { useI18n } from "@/i18n";
import { Dialog, Icon } from "@/ui";
import { discoverUrl, instanceUrl } from "@/lib/routes";
import { rememberTarget } from "@/pages/detail/worlds/worldState";
import { SkinDialogs } from "@/pages/skins/SkinDialogs";
import { chooseInstance } from "@/store/current";
import { usePaletteRecent } from "@/store/paletteRecent";
import {
  arrangeItems, firstRunnableIndex, flattenSections, moveActive,
  type ActiveMove, type PaletteAction, type PaletteItem, type PaletteSection,
} from "./paletteModel";
import { optionId, PaletteList } from "./PaletteList";
import type { InstanceActions } from "./paletteProviders";
import { usePaletteCommands } from "./usePaletteCommands";
import "./palette.css";

const usePaletteOpen = create<{ open: boolean }>(() => ({ open: false }));

/** Öffnet die Suche (Strg+K, unter macOS Cmd+K). */
export const openPalette = () => usePaletteOpen.setState({ open: true });
const closePalette = () => usePaletteOpen.setState({ open: false });

const MOVES: Partial<Record<string, ActiveMove>> = { ArrowDown: "down", ArrowUp: "up", Home: "home", End: "end" };

/** Welten und Server kommen erst, wenn man tippt oder eines davon zuletzt benutzt hat. */
const needsTargets = (query: string, recentIds: readonly string[]) => query !== "" || recentIds.some((id) => /^(world|server):/.test(id));

/** Der letzte Eintrag jeder Suche: mit dem getippten Text nach Entdecken. */
function discoverItem(query: string, verb: string, name: string, detail: string, go: (to: string) => void): PaletteItem {
  return { id: "search:discover", group: "search", name, detail, art: { icon: "discover" }, first: { verb, run: () => go(discoverUrl({ query })) } };
}

/** Der Inhalt der offenen Suche; er entsteht bei jedem Öffnen neu, damit Suchtext und Auswahl leer beginnen. */
function PaletteBody({ play, addSkin }: { play: InstanceActions["play"]; addSkin: () => void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const recentIds = usePaletteRecent((s) => s.recentIds);
  const remember = usePaletteRecent((s) => s.remember);
  const text = query.trim();
  const commands = usePaletteCommands({ play, addSkin, withTargets: needsTargets(text, recentIds) });

  const matches = arrangeItems(commands, query, recentIds);
  const sections: PaletteSection[] = text
    ? [...matches, {
        id: "search",
        items: [discoverItem(text, t("palette.verb.search"), t("palette.searchDiscover", { query: text }), t("palette.discoverDetail"), navigate)],
      }]
    : matches;
  const items = flattenSections(sections);
  // Die Auswahl hängt an der Kennung des Eintrags und nicht an der Stelle: ändert sich die Liste, bleibt sie dort, wo sie war.
  const found = items.findIndex((item) => item.id === activeId);
  const activeIndex = found >= 0 ? found : firstRunnableIndex(items);
  const active: PaletteItem | undefined = items[activeIndex];

  const matchCount = flattenSections(matches).length;
  const summary = matchCount === 0
    ? t("palette.noResults", { query: text })
    : t(matchCount === 1 ? "palette.results.one" : "palette.results.other", { count: matchCount });
  const [said] = useAnnouncement(text, summary);

  function runAction(item: PaletteItem, action: PaletteAction | undefined) {
    if (!action) return;
    // Die Weiterleitung steckt den getippten Text im Namen und ist nichts, was man später wieder sucht.
    if (item.group !== "search") remember(item.id);
    closePalette();
    action.run();
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || e.altKey || e.shiftKey) return;
    const withCommand = e.ctrlKey || e.metaKey;
    const move = withCommand ? undefined : MOVES[e.key];
    if (move) {
      e.preventDefault();
      setActiveId(items[moveActive(activeIndex, items.length, move)]?.id ?? null);
    } else if (e.key === "Enter" && active) {
      e.preventDefault();
      runAction(active, withCommand ? active.second : active.first);
    }
  }

  return (
    <>
      <label className="finder-ask">
        <Icon name="search" size={24} />
        <input
          data-autofocus=""
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active && optionId(listId, active)}
          aria-label={t("palette.inputLabel")}
          placeholder={t("palette.placeholder")}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveId(null);
          }}
          onKeyDown={onKeyDown}
        />
      </label>
      {/* Ein Klick in die Liste nimmt dem Feld nicht den Fokus. */}
      <div className="contents" onMouseDown={(e) => e.preventDefault()}>
        <PaletteList id={listId} sections={sections} active={active} onActivate={(item) => setActiveId(item.id)} onRun={runAction} />
      </div>
      <div className="sr" role="status" aria-live="polite" aria-atomic="true">{said}</div>
    </>
  );
}

/**
 * Die Suche: ein Feld für alles, darunter Instanzen, Welten, Befehle, Bereiche und Einstellungen.
 * Dialog des Kits (Fokusfalle, Fokus zurück an den Auslöser, `dialogOpen`); einmal im Layout eingehängt, geöffnet mit `openPalette`.
 */
export function CommandPalette() {
  const { t } = useI18n();
  const open = usePaletteOpen((s) => s.open);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [addingSkin, setAddingSkin] = useState(false);
  // Hier und nicht im Inhalt: der Start läuft weiter, wenn sich die Suche schon geschlossen hat.
  const playGame = usePlay();
  const startGame: InstanceActions["play"] = (instance, quickPlay) => {
    chooseInstance(instance.id);
    // Der Start zeigt die gewählte Instanz beim Aufbauen; ihre eigene Seite tut das auch.
    if (pathname !== instanceUrl(instance.id)) navigate("/");
    // Der Welten-Reiter zeigt daran, wohin der Start führt.
    if (quickPlay) rememberTarget(instance.id, quickPlay);
    void playGame(instance, undefined, quickPlay);
  };
  return (
    <>
      <Dialog open={open} onOpenChange={(next) => usePaletteOpen.setState({ open: next })} title={t("palette.title")} width={720} className="finder">
        <PaletteBody play={startGame} addSkin={() => setAddingSkin(true)} />
      </Dialog>
      {addingSkin && <SkinDialogs dialog={{ kind: "player" }} onAdded={() => navigate("/skins")} onClose={() => setAddingSkin(false)} />}
    </>
  );
}
