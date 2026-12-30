import type { ReactNode } from "react";
import { useI18n } from "@/i18n";
import { Button, Note } from "@/ui";
import type { Source } from "@/lib/content-types";
import { LOADER_LABELS } from "@/lib/types";
import { addIris, enableIris } from "./addContent";
import { useProjectJob } from "./addState";
import { IRIS_PROJECT_ID, irisOf, irisSupported, lacksIris } from "./iris";
import { SourcesDown } from "./SourcesDown";
import { isLocked, useCatalog } from "./targets";

const Said = ({ what, children }: { what: string; children: ReactNode }) => <><b>{what}</b> {children}</>;

/** Shader sind schon aktiv, wirken aber nicht: Iris fehlt oder ist aus. */
function IrisNote() {
  const { t } = useI18n();
  const { targets } = useCatalog();
  const job = useProjectJob(IRIS_PROJECT_ID);
  const deaf = targets.filter(({ instance }) => lacksIris(instance) && instance.mods.some((mod) => mod.kind === "shader" && mod.enabled)).map(({ instance }) => instance);
  const [first] = deaf;
  if (!first) return null;
  const off = irisOf(first);
  const without = deaf.filter((instance) => !irisOf(instance));
  const what = off ? t("discover.note.irisOff") : targets.length > 1 ? t("discover.note.irisMissingIn", { name: first.name }) : t("discover.note.irisMissing");
  const action = off
    ? <Button onClick={() => void enableIris(first)}>{t("discover.note.irisOn")}</Button>
    : <Button aria-disabled={!!job || undefined} onClick={() => !job && void addIris(without)}>{t(job ? "discover.add.busy" : "discover.note.irisAdd")}</Button>;
  return <Note tone="warn" actions={action}><Said what={what}>{t("discover.note.irisText")}</Said></Note>;
}

/** Was über der Liste steht: ausgefallene Quellen, ein laufendes Spiel, fehlende Iris. */
export function CatalogNotes({ failed, retrying, onRetry }: { failed: Source[]; retrying: boolean; onRetry: () => void }) {
  const { t } = useI18n();
  const { type, targets } = useCatalog();
  const running = targets.find((target) => isLocked(target, type));
  const unsupported = type === "shader" ? targets.find(({ instance }) => instance.loader !== "vanilla" && !irisSupported(instance)) : undefined;
  return (
    <>
      <SourcesDown failed={failed} retrying={retrying} onRetry={onRetry} />
      {running && type !== "modpack" && type !== "resourcepack" && (
        <Note icon="lock"><Said what={t("discover.note.running", { name: running.instance.name })}>{t(`discover.note.running.${type}`)}</Said></Note>
      )}
      {!running && unsupported && (
        <Note tone="warn">
          <Said what={t("discover.note.irisUnsupported", { loader: LOADER_LABELS[unsupported.instance.loader] })}>{t("discover.note.irisUnsupportedText", { name: unsupported.instance.name })}</Said>
        </Note>
      )}
      {!running && type === "shader" && <IrisNote />}
    </>
  );
}
