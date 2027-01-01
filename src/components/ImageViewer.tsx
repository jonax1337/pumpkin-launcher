import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Dialog as D } from "radix-ui";
import { useI18n } from "@/i18n";
import { Icon, IconButton } from "@/ui";
import { useImageZoom } from "./useImageZoom";
import "./imageViewer.css";

type ViewerImage = {
  src: string;
  title?: string;
  description?: string;
  /** Alternativtext; ohne ihn steht der Titel dafür. */
  alt?: string;
};

/** So weit verschiebt eine Pfeiltaste das vergrößerte Bild. */
const PAN_STEP = 80;

/**
 * Große Ansicht über das ganze Fenster: Blättern (← →), Zoom (Knöpfe, + − 0 1, Mausrad, Doppelklick), Verschieben durch Ziehen oder,
 * vergrößert, mit den Pfeiltasten,
 * Schließen mit Escape. `details` stehen hinter „2 von 14“, `actions` vor dem Schließen-Knopf; Tasten, die die Ansicht nicht
 * selbst kennt, bekommt `onKeyDown`. Nach dem Schließen geht der Fokus zu `returnFocus()`, sonst dahin, wo er vorher war.
 */
export function ImageViewer({ images, index, onIndexChange, onClose, details = [], actions, onKeyDown, returnFocus }: {
  images: readonly ViewerImage[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  details?: readonly string[];
  actions?: ReactNode;
  onKeyDown?: (e: KeyboardEvent) => void;
  returnFocus?: () => HTMLElement | null;
}) {
  const { t } = useI18n();
  const image = images[index];
  const zoom = useImageZoom(image?.src ?? "");
  const [broken, setBroken] = useState<string | null>(null);
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const closeButton = useRef<HTMLButtonElement>(null);
  if (!image) return null;

  const position = { n: index + 1, total: images.length };
  const title = image.title ?? t("shots.viewer.image", position);
  const facts = [image.title && t("shots.viewer.position", position), ...details, image.description].filter((fact): fact is string => !!fact);
  const show = (to: number) => images[to] && onIndexChange(to);

  function onKey(e: KeyboardEvent<HTMLElement>) {
    // Tasten aus einem Menü (eigenes Portal) gehören dem Menü.
    if (!e.currentTarget.contains(e.target as Node)) return;
    const arrows: Record<string, () => void> = zoom.zoomed
      ? {
          ArrowLeft: () => zoom.panBy(PAN_STEP, 0), ArrowRight: () => zoom.panBy(-PAN_STEP, 0),
          ArrowUp: () => zoom.panBy(0, PAN_STEP), ArrowDown: () => zoom.panBy(0, -PAN_STEP),
        }
      : { ArrowLeft: () => show(index - 1), ArrowRight: () => show(index + 1) };
    const keys: Record<string, () => void> = {
      ...arrows,
      "+": zoom.zoomIn,
      "=": zoom.zoomIn,
      "-": zoom.zoomOut,
      "0": zoom.fit,
      "1": zoom.actualSize,
    };
    const action = !e.ctrlKey && !e.metaKey && !e.altKey && keys[e.key];
    if (!action) return onKeyDown?.(e);
    e.preventDefault();
    action();
  }

  // `aria-disabled` statt `disabled`: Am Ende der Reihe und an der Zoomgrenze bleibt der Fokus auf dem Knopf.
  const step = (name: "left" | "right", to: number, label: string) => (
    <button type="button" className={`viewer-step ${name}`} aria-label={label} title={label} aria-disabled={!images[to]} onClick={() => show(to)}>
      <Icon name={name} size={32} />
    </button>
  );

  return (
    <D.Root open onOpenChange={(open) => !open && onClose()}>
      <D.Portal>
        <D.Content
          className="viewer"
          data-kit-overlay="dialog"
          onKeyDown={onKey}
          // Die Ansicht füllt das Fenster: „Außerhalb“ sind nur die Meldungen, und die schließen nichts.
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            closeButton.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            const target = returnFocus?.() ?? opener;
            target?.scrollIntoView({ block: "nearest" });
            target?.focus({ preventScroll: true });
          }}
        >
          <header data-tauri-drag-region>
            <div className="viewer-title" aria-live="polite" data-tauri-drag-region>
              <D.Title asChild><h2 className="ell">{title}</h2></D.Title>
              <p className="ell">{facts.map((fact) => <span key={fact}>{fact}</span>)}</p>
            </div>
            <D.Description className="sr">{t("shots.viewer.hint")}</D.Description>
            <div className="viewer-zoom">
              <button type="button" className="btn bare square" aria-label={t("shots.viewer.zoomOut")} title={t("shots.viewer.zoomOut")} aria-disabled={!zoom.canZoomOut} onClick={zoom.zoomOut}>
                {/* Ein Minus in der Mitte; das Symbol „minimize“ des Kits steht unten. */}
                <svg className="icon" width={20} height={20} viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11h14v2H5z" /></svg>
              </button>
              <output aria-label={t("shots.viewer.zoomLevel")}>{zoom.percent !== null && `${zoom.percent} %`}</output>
              <button type="button" className="btn bare square" aria-label={t("shots.viewer.zoomIn")} title={t("shots.viewer.zoomIn")} aria-disabled={!zoom.canZoomIn} onClick={zoom.zoomIn}>
                <Icon name="plus" />
              </button>
              <div className="seg">
                <button type="button" aria-pressed={zoom.isFit} onClick={zoom.fit}>{t("shots.viewer.fit")}</button>
                <button type="button" aria-pressed={zoom.isActual && !zoom.isFit} title={t("shots.viewer.actualSize")} onClick={zoom.actualSize}>1:1</button>
              </div>
            </div>
            {actions}
            <IconButton ref={closeButton} icon="close" label={t("common.close")} title={t("common.close")} tip={false} onClick={onClose} />
          </header>
          <div ref={zoom.setPlate} className="viewer-plate" data-zoomed={zoom.zoomed ? "" : undefined} {...zoom.plateProps}>
            {broken === image.src ? (
              <p role="alert">{t("shots.viewer.broken")}</p>
            ) : (
              <img
                key={image.src}
                ref={zoom.setImage}
                src={image.src}
                alt={image.alt ?? title}
                draggable={false}
                referrerPolicy="no-referrer"
                style={{ transform: zoom.transform }}
                onError={() => setBroken(image.src)}
              />
            )}
          </div>
          {step("left", index - 1, t("shots.viewer.prev"))}
          {step("right", index + 1, t("shots.viewer.next"))}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
