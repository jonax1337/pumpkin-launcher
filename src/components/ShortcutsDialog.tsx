import { create } from "zustand";
import { TABS } from "@/app/mainTabs";
import { HELP_KEY, MOD, SEARCH_KEY, SHORTCUT, shortcutLabel, withMod } from "@/app/shortcuts";
import { useI18n } from "@/i18n";
import { Dialog, DialogClose } from "@/ui";
import "./shortcuts.css";

const useShortcutHelp = create<{ open: boolean }>(() => ({ open: false }));

/** Öffnet die Übersicht der Tastaturkürzel (Taste "?", Suche, Einstellungen › Über). */
export const showShortcuts = () => useShortcutHelp.setState({ open: true });

/** Übersicht aller Kürzel; die Tasten kommen aus derselben Quelle wie Tooltips und `aria-keyshortcuts`. */
export function ShortcutsDialog() {
  const { t } = useI18n();
  const open = useShortcutHelp((s) => s.open);
  const keys = (shortcut: string) => shortcutLabel(shortcut, t).replaceAll("+", " ");
  const mod = shortcutLabel(MOD, t);
  const rows: [label: string, keys: string][] = [
    [t("palette.shortcuts.search"), keys(SHORTCUT.palette)],
    [t("palette.shortcuts.second"), keys(SHORTCUT.play)],
    [t("palette.shortcuts.play"), keys(SHORTCUT.play)],
    [TABS.map((tab) => t(tab.key)).join(", "), t("palette.shortcuts.range", { first: keys(TABS[0].shortcut), last: TABS.length })],
    [t("palette.shortcuts.settings"), keys(SHORTCUT.settings)],
    [t("palette.shortcuts.newInstance"), keys(SHORTCUT.newInstance)],
    [t("palette.shortcuts.pageSearch"), t("palette.shortcuts.either", { first: keys(SHORTCUT.search), second: SEARCH_KEY })],
    [t("palette.shortcuts.undo"), keys(withMod("Z"))],
    [t("palette.shortcuts.textSize"), `${mod} +, ${mod} −, ${mod} 0`],
    [t("palette.shortcuts.selectAll"), keys(withMod("A"))],
    [t("palette.shortcuts.delete"), t("palette.key.delete")],
    [t("palette.shortcuts.homeSwitch"), t("palette.shortcuts.arrows")],
    [t("palette.shortcuts.homeOpen"), t("palette.key.enter")],
    [t("palette.shortcuts.back"), t("palette.shortcuts.escape")],
    [t("palette.shortcuts.help"), HELP_KEY],
  ];
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => useShortcutHelp.setState({ open: next })}
      title={t("ui.shortcut.title")}
      width={880}
      footer={<DialogClose autoFocus>{t("common.close")}</DialogClose>}
    >
      <dl className="shortcuts-list">
        {rows.map(([label, combo]) => (
          <div key={label} className="row shortcuts-row">
            <dt className="main">{label}</dt>
            <dd>{combo}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
