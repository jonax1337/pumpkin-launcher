import { useIsFetching } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { Screen } from "@/app/Screen";
import { showShortcuts } from "@/components/ShortcutsDialog";
import { appKeys } from "@/hooks/queryKeys";
import { useI18n } from "@/i18n";
import { Column, ContextMenu, Icon, SearchField, Sheet, SheetScroll, type MenuEntry } from "@/ui";
import { readSettingsOption, readSettingsSection, settingsUrl } from "@/lib/routes";
import { useSettings } from "@/store/settings";
import { SECTIONS } from "./settings/areas";
import { useRoomStage } from "./settings/roomStage";
import { SearchResults, SectionContent } from "./settings/SettingsContent";
import { StorageStage } from "./settings/StorageArea";
import "./settings/settings.css";

/**
 * Die Konten stehen als Liste ohne Zeile je Einstellung. Der Fokus geht auf den Bereich selbst: Der erste Knopf darin wäre
 * „Abmelden“ oder „Entfernen“.
 */
function focusList() {
  const list = document.querySelector<HTMLElement>(".settings-list");
  if (!list) return;
  list.tabIndex = -1;
  list.focus({ preventScroll: true, focusVisible: false });
}

/** „Zeigen“ aus der Suche: rollt zur Zeile und setzt den Fokus auf ihr Bedienelement; der Fokusring hebt sie hervor. */
function showSetting(option: string) {
  const row = document.querySelector<HTMLElement>(`[data-setting="${CSS.escape(option)}"]`);
  if (!row) return focusList();
  row.scrollIntoView({ block: "center" });
  let target = row.querySelector<HTMLElement>("[aria-checked=true]:enabled") ?? row.querySelector<HTMLElement>("button:enabled, input:enabled");
  // Ist noch alles gesperrt (lädt, offline), bekommt die Zeile selbst den Fokus.
  if (!target) {
    row.tabIndex = -1;
    target = row;
  }
  target.focus({ focusVisible: true });
}

/** Einstellungen: links die Suche und die Bereiche, darunter das Modell zum Thema, rechts der gewählte Bereich. */
export function SettingsPage() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const section = readSettingsSection(params);
  const option = readSettingsOption(params);
  const { key } = useLocation();
  // Die erste Belegung schiebt die Ordner-Zeilen nach unten und gibt ihre Knöpfe frei: danach noch einmal zeigen.
  const measuring = useIsFetching({ queryKey: appKeys.storage, predicate: (storage) => storage.state.data === undefined }) > 0;
  const [query, setQuery] = useState("");
  const [shownInstance, setShownInstance] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const nav = useRef<HTMLElement>(null);
  const navElement = () => nav.current;
  // Die Textgröße verschiebt die Liste, unter der das Modell steht: neu zeichnen, damit es folgt.
  useSettings((s) => s.textSize);
  const stage = useRoomStage(section, navElement);
  // Auch dieselbe Einstellung ein zweites Mal zu zeigen, ist eine neue Adresse (`key`).
  useEffect(() => {
    if (!option) return;
    setQuery("");
    // Erst nach dem Schließen der Befehlspalette, die den Fokus sonst zurückholt.
    const timer = setTimeout(() => showSetting(option));
    return () => clearTimeout(timer);
  }, [option, key, measuring]);
  const searching = query.trim() !== "";
  const current = SECTIONS.find(({ id }) => id === section)!;

  const menu: MenuEntry[] = [
    ...SECTIONS.map(({ id, label, icon }) => ({
      id,
      text: t(label),
      icon,
      checked: !searching && id === section,
      onSelect: () => {
        setQuery("");
        setParams({ section: id }, { replace: true });
      },
    })),
    "-",
    { id: "shortcuts", text: t("pages.settings.shortcutsButton"), onSelect: showShortcuts },
  ];
  const clearSearch = () => {
    setQuery("");
    search.current?.focus();
  };

  return (
    <Screen layout="sheet" stage={stage}>
      <h1 className="sr">{t("common.settings")}</h1>
      <Column className="settings-column">
        <SearchField ref={search} value={query} onChange={setQuery} label={t("settings.search")} />
        <nav ref={nav} aria-label={t("settings.areasLabel")}>
          {SECTIONS.map(({ id, label, icon }) => (
            <Link key={id} to={settingsUrl(id)} replace aria-current={!searching && id === section ? "page" : undefined} onClick={() => setQuery("")}>
              <Icon name={icon} />
              {t(label)}
            </Link>
          ))}
        </nav>
      </Column>
      <ContextMenu items={menu}>
        <Sheet aria-label={t(current.label)}>
          {/* Eigener Schlüssel je Bereich: Jeder beginnt oben. */}
          <SheetScroll key={searching ? "search" : section} className="settings-list">
            {searching ? <SearchResults query={query.trim()} onClear={clearSearch} /> : <SectionContent section={section} onShow={setShownInstance} />}
          </SheetScroll>
        </Sheet>
      </ContextMenu>
      {section === "storage" && <StorageStage shownId={shownInstance} nav={navElement} />}
    </Screen>
  );
}
