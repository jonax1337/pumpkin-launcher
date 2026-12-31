import { useLocation, Link } from "react-router";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { BrandMark, BrandName } from "@/branding/Brand";
import { AccountMenu } from "@/components/accounts/AccountMenu";
import { installAppUpdate, useAppUpdate } from "@/hooks/useAppUpdate";
import { useUnreadCount } from "@/hooks/useAnnouncements";
import { useInstances } from "@/hooks/useInstances";
import { useRunningTasks } from "@/hooks/useRunningTasks";
import { useI18n } from "@/i18n";
import { Icon, Tip, type IconName } from "@/ui";
import { api } from "@/lib/api";
import { settingsUrl, type InstanceOrigin } from "@/lib/routes";
import { useUpdateRun } from "@/store/updateRun";
import { TABS } from "./mainTabs";
import { openPalette } from "./palette/CommandPalette";
import { SHORTCUT, shortcutLabel } from "./shortcuts";
import { TasksButton } from "./TasksButton";

/** Fensterknöpfe des rahmenlosen Fensters (nur in der App, im Browser nicht nötig). */
export function WindowButtons() {
  const { t } = useI18n();
  if (!api.capabilities.nativeWindow) return null;
  const win = getCurrentWindow();
  return (
    <div className="win">
      <button type="button" aria-label={t("ui.window.minimize")} onClick={() => void win.minimize()}><Icon name="minimize" size={16} /></button>
      <button type="button" aria-label={t("ui.window.maximize")} onClick={() => void win.toggleMaximize()}><Icon name="maximize" size={16} /></button>
      <button type="button" aria-label={t("common.close")} onClick={() => void win.close()}><Icon name="close" size={16} /></button>
    </div>
  );
}

/** Symbol-Link der Titelleiste; auf seiner Seite ist er unterstrichen. */
function ToolLink({ to, icon, label, tip = label, shortcut, children }: { to: string; icon: IconName; label: string; tip?: string; shortcut?: string; children?: React.ReactNode }) {
  const { pathname } = useLocation();
  const here = to.startsWith(pathname) && pathname !== "/";
  return (
    <Tip label={tip}>
      <Link to={to} className="tool" aria-label={label} aria-keyshortcuts={shortcut} aria-current={here ? "page" : undefined}><Icon name={icon} />{children}</Link>
    </Tip>
  );
}

/** Neuigkeiten stehen in der Leiste, solange etwas ungelesen ist, und auf ihrer eigenen Seite. */
function NewsLink() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const unread = useUnreadCount();
  if (!unread && !pathname.startsWith("/announcements")) return null;
  const name = t("ui.nav.announcements");
  return (
    <ToolLink to="/announcements" icon="news" tip={name} label={unread ? t("ui.nav.announcementsBadgeAria", { name, count: unread }) : name}>
      {unread > 0 && <em>{unread}</em>}
    </ToolLink>
  );
}

/** Gefundenes Update führt zu „Über“; ist es geladen, startet derselbe Platz neu. */
function UpdateTool() {
  const { t } = useI18n();
  const update = useAppUpdate().data;
  const ready = useUpdateRun((s) => s.phase === "ready");
  if (!update) return null;
  const word = t(ready ? "shell.restart" : "shell.update");
  const content = <><Icon name="update" /><span className="word">{word}</span></>;
  return (
    <Tip label={t("ui.titlebar.updateAvailable")}>
      {ready
        ? <button type="button" className="tool" aria-label={word} onClick={() => void installAppUpdate(update)}>{content}</button>
        : <Link to={settingsUrl("about")} className="tool" aria-label={word}>{content}</Link>}
    </Tip>
  );
}

function Tools({ online }: { online: boolean }) {
  const { t } = useI18n();
  const withShortcut = (name: string, shortcut: string) => `${name}, ${shortcutLabel(shortcut, t)}`;
  return (
    <div className="tools">
      {/* Der Bereich bleibt stehen, damit Vorleser den Wechsel melden. */}
      <span role="status">
        {!online && <Tip label={t("shell.offlineHint")} describe><span className="tool"><Icon name="offline" /><span className="word">{t("ui.offline.label")}</span></span></Tip>}
      </span>
      <UpdateTool />
      <TasksButton />
      <NewsLink />
      <Tip label={withShortcut(t("shell.search"), SHORTCUT.palette)}>
        <button type="button" className="tool" aria-label={t("shell.search")} aria-keyshortcuts={SHORTCUT.palette} onClick={openPalette}><Icon name="search" /></button>
      </Tip>
      <ToolLink to={settingsUrl()} icon="settings" label={t("common.settings")} tip={withShortcut(t("common.settings"), SHORTCUT.settings)} shortcut={SHORTCUT.settings} />
      <AccountMenu />
    </div>
  );
}

/** Titelleiste: Marke, Bereiche, Werkzeuge, Fensterknöpfe. Ohne Instanzen gibt es noch nichts anzusteuern, nur die Marke, es sei denn, die erste entsteht gerade. */
export function TitleBar({ online }: { online: boolean }) {
  const { t } = useI18n();
  const { pathname, state } = useLocation();
  // Vom Start aus geöffnet, führt „Zurück“ dorthin: Dann bleibt auch oben der Start markiert.
  const area = (state as InstanceOrigin | null)?.from === "home" ? "/" : pathname;
  const instances = useInstances().data;
  const working = Object.values(useRunningTasks()).some((task) => task !== null);
  const firstStart = pathname === "/" && instances?.length === 0 && !working;
  return (
    <header className="top" data-tauri-drag-region>
      <div className="mark" data-tauri-drag-region><BrandMark size={32} /><BrandName /></div>
      {firstStart ? <div className="tools" data-tauri-drag-region /> : (
        <>
          <nav className="nav" aria-label={t("ui.nav.mainAreas")}>
            {TABS.map((tab) => (
              <Link key={tab.to} to={tab.to} aria-current={tab.match(area) ? "page" : undefined} aria-keyshortcuts={tab.shortcut} onPointerEnter={tab.prefetch}>{t(tab.key)}</Link>
            ))}
          </nav>
          <Tools online={online} />
        </>
      )}
      <WindowButtons />
    </header>
  );
}
