import { useEffect, useRef, useState } from "react";
import { dialogOpen } from "@/app/dialogOpen";
import { ErrorBox } from "@/components/ErrorBox";
import { useScreenshots, useTrashScreenshots } from "@/hooks/useScreenshots";
import { useI18n } from "@/i18n";
import { Button, Empty, IconButton, SheetFoot, SheetScroll, Skel } from "@/ui";
import { revealLocalPath } from "@/lib/links";
import type { Instance, Screenshot } from "@/lib/types";
import { Gallery } from "./screenshots/Gallery";
import { pickShot } from "./screenshots/galleryModel";
import { ShotViewer } from "./screenshots/ShotViewer";
import "./screenshots/screenshots.css";

/** Bilder der Instanz nach Tagen; ein Klick öffnet die große Ansicht, „Auswählen“ markiert mehrere. */
export function ScreenshotsTab({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const shots = useScreenshots(instance.id);
  if (shots.error) {
    return (
      <SheetScroll>
        <ErrorBox title={t("shots.loadError")} error={shots.error} onRetry={() => void shots.refetch()} />
      </SheetScroll>
    );
  }
  if (!shots.data) return <Loading />;
  if (!shots.data.length) {
    return (
      <SheetScroll>
        <Empty title={t("shots.empty.title")}>{t("shots.empty.hint")}</Empty>
      </SheetScroll>
    );
  }
  return <Shots instanceId={instance.id} shots={shots.data} />;
}

/** Platzhalter in der Form der ersten Reihe. */
function Loading() {
  const { t } = useI18n();
  return (
    <SheetScroll className="shots-gallery" aria-busy aria-label={t("common.loading")}>
      <div className="part"><Skel className="h-6 w-24" /></div>
      <div className="shots-row three">
        <Skel className="aspect-video" />
        <Skel className="aspect-video" />
        <Skel className="aspect-video" />
      </div>
    </SheetScroll>
  );
}

/** Auswählen mehrerer Bilder. Escape beendet es, ohne zugleich die Seite zu verlassen. */
function useSelection(shots: Screenshot[]) {
  // Der Modus von „Auswählen“; ein Häkchen an einem Bild genügt aber auch ohne ihn.
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const last = useRef<string | null>(null);
  const names = shots.map((shot) => shot.fileName);
  // Was inzwischen gelöscht ist, zählt nicht mehr.
  const chosen = shots.filter((shot) => picked.has(shot.fileName));
  const selecting = picking || chosen.length > 0;
  const all = chosen.length === shots.length;

  const stop = () => {
    setPicking(false);
    setPicked(new Set());
  };
  useEffect(() => {
    if (!selecting) return;
    const onEscape = (e: KeyboardEvent) => {
      // Dialog und Menü gehen zuerst zu.
      if (e.key !== "Escape" || dialogOpen() || (e.target as Element).closest?.("[role=menu]")) return;
      e.preventDefault();
      stop();
    };
    window.addEventListener("keydown", onEscape, true);
    return () => window.removeEventListener("keydown", onEscape, true);
  }, [selecting]);

  return {
    picked,
    chosen,
    selecting,
    all,
    start: () => setPicking(true),
    stop,
    pick(fileName: string, range: boolean) {
      setPicked(pickShot(picked, names, fileName, last.current, range));
      last.current = fileName;
    },
    toggleAll() {
      setPicked(new Set(all ? [] : names));
      setPicking(true);
    },
  };
}

/** Beginn und Ende der Auswahl nehmen ihren eigenen Knopf vom Schirm: Der Fokus geht dann zum Gegenstück statt verloren. */
function useKeepFocus(selecting: boolean) {
  const start = useRef<HTMLButtonElement>(null);
  const before = useRef(selecting);
  useEffect(() => {
    if (before.current === selecting) return;
    before.current = selecting;
    if (document.activeElement !== document.body) return;
    const next = selecting ? document.querySelector<HTMLElement>(".shots-tick") : start.current;
    next?.focus({ preventScroll: true });
  }, [selecting]);
  return start;
}

function Shots({ instanceId, shots }: { instanceId: string; shots: Screenshot[] }) {
  const { t } = useI18n();
  // Dateiname des groß gezeigten Bilds; null = keins.
  const [shown, setShown] = useState<string | null>(null);
  const selection = useSelection(shots);
  const startButton = useKeepFocus(selection.selecting);
  const trash = useTrashScreenshots(instanceId);
  const index = shots.findIndex((shot) => shot.fileName === shown);
  const count = selection.chosen.length;

  const deleteChosen = () => {
    trash(selection.chosen);
    selection.stop();
  };
  const tools = (
    <>
      <Button icon="folder" onClick={() => revealLocalPath(shots[0].path)}>{t("shots.openFolder")}</Button>
      <Button ref={startButton} onClick={selection.start}>{t("shots.select")}</Button>
    </>
  );

  return (
    <>
      <Gallery shots={shots} picked={selection.picked} selecting={selection.selecting} tools={tools} onOpen={setShown} onPick={selection.pick} />
      {selection.selecting && (
        <SheetFoot className="shots-foot">
          <b role="status">{count ? t("shots.selected", { count }) : t("shots.pickHint")}</b>
          <Button onClick={selection.toggleAll}>{t(selection.all ? "shots.selectNone" : "shots.selectAll")}</Button>
          <Button disabled={!count} onClick={() => revealLocalPath(selection.chosen[0].path)}>{t("components.instance.revealInFolder")}</Button>
          <Button bad disabled={!count} onClick={deleteChosen}>{t("common.delete")}</Button>
          <IconButton icon="close" label={t("shots.stop")} onClick={selection.stop} />
        </SheetFoot>
      )}
      {index >= 0 && <ShotViewer instanceId={instanceId} shots={shots} index={index} onShow={setShown} onDelete={(shot) => trash([shot])} />}
    </>
  );
}
