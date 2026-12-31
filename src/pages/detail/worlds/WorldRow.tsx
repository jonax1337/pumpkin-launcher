import { useDatapacks, useWorldBackups, worldTarget } from "@/hooks/useWorlds";
import { useI18n, type TKey } from "@/i18n";
import { Button, ContextMenu, Flag, IconButton, Menu, Progress, Row, type MenuEntry } from "@/ui";
import { formatSize, relativeTime } from "@/lib/format";
import { openLocalPath } from "@/lib/links";
import { progressShare } from "@/lib/progress";
import { lightOfDayTime } from "@/lib/time";
import type { Instance, World } from "@/lib/types";
import { Thumb } from "@/components/Thumb";
import { useContentState } from "@/store/contentState";
import { landscapeFor } from "@/store/look";
import type { StageLight } from "@/stage/lights";

const GAME_MODE_KEYS: Record<NonNullable<World["gameMode"]>, TKey> = {
  survival: "detail.worlds.gameMode.survival",
  creative: "detail.worlds.gameMode.creative",
  adventure: "detail.worlds.gameMode.adventure",
  spectator: "detail.worlds.gameMode.spectator",
};

/** Anzahl am Ende eines Menüeintrags; erst das offene Menü fragt sie ab. */
function MenuCount({ count }: { count: number | undefined }) {
  const { t } = useI18n();
  return <span className="end worlds-count">{count === 0 ? t("worlds.countNone") : count}</span>;
}

function BackupCount({ instanceId, worldId }: { instanceId: string; worldId: string }) {
  return <MenuCount count={useWorldBackups(instanceId, worldId).data?.length} />;
}

function DatapackCount({ instanceId, worldId }: { instanceId: string; worldId: string }) {
  return <MenuCount count={useDatapacks(instanceId, worldId).data?.length} />;
}

type WorldActions = {
  onBackup: () => void;
  onShowBackups: () => void;
  onShowDatapacks: () => void;
  onDelete: () => void;
};

type WorldRowProps = WorldActions & {
  instance: Instance;
  world: World;
  /** Ein zweiter Eintrag heißt genauso: dann unterscheidet sie nur der Ordner. */
  sharesName: boolean;
  running: boolean;
  /** Kein Vorgang an Welten möglich (Spiel oder laufender Vorgang). */
  jobsBlocked: boolean;
  /** `null`: Diese Version startet nicht direkt in eine Welt. */
  onPlay: (() => void) | null;
  playBlocked: boolean;
  onShine: (light: StageLight | null) => void;
};

/** Eine Welt: ihr Modell im Licht ihrer Tageszeit, Angaben, Menü und Spielen. */
export function WorldRow({ instance, world, sharesName, running, jobsBlocked, onPlay, playBlocked, onShine, ...actions }: WorldRowProps) {
  const { t } = useI18n();
  const backingUp = useContentState((s) => s.target === worldTarget(instance.id, world.id));
  const progress = useContentState((s) => (s.target === worldTarget(instance.id, world.id) ? progressShare(s.progress) : null));
  const light = lightOfDayTime(world.dayTime);
  const menu: MenuEntry[] = [
    { id: "dir", text: t("components.instance.openFolder"), icon: "folder", onSelect: () => openLocalPath(world.path) },
    "-",
    { id: "backup", text: t("worlds.backupNow"), icon: "backup", disabled: jobsBlocked, onSelect: actions.onBackup },
    { id: "backups", text: <>{t("detail.worlds.backupsTitle")}<BackupCount instanceId={instance.id} worldId={world.id} /></>, icon: "list", onSelect: actions.onShowBackups },
    { id: "packs", text: <>{t("worlds.datapacks")}<DatapackCount instanceId={instance.id} worldId={world.id} /></>, icon: "file", onSelect: actions.onShowDatapacks },
    "-",
    { id: "del", text: t("common.delete"), icon: "trash", bad: true, disabled: jobsBlocked, onSelect: actions.onDelete },
  ];
  return (
    <ContextMenu items={menu}>
      <Row
        className="worlds-row"
        onPointerEnter={() => onShine(light)}
        onPointerLeave={() => onShine(null)}
        onFocus={() => onShine(light)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onShine(null)}
      >
        <Thumb landscape={landscapeFor(instance)} light={light ?? undefined} />
        <div className="main">
          <b title={world.name}>{world.name}</b>
          <small>
            {(world.hardcore || world.gameMode) && <span>{t(world.hardcore ? "detail.worlds.hardcore" : GAME_MODE_KEYS[world.gameMode!])}</span>}
            {world.version && world.version !== instance.minecraftVersion && <span>{world.version}</span>}
            <span>{formatSize(world.sizeBytes)}</span>
            {sharesName && <span>{t("worlds.folder", { folder: world.id })}</span>}
          </small>
        </div>
        <div className="worlds-when">
          {/* Die Tageszeit im Spiel: mit Symbol, damit sie nicht als Datum über „zuletzt gespielt“ gelesen wird. */}
          {light && <Flag icon={light === "night" ? "moon" : "sun"}>{t(`worlds.light.${light}`)}</Flag>}
          {backingUp ? (
            <span role="status">
              <Flag icon="backup">{t("detail.worlds.backingUp")}</Flag>
              <Progress label={t("detail.worlds.backingUp")} value={progress === null ? undefined : Math.round(progress * 100)} />
            </span>
          ) : running ? (
            <Flag icon="play">{t("worlds.running")}</Flag>
          ) : (
            <small>{relativeTime(world.lastPlayed)}</small>
          )}
        </div>
        <Menu align="start" items={menu} trigger={<IconButton icon="more" tip={false} label={t("detail.content.moreAbout", { name: world.name })} />} />
        {onPlay && (
          <Button icon="play" disabled={playBlocked} aria-label={t("components.game.ariaPlay", { name: world.name })} onClick={onPlay}>
            {t("common.play")}
          </Button>
        )}
      </Row>
    </ContextMenu>
  );
}
