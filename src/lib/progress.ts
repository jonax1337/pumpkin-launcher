// Import mit Endung: Dieses Modul lädt auch das plain-node-Prüf-Skript (kein Bundler, der Auflösung macht).
import { t } from "../i18n/core.ts";
import type { TKey } from "../i18n/core.ts";

/** Abschnitte eines Vorgangs, genau die Namen von `services::progress::Phase` im Backend (kleingeschrieben). */
export type ContentPhase = "resolve" | "validate" | "download" | "extract" | "copy" | "pack" | "hash" | "backup" | "complete";

export interface ContentProgress { operationId: string; phase: ContentPhase; done: number; total: number }

interface PhaseInfo {
  /** Fortschritt in Alltagssprache statt „resolve: 0 / 1“. */
  label: (done: number, total: number) => string;
  /** Hat eine bekannte Menge (Downloads, kopierte, erkannte und gesicherte Dateien): ein Balken zeigt den Anteil. */
  hasShare: boolean;
}

/** Phase mit festem Text, ohne Menge. */
const plain = (key: TKey): PhaseInfo => ({ label: () => t(key), hasShare: false });

/** Phase mit „n von m“, solange die Menge bekannt ist. */
const counted = (key: TKey, indeterminateKey: TKey): PhaseInfo => ({
  label: (done, total) => (total ? t(key, { done, total }) : t(indeterminateKey)),
  hasShare: true,
});

const checking = plain("components.job.checking");
const complete = plain("common.done");

const PHASES: Record<ContentPhase, PhaseInfo> = {
  resolve: checking,
  validate: checking,
  download: {
    label: (done, total) =>
      total ? t("components.job.downloading", { done: Math.min(done + 1, total), total }) : t("components.job.downloadingIndeterminate"),
    hasShare: true,
  },
  extract: plain("components.job.extracting"),
  copy: counted("components.job.copying", "components.job.copyingIndeterminate"),
  pack: plain("components.job.packing"),
  hash: counted("components.job.detecting", "components.job.detectingIndeterminate"),
  backup: counted("components.job.backingUp", "components.job.backingUpIndeterminate"),
  complete,
};

/** Ohne Fortschritt (Vorgang gerade gestartet) gilt „wird geprüft“. */
const phaseInfo = (p: ContentProgress | null): PhaseInfo => PHASES[p?.phase ?? "resolve"];

export const progressLabel = (p: ContentProgress | null): string => phaseInfo(p).label(p?.done ?? 0, p?.total ?? 0);

/** Anteil für Fortschrittsbalken; nur Phasen mit bekannter Menge (Downloads, kopierte, erkannte und gesicherte Dateien). */
export const progressShare = (p: ContentProgress | null): number | null =>
  p && PHASES[p.phase].hasShare && p.total ? Math.min(1, p.done / p.total) : null;
