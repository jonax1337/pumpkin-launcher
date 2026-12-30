import { useState } from "react";
import { useLocation, useSearchParams } from "react-router";
import { CrashAssistant } from "@/components/crash/CrashAssistant";
import { useCrashFix } from "@/components/crash/useCrashFix";
import { usePhase } from "@/components/play/phase";
import { useContentPending } from "@/hooks/useContent";
import { useOnline } from "@/hooks/useOnline";
import { packUpdateKey, usePackStatus } from "@/hooks/usePackUpdate";
import { useI18n } from "@/i18n";
import { Button, Note } from "@/ui";
import { instanceParams } from "@/lib/routes";
import type { Instance } from "@/lib/types";
import { chosenLayer, type ContentLayer } from "./content/contentLayers";
import { ContentList } from "./content/ContentList";
import { LayerLabels } from "./content/LayerLabels";
import { LookLayer } from "./content/LookLayer";
import { useInstanceContent, type ContentModel } from "./content/useInstanceContent";
import { VersionDialog } from "./content/VersionDialog";
import { LoaderLayer } from "./layers/LoaderLayer";
import { MinecraftLayer } from "./layers/MinecraftLayer";
import { useLocalFiles } from "./LocalFiles";
import { LocalFilesDropzone } from "./LocalFilesDropzone";
import { PackUpdateDialog } from "./settings/PackUpdateDialog";
import "./content/content.css";

/** Aufbau einer Instanz: das aufgeklappte Modell mit seinen Schichten, im Bogen der Inhalt der gewählten. */
export function ContentTab({ instance }: { instance: Instance }) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const layer = chosenLayer(instance, params);
  const crash = useCrashFix(instance);
  const local = useLocalFiles(instance);
  const model = useInstanceContent(instance, local.identify);
  const { versionRequest, closeVersions } = model;
  const setLayer = ({ id }: ContentLayer) => setParams(instanceParams("content", id), { replace: true, state });

  return (
    <>
      <LayerLabels instance={instance} layer={layer} fault={crash?.layer ?? null} onChange={setLayer} />
      <LocalFilesDropzone {...local.dropzone} />
      <CrashAssistant instance={instance} />
      {layer.id !== "loader" && <RunningNote instanceId={instance.id} />}
      {layer.id === null && !crash && !model.locked && <PackUpdateNote instance={instance} />}
      <LayerContent key={layer.id} layer={layer} model={model} pickFiles={local.pick} />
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

function LayerContent({ layer, model, pickFiles }: { layer: ContentLayer; model: ContentModel; pickFiles: (() => void) | undefined }) {
  switch (layer.id) {
    case "look":
      return <LookLayer model={model} />;
    case "loader":
      return <LoaderLayer instance={model.instance} />;
    case "minecraft":
      return <MinecraftLayer instance={model.instance} />;
    default:
      return <ContentList model={model} modsOnly={layer.id === "mods"} pickFiles={pickFiles} />;
  }
}

/** Der eine Grund, warum hier gerade fast alles gesperrt ist. */
function RunningNote({ instanceId }: { instanceId: string }) {
  const { t } = useI18n();
  const phase = usePhase(instanceId);
  if (phase === "running") return <Note icon="lock">{t("build.running")}</Note>;
  if (phase === "starting" || phase === "preparing") return <Note icon="lock">{t("detail.busy.gameStarting")}</Note>;
  return null;
}

/** Es gibt eine neuere Version des Modpacks, und sie ließe sich laden; der Dialog zeigt vorher, was sich ändert. */
function PackUpdateNote({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const online = useOnline();
  const pack = usePackStatus(instance);
  const pending = useContentPending(packUpdateKey(instance.id));
  const [updateTo, setUpdateTo] = useState<string | null>(null);
  if (!online || !pack?.latest) return null;
  const { latest, version } = pack;
  return (
    <>
      <Note icon="package" actions={<Button disabled={pending} onClick={() => setUpdateTo(latest.id)}>{t("detail.pack.updateTo", { version: latest.version_number })}</Button>}>
        <b>{[pack.name ?? instance.name, version].filter(Boolean).join(" ")}</b>
      </Note>
      {updateTo && <PackUpdateDialog instance={instance} status={pack} versionId={updateTo} onClose={() => setUpdateTo(null)} />}
    </>
  );
}
