import { Suspense, useEffect, useRef } from "react";
import { useLocation, useOutlet } from "react-router";
import { AccountDialogs } from "@/components/accounts/AccountDialogs";
import { DeepLinks } from "@/components/DeepLinks";
import { InstanceDialogs } from "@/components/instance";
import { ManualDownloads } from "@/components/ManualDownloads";
import { ShortcutsDialog } from "@/components/ShortcutsDialog";
import { StopDialog } from "@/components/play/StopDialog";
import { ShareLogDialog } from "@/components/support";
import { useUpdateCheckOnStart } from "@/hooks/useAppUpdate";
import { useGameEvents } from "@/hooks/useGameEvents";
import { useReducedMotion } from "@/hooks/useMediaQuery";
import { useMigrateLooks } from "@/hooks/useMigrateLooks";
import { useOnline } from "@/hooks/useOnline";
import { useOpenedPack } from "@/hooks/usePackFiles";
import { useWindowFocused } from "@/hooks/useWindowFocused";
import { useI18n } from "@/i18n";
import { Toaster } from "@/ui";
import { isGameActive, useGame } from "@/store/game";
import { useSettings } from "@/store/settings";
import { StageProvider } from "@/stage/StageProvider";
import { AppContextMenu } from "./AppContextMenu";
import { useInputMode } from "./inputMode";
import { CommandPalette } from "./palette/CommandPalette";
import { useRoomColors } from "./room";
import { StageStill } from "./StageStill";
import { TitleBar } from "./TitleBar";
import { useAppearance } from "./useAppearance";
import { useFocusKeeper } from "./useFocusKeeper";
import { usePageFocus } from "./usePageFocus";
import { usePageTitle } from "./usePageTitle";
import { useShortcuts } from "./useShortcuts";

/** Spätestens dann wird die Oberfläche sichtbar, auch wenn die Schrift noch nicht da ist. */
const FONT_WAIT_MS = 2500;

/** Erst sichtbar, wenn die Schrift da ist: Der Name wird nach ihr bemessen. */
function useShowWhenReady() {
  useEffect(() => {
    const show = () => void (document.body.dataset.ready = "");
    void document.fonts.load('800 76px "Pumpkin Sans"').then(show, show);
    const fallback = setTimeout(show, FONT_WAIT_MS);
    return () => clearTimeout(fallback);
  }, []);
}

export function Layout() {
  const { t } = useI18n();
  const outlet = useOutlet();
  const { pathname } = useLocation();
  const view = useRef<HTMLElement>(null);
  const online = useOnline();
  const motion = useSettings((s) => s.motion);
  const systemReducesMotion = useReducedMotion();
  const gameActive = useGame(isGameActive);
  const focused = useWindowFocused();
  const { room, night } = useRoomColors();
  useShowWhenReady();
  useAppearance();
  useInputMode();
  useFocusKeeper();
  useGameEvents();
  useOpenedPack();
  useMigrateLooks();
  useUpdateCheckOnStart();
  useShortcuts();
  usePageTitle(pathname);
  usePageFocus(pathname, view);

  // Neben dem laufenden Spiel zeichnet die Bühne nur, solange jemand hinsieht.
  const stagePaused = gameActive && !focused;

  return (
    <AppContextMenu>
      <div>
        <StageProvider room={room} light={night ? "night" : "day"} paused={stagePaused} reducedMotion={!motion || systemReducesMotion}>
          <StageStill />
          <button type="button" className="skip btn strong" onClick={() => view.current?.focus()}>{t("ui.skipToContent")}</button>
          <TitleBar online={online} />
          <main ref={view} className="view" tabIndex={-1}><Suspense>{outlet}</Suspense></main>
          <InstanceDialogs />
          <StopDialog />
          <AccountDialogs />
          <ShareLogDialog />
          <ShortcutsDialog />
          <CommandPalette />
          <ManualDownloads />
          <DeepLinks />
          {/* Auf dem Start liegt unten „Spielen“ und in der Mitte das Modell. */}
          <Toaster corner={pathname === "/"} />
        </StageProvider>
      </div>
    </AppContextMenu>
  );
}
