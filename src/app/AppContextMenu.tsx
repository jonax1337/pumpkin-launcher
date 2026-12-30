import { cloneElement, useEffect, useState, type HTMLAttributes, type ReactElement } from "react";
import { useLocation, useNavigate } from "react-router";
import { showShortcuts } from "@/components/ShortcutsDialog";
import { useInstanceMenu } from "@/components/instance";
import { useAppUpdate } from "@/hooks/useAppUpdate";
import { useI18n } from "@/i18n";
import { ContextMenu, type MenuEntry } from "@/ui";
import { newInstanceUrl, settingsUrl } from "@/lib/routes";
import { useCurrentInstance } from "@/store/current";
import { dialogOpen } from "./dialogOpen";
import { TABS } from "./mainTabs";

type AppSurface = ReactElement<Pick<HTMLAttributes<HTMLElement>, "onContextMenuCapture" | "onPointerDownCapture">>;

/** Auf dem Start und in einer Instanz gehört die freie Fläche der Instanz. */
const showsInstance = (pathname: string) => pathname === "/" || /^\/instances\/(?!new$)./.test(pathname);

/** Rechtsklick auf freier Fläche: dort die Aktionen der gezeigten Instanz, überall die Bereiche. */
export function AppContextMenu({ children }: { children: AppSurface }) {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { data: update } = useAppUpdate();
  const current = useCurrentInstance();
  const instanceItems = useInstanceMenu(current, { showOpen: pathname === "/" });
  const [inDialog, setInDialog] = useState(false);

  useEffect(() => {
    const preventNativeMenu = (event: MouseEvent) => event.preventDefault();
    window.addEventListener("contextmenu", preventNativeMenu);
    return () => window.removeEventListener("contextmenu", preventNativeMenu);
  }, []);

  function navigateFromMenu(to: string) {
    if (!dialogOpen()) void navigate(to);
  }

  const items: MenuEntry[] = [
    ...(current && showsInstance(pathname) && !inDialog ? [{ label: current.name }, ...instanceItems, "-" as const] : []),
    { label: t("ui.nav.mainAreas") },
    ...TABS.map((tab) => ({
      id: tab.to, text: t(tab.key), icon: tab.icon, disabled: inDialog,
      checked: tab.match(pathname), onSelect: () => navigateFromMenu(tab.to),
    })),
    { id: "settings", text: t("common.settings"), icon: "settings", disabled: inDialog, onSelect: () => navigateFromMenu(settingsUrl()) },
    "-",
    { id: "new-instance", text: t("components.newInstance.title"), icon: "plus", disabled: inDialog, onSelect: () => navigateFromMenu(newInstanceUrl()) },
    { id: "shortcuts", text: t("ui.shortcut.title"), icon: "keyboard", disabled: inDialog, onSelect: () => { if (!dialogOpen()) showShortcuts(); } },
    ...(update ? [{ id: "update", text: t("ui.titlebar.updateAvailable"), icon: "update" as const, disabled: inDialog, onSelect: () => navigateFromMenu(settingsUrl("about")) }] : []),
  ];

  return (
    <ContextMenu items={items} includePortals>
      {cloneElement(children, {
        onContextMenuCapture: (event) => {
          children.props.onContextMenuCapture?.(event);
          setInDialog(dialogOpen());
        },
        onPointerDownCapture: (event) => {
          children.props.onPointerDownCapture?.(event);
          if (event.pointerType !== "mouse") setInDialog(dialogOpen());
        },
      })}
    </ContextMenu>
  );
}
