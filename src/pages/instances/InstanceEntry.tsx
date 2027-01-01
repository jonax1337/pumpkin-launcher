import { useEffect, useRef, type MouseEvent } from "react";
import { Link } from "react-router";
import { loaderLine } from "@/components/common";
import { useInstanceMenu } from "@/components/instance";
import { useInstallPercent } from "@/components/play/installPercent";
import { useInstanceJobState } from "@/components/play/instanceJob";
import { usePhase } from "@/components/play/phase";
import { usePlayAction } from "@/components/play/usePlayAction";
import { InstanceThumb, PackImage } from "@/components/InstanceThumb";
import { Thumb } from "@/components/Thumb";
import { useCurrentUpdates } from "@/hooks/useContent";
import { prefetchContentAnalysis } from "@/hooks/useContentAnalysis";
import { useI18n } from "@/i18n";
import { CheckMark, ContextMenu, Flag, IconButton, Menu, type MenuEntry } from "@/ui";
import { formatDate, formatPlaytime, relativeTime, updatesLabel } from "@/lib/format";
import { instanceUrl } from "@/lib/routes";
import type { Instance } from "@/lib/types";
import { chooseInstance } from "@/store/current";
import { useFreshImports } from "@/store/freshImports";
import { landscapeFor } from "@/store/look";
import { useTasks } from "@/store/tasks";
import { poseInPicture } from "@/stage/geometry";
import { useStageDeparture } from "@/stage/StageProvider";
import type { LibrarySelection } from "./librarySelection";

/** Das eine Wort, das neben einem Namen zählt: abgestürzt, läuft, installiert gerade, in Arbeit, gescheitert, neu oder mit Updates. */
function StateFlag({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const phase = usePhase(instance.id);
  const percent = useInstallPercent(instance);
  const fresh = useFreshImports((s) => s.ids.includes(instance.id));
  const updates = useCurrentUpdates(instance, false).size;
  const job = useInstanceJobState(instance.id);
  const failed = useTasks((s) => s.history.find((task) => task.failedRun === instance.id && task.state === "fail"));
  if (phase === "crashed") return <Flag tone="bad" icon="error">{t("components.game.crashed")}</Flag>;
  if (phase === "running" || phase === "starting") return <Flag icon="play">{t("components.game.running")}</Flag>;
  if (phase === "preparing") return <Flag icon="download">{percent ?? 0} %</Flag>;
  if (job) return <span title={job.label}><Flag icon="download">{job.step}</Flag></span>;
  if (failed) return <span title={failed.status}><Flag tone="bad" icon="error">{t("tasks.failed")}</Flag></span>;
  if (fresh) return <Flag>{t("library.new")}</Flag>;
  return updates ? <Flag icon="update">{updatesLabel(updates)}</Flag> : null;
}

/** Spielen (oder Beenden) und das Menü, direkt an der Instanz. */
function QuickButtons({ instance, items }: { instance: Instance; items: MenuEntry[] }) {
  const { t } = useI18n();
  const action = usePlayAction(instance);
  return (
    <span className="lib-quick">
      <IconButton
        className="lib-tool" icon={action.icon} iconSize={22} label={action.ariaLabel} disabled={action.disabled}
        onClick={() => {
          chooseInstance(instance.id);
          action.run();
        }}
      />
      <Menu items={items} trigger={<IconButton className="lib-tool" icon="more" label={t("library.moreNamed", { name: instance.name })} />} />
    </span>
  );
}

/** Die Überschriften der Liste, in den Spalten von `Line`. Für Vorleser steht alles schon in der Zeile selbst. */
export function ListHeads({ showCreated }: { showCreated: boolean }) {
  const { t } = useI18n();
  return (
    <div className="lib-heads" aria-hidden="true">
      <span />
      <span>{t("common.name")}</span>
      <span>{t("library.colVersion")}</span>
      <span className="lib-contents">{t("library.colContents")}</span>
      <span>{t(showCreated ? "pages.instances.sortCreated" : "pages.instances.colLastPlayed")}</span>
      <span className="lib-hours">{t("pages.instances.colPlaytime")}</span>
      <span className="lib-state">{t("library.colStatus")}</span>
    </div>
  );
}

/** Spalten der Liste: Bild, Name, Version, Inhalte, zuletzt gespielt (oder erstellt), Spielzeit, Zustand. */
function Line({ instance, showCreated }: { instance: Instance; showCreated: boolean }) {
  const { t } = useI18n();
  const count = instance.mods.length;
  const played = instance.lastPlayedAt != null ? relativeTime(instance.lastPlayedAt) : t("format.neverPlayed");
  return (
    <>
      <span>{loaderLine(instance)}</span>
      <span className="lib-contents">{count ? t(count === 1 ? "library.contents.one" : "library.contents.other", { n: count }) : t("library.contents.none")}</span>
      <span>{showCreated ? formatDate(instance.createdAt) : played}</span>
      <span className="lib-hours">{instance.playtimeSecs > 0 ? formatPlaytime(instance.playtimeSecs) : ""}</span>
      <span className="lib-state"><StateFlag instance={instance} /></span>
    </>
  );
}

/** Gerade importierte Instanzen sollen nicht untergehen: Die erste holt sich ins Bild. */
function useRevealFirstImport(instanceId: string) {
  const first = useFreshImports((s) => s.ids[0] === instanceId);
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (first) ref.current?.scrollIntoView({ block: "nearest" });
  }, [first]);
  return ref;
}

