import type { KeyboardEvent } from "react";
import { ImageViewer } from "@/components/ImageViewer";
import { copyScreenshot } from "@/hooks/useScreenshots";
import { useI18n } from "@/i18n";
import { Button, clickUndo, IconButton, Menu, type MenuEntry } from "@/ui";
import { api } from "@/lib/api";
import { formatSize } from "@/lib/format";
import { openLocalPath, revealLocalPath } from "@/lib/links";
import type { Screenshot } from "@/lib/types";
import { shotTitle } from "./shotText";

/** Die Kachel des Bilds; ist es gelöscht, die Seite. */
const tileOf = (fileName: string) =>
  document.querySelector<HTMLElement>(`[data-shot="${CSS.escape(fileName)}"]`) ?? document.querySelector<HTMLElement>(".view");

/** Große Ansicht eines Bildschirmfotos: Kopieren (auch Strg+C), Löschen (auch Entf), Öffnen und Zeigen im Ordner. */
export function ShotViewer({ instanceId, shots, index, onShow, onDelete }: {
  instanceId: string;
  shots: Screenshot[];
  index: number;
  /** Zeigt dieses Bild; null schließt die Ansicht. */
  onShow: (fileName: string | null) => void;
  onDelete: (shot: Screenshot) => void;
}) {
  const { t } = useI18n();
  const current = shots[index];
  const copy = () => void copyScreenshot(instanceId, current);
  const remove = () => {
    // Weiter zum nächsten Bild, beim letzten zum vorigen.
    onShow((shots[index + 1] ?? shots[index - 1])?.fileName ?? null);
    onDelete(current);
  };
  const more: MenuEntry[] = [
    { id: "open", text: t("common.open"), icon: "image", onSelect: () => openLocalPath(current.path) },
    { id: "reveal", text: t("components.instance.revealInFolder"), icon: "folder", onSelect: () => revealLocalPath(current.path) },
  ];

  function onKeyDown(e: KeyboardEvent) {
    const command = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (!command && key === "delete") remove();
    else if (command && key === "c") copy();
    // Die Tastenkürzel der App ruhen, solange ein Dialog offen ist: „Rückgängig“ der Meldung also von hier aus.
    else if (command && key === "z") clickUndo();
    else return;
    e.preventDefault();
  }

  return (
    <ImageViewer
      images={shots.map((shot) => {
        const title = shotTitle(shot);
        return { src: api.screenshotSrc(shot), title, alt: t("shots.alt", { title }) };
      })}
      index={index}
      onIndexChange={(to) => onShow(shots[to].fileName)}
      onClose={() => onShow(null)}
      details={[current.fileName, formatSize(current.size)]}
      onKeyDown={onKeyDown}
      returnFocus={() => tileOf(current.fileName)}
      actions={
        <>
          <Button icon="copy" onClick={copy}>{t("common.copy")}</Button>
          {/* Ohne Rückfrage: „Rückgängig“ und der Papierkorb machen das Löschen umkehrbar. */}
          <Button icon="trash" onClick={remove}>{t("common.delete")}</Button>
          {/* Ohne Tooltip: Er finge sonst das erste Escape ab, wenn der Fokus aus dem Menü zurückkommt. */}
          <Menu items={more} trigger={<IconButton icon="more" look="plain" label={t("shots.more")} title={t("shots.more")} tip={false} />} />
        </>
      }
    />
  );
}
