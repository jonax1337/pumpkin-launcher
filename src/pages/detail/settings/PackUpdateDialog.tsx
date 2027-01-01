import { Description } from "@/components/Description";
import { useVersions } from "@/hooks/useInstances";
import { installedPackVersion, usePackChangelog, usePackUpdate, type PackStatus } from "@/hooks/usePackUpdate";
import { useI18n } from "@/i18n";
import { Dialog, DialogActions, Flag, Skel } from "@/ui";
import type { ContentVersion } from "@/lib/content-types";
import { LOADER_LABELS, type Instance, type ModLoader } from "@/lib/types";

/** Rückfrage vor dem Wechsel der Pack-Version, mit dem Änderungsprotokoll; das Update selbst läuft danach in den Aufgaben. */
export function PackUpdateDialog({ instance, status, versionId, onClose }: { instance: Instance; status: PackStatus; versionId: string; onClose: () => void }) {
  const { t } = useI18n();
  const update = usePackUpdate(instance);
  const version = status.versions.find((v) => v.id === versionId);
  const at = (id: string | null) => status.versions.findIndex((v) => v.id === id);
  const installed = installedPackVersion(instance.modpack);
  // Neueste zuerst: weiter vorn als die installierte heißt neuer; ist die installierte unbekannt, gilt jede als Update.
  const newer = at(installed) < 0 || at(versionId) < at(installed);
  const name = status.name ?? instance.name;

  function confirm() {
    update.start({ type: "version", versionId });
    onClose();
  }

  return (
    <Dialog
      open
      width={640}
      onOpenChange={(open) => !open && onClose()}
      title={t(newer ? "instanceSettings.pack.updateTitle" : "instanceSettings.pack.switchTitle", { name })}
      footer={<DialogActions confirm={t(newer ? "detail.pack.apply" : "detail.pack.switch")} disabled={!version || update.isPending} onConfirm={confirm} />}
    >
      <p>{t("instanceSettings.pack.fromTo", { from: status.version ?? t("detail.pack.unknownVersion"), to: version?.version_number ?? "" })}</p>
      {version && <GameChange instance={instance} version={version} />}
      <p className="sub mt-2">{t("detail.pack.safety")}</p>
      <h3 className="setup-changelog">{t("detail.pack.changelog")}</h3>
      <Changelog instanceId={instance.id} versionId={versionId} />
    </Dialog>
  );
}

/** Warnung, wenn die gewählte Version Minecraft oder den Loader wechselt. */
function GameChange({ instance, version }: { instance: Instance; version: ContentVersion }) {
  const { t } = useI18n();
  const releases = useVersions().data ?? [];
  const to = version.game_versions[0];
  const loader = version.loaders[0];
  const sameGame = !to || (version.game_versions.includes(instance.minecraftVersion) && (!loader || loader === instance.loader));
  if (sameGame) return null;
  const position = (id: string) => releases.findIndex((v) => v.id === id);
  const older = position(instance.minecraftVersion) >= 0 && position(to) > position(instance.minecraftVersion);
  return (
    <p className="mt-2">
      <Flag tone="warn" icon="warn">
        {t("detail.pack.gameChange", { to, loader: LOADER_LABELS[loader as ModLoader] ?? loader ?? "", from: instance.minecraftVersion })}
        {older && ` ${t("detail.pack.olderGame")}`}
      </Flag>
    </p>
  );
}

function Changelog({ instanceId, versionId }: { instanceId: string; versionId: string }) {
  const { t } = useI18n();
  const changelog = usePackChangelog(instanceId, versionId);
  if (changelog.isPending) return <Skel className="h-40" />;
  if (changelog.error) return <p><Flag tone="bad" icon="error">{t("detail.pack.changelogError")}</Flag></p>;
  if (!changelog.data) return <p className="sub">{t("detail.pack.noChangelog")}</p>;
  return <Description body={changelog.data} />;
}
