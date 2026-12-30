import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/i18n";
import { Skel, TextButton } from "@/ui";
import { Description } from "@/components/Description";
import { fitFilter } from "@/components/catalog/fit";
import { catalogApi } from "@/lib/catalogApi";
import { openPage } from "@/lib/links";
import { projectOf } from "@/lib/mods";
import type { Instance, Mod } from "@/lib/types";

/** Die Seite einer Version bei Modrinth. */
const versionPage = (projectId: string, versionId: string) => `https://modrinth.com/project/${projectId}/version/${versionId}`;

/** Änderungen der Modrinth-Version `versionId` des Inhalts; ohne Text der Weg zur Seite der Version. */
export function Changelog({ instance, mod, versionId }: { instance: Instance; mod: Mod; versionId: string }) {
  const { t } = useI18n();
  const projectId = projectOf(mod);
  const versions = useQuery({ ...catalogApi("modrinth").versionsQuery(projectId ?? "", fitFilter(instance, mod.kind)), enabled: !!projectId });
  const changelog = versions.data?.find((v) => v.id === versionId)?.changelog?.trim();

  if (versions.isPending) return <Skel className="mb-3 h-12" />;
  if (changelog) return <div className="content-changes" tabIndex={0}><Description body={changelog} className="prose" /></div>;
  return (
    <p className="sub pb-3.5">
      {versions.isError ? t("detail.content.changesLoadError") : t("detail.content.changesNone")}{" "}
      {projectId && <TextButton onClick={() => openPage(versionPage(projectId, versionId))}>{t("detail.content.viewVersionOnModrinth")}</TextButton>}
    </p>
  );
}
