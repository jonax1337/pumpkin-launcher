import { useLayoutEffect, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Landscape } from "@/stage/landscapes";
import { useStage, type StageSpec } from "@/stage/StageProvider";
import { LeavingSheet } from "@/ui";
import { useRoomOverride } from "./room";

type ScreenLayout = "none" | "sheet" | "wide";

/**
 * Gerüst jeder Seite. `layout`: `none` = nur der Raum, `sheet` = Modell links und Bogen rechts, `wide` = schmale Spalte und breiter
 * Bogen. `landscape` färbt den Raum (Standard: die der aktuellen Instanz), `stage` stellt ein Modell hinein; ohne steht keines da.
 */
export function Screen({ layout, landscape = null, stage = null, className, children }: {
  layout: ScreenLayout; landscape?: Landscape | null; stage?: StageSpec | null; className?: string; children: ReactNode;
}) {
  useLayoutEffect(() => {
    useRoomOverride.setState({ landscape });
    return () => useRoomOverride.setState({ landscape: null });
  }, [landscape]);
  useStage(stage);
  return <div className={cn("screen", className)} data-layout={layout}>{children}{layout === "none" && <LeavingSheet />}</div>;
}

/** Breite des Bogens zur Fensterbreite, wie `--sheet-w` in ui.css. */
export const sheetWidth = (windowWidth: number) => Math.max(620, Math.min(980, windowWidth * 0.56));

/** Höhe der Titelleiste, wie `--top` in ui.css. */
export const TOP = 56;
