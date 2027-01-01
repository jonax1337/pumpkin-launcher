import { useState } from "react";
import { useLocation, useSearchParams } from "react-router";
import { CrashAssistant } from "@/components/crash/CrashAssistant";
import { useCrashFix } from "@/components/crash/useCrashFix";
import { PackImage } from "@/components/InstanceThumb";
import { usePhase, type Phase } from "@/components/play/phase";
import { useContentPending } from "@/hooks/useContent";
import { useOnline } from "@/hooks/useOnline";
import { packUpdateKey, usePackStatus } from "@/hooks/usePackUpdate";
import { useI18n, type TKey } from "@/i18n";
import { Button, Icon, Note } from "@/ui";
import { instanceParams } from "@/lib/routes";
import type { Instance } from "@/lib/types";
import type { Layer } from "@/stage/landscapes";
import { blockOf, chosenLayer, type ContentLayer } from "./content/contentLayers";
import { ContentList } from "./content/ContentList";
import { LayerLabels } from "./content/LayerLabels";
import { LookLayer } from "./content/LookLayer";
import { useInstanceContent, type ContentModel } from "./content/useInstanceContent";
import { VersionDialog } from "./content/VersionDialog";
import { LoaderLayer } from "./layers/LoaderLayer";
import { MinecraftLayer } from "./layers/MinecraftLayer";
import { useLocalFiles } from "./LocalFiles";
import { LocalFilesDropzone } from "./LocalFilesDropzone";
import { LockFoot } from "./LockFoot";
import { useInstanceJob } from "@/components/play/phase";
import { PackUpdateDialog } from "./settings/PackUpdateDialog";
import "./content/content.css";

/** Sperrt das Spiel die Instanz, sagt diese Zeile warum. */
const GAME_NOTES: Partial<Record<Phase, TKey>> = {
  preparing: "detail.busy.gameInstalling",
  starting: "detail.busy.gameStarting",
  running: "build.running",
};

/** Aufbau einer Instanz: das aufgeklappte Modell mit seinen Schichten, im Bogen der Inhalt der gewählten. */
export function ContentTab({ instance }: { instance: Instance }) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const { t } = useI18n();
  const layer = chosenLayer(instance, params);
  const crash = useCrashFix(instance);
  const local = useLocalFiles(instance);
  const model = useInstanceContent(instance, local.identify);
  const { versionRequest, closeVersions } = model;
  const gameNote = GAME_NOTES[usePhase(instance.id)];
  const job = useInstanceJob(instance.id);
  const lockNote = gameNote ? t(gameNote) : job;
  const listed = layer.id === null || layer.id === "mods";
  // Die Zeile unter Zeiger oder Fokus hebt ihre Schicht am Modell hervor.
  const [pointed, setPointed] = useState<Layer | null>(null);
  const warned = new Set(instance.mods.filter((mod) => model.warnsOf(mod).length > 0).map((mod) => blockOf(mod.kind)));
  const setLayer = ({ id }: ContentLayer) => setParams(instanceParams("content", id), { replace: true, state });

  return (
    <>
      <LayerLabels instance={instance} layer={layer} fault={crash?.layer ?? null} warned={warned} hint={listed ? pointed : null} onChange={setLayer} />
      <LocalFilesDropzone {...local.dropzone} />
      <CrashAssistant instance={instance} />
      {listed && !crash && <PackNote instance={instance} locked={model.locked} />}
      <LayerContent key={layer.id} layer={layer} model={model} pickFiles={local.pick} onPoint={setPointed} />
      {/* Die Schicht Loader nennt den Grund selbst an ihrem Fuß. */}
      {lockNote && layer.id !== "loader" && <LockFoot>{lockNote}</LockFoot>}
      {versionRequest && (
        <VersionDialog
          instance={instance}
          request={versionRequest}
          title={model.titleOf(versionRequest.mod)}
          onPick={(version) => model.switchVersion(versionRequest.mod, version)}
          onClose={closeVersions}
        />
      )}
    </>
  );
}

type LayerContentProps = { layer: ContentLayer; model: ContentModel; pickFiles: (() => void) | undefined; onPoint: (block: Layer | null) => void };

function LayerContent({ layer, model, pickFiles, onPoint }: LayerContentProps) {
  switch (layer.id) {
    case "look":
      return <LookLayer model={model} />;
    case "loader":
      return <LoaderLayer instance={model.instance} />;
    case "minecraft":
      return <MinecraftLayer instance={model.instance} />;
    default:
      return <ContentList model={model} modsOnly={layer.id === "mods"} pickFiles={pickFiles} onPoint={onPoint} />;
  }
}

/**
 * Das Modpack der Instanz und, gibt es eine neuere Version, der Weg dorthin; der Dialog zeigt vorher, was sich ändert.
 * Die Zeile steht von Anfang an da: Käme sie erst mit der Antwort, rutschte die Liste unter dem Zeiger weg.
 */
function PackNote({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const online = useOnline();
  const pack = usePackStatus(instance);
  const pending = useContentPending(packUpdateKey(instance.id));
  const [updateTo, setUpdateTo] = useState<string | null>(null);
  if (!pack) return null;
  const { latest, version, loading } = pack;
  return (
    <>
      <Note
        picture={<PackImage instance={instance} fallback={<Icon name="package" />} />} className="content-from-pack" aria-busy={loading}
        actions={online && latest && <Button disabled={pending || locked} onClick={() => setUpdateTo(latest.id)}>{t("detail.pack.updateTo", { version: latest.version_number })}</Button>}
      >
        <b>{!loading && [pack.name ?? t("detail.pack.section"), version].filter(Boolean).join(" ")}</b>
      </Note>
      {updateTo && <PackUpdateDialog instance={instance} status={pack} versionId={updateTo} onClose={() => setUpdateTo(null)} />}
    </>
  );
}