/**
 * Eine Instanz im Regal (Modell) oder in der Liste (Zeile). Ein Klick öffnet sie; beim Auswählen, mit Strg oder Umschalt
 * wählt er. Rechtsklick (oder die Menütaste) zeigt dasselbe Menü wie der Knopf.
 */
export function InstanceEntry({ instance, list, selection, lifted, showCreated }: {
  instance: Instance; list: boolean; selection: LibrarySelection; lifted: boolean; showCreated: boolean;
}) {
  const { t } = useI18n();
  const items = useInstanceMenu(instance);
  const link = useRevealFirstImport(instance.id);
  const landscape = landscapeFor(instance);
  const depart = useStageDeparture();
  const chosen = selection.isChosen(instance.id);

  function onClick(event: MouseEvent<HTMLElement>) {
    if (!selection.choosing && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      // Nur aus dem Bild der Landschaft kann das Modell herausfliegen, nicht aus dem des Modpacks.
      const picture = event.currentTarget.querySelector("img:not(.ico)");
      if (picture) depart(landscape, poseInPicture(picture.getBoundingClientRect()));
      return;
    }
    event.preventDefault();
    selection.toggle(instance.id, event.shiftKey);
  }

  return (
    <ContextMenu items={items}>
      <div className={list ? "row lib-line" : "lib-model"} data-instance={instance.id} data-chosen={chosen || undefined} data-lifted={lifted || undefined}>
        <Link ref={link} className="lib-open" to={instanceUrl(instance.id)} title={instance.name} draggable={false} onPointerEnter={() => prefetchContentAnalysis(instance)} onClick={onClick}>
          {list ? <InstanceThumb instance={instance} /> : <Thumb landscape={landscape} />}
          <span className="lib-title">{!list && <PackImage instance={instance} />}<b>{instance.name}</b></span>
          {list ? (
            <Line instance={instance} showCreated={showCreated} />
          ) : (
            <span className="lib-kind"><small>{loaderLine(instance)}</small><StateFlag instance={instance} /></span>
          )}
        </Link>
        <button type="button" className="lib-mark" role="checkbox" aria-checked={chosen} aria-label={t("pages.instances.selectInstance", { name: instance.name })} onClick={(event) => selection.toggle(instance.id, event.shiftKey)}>
          <CheckMark />
        </button>
        <QuickButtons instance={instance} items={items} />
      </div>
    </ContextMenu>
  );
}
