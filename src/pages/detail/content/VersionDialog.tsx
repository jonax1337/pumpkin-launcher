import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/i18n";
import { ChoiceGroup, ChoiceRow, Dialog, DialogActions, RowText, Skel, SlimButton } from "@/ui";
import { ErrorBox } from "@/components/ErrorBox";
import { fitFilter } from "@/components/catalog/fit";
import { versionTypeName } from "@/components/catalog/labels";
import { catalogApi } from "@/lib/catalogApi";
import type { ContentVersion } from "@/lib/content-types";
import { formatDate } from "@/lib/format";
import { projectOf } from "@/lib/mods";
import type { Instance } from "@/lib/types";
import { Changelog } from "./Changelog";
import { previousKey, usePreviousVersions } from "./previousVersions";
import type { VersionRequest } from "./useInstanceContent";

/** So viele Versionen zeigt die Auswahl (neueste zuerst); Projekte wie die Fabric API haben über tausend. */
const SHOWN_VERSIONS = 100;

type VersionMarks = { installed: string | null; before: string | undefined };

/** Was rechts neben der Version steht: ihr Stand hier, sonst ihr Datum. */
function useVersionNote({ installed, before }: VersionMarks) {
  const { t } = useI18n();
  return (version: ContentVersion) => {
    if (version.id === installed) return t("detail.content.versionCurrent");
    if (version.id === before) return t("build.version.before");
    const published = version.date_published && formatDate(Date.parse(version.date_published));
    return [version.version_type !== "release" && versionTypeName(version), published].filter(Boolean).join(", ");
  };
}

/** Version eines Modrinth-Inhalts wählen, neuer oder älter; nur solche, die zu Minecraft-Version und Loader der Instanz passen. */
export function VersionDialog({ instance, request: { mod, broken }, title, onPick, onClose }: {
  instance: Instance; request: VersionRequest; title: string; onPick: (version: ContentVersion) => void; onClose: () => void;
}) {
  const { t } = useI18n();
  const versions = useQuery(catalogApi("modrinth").versionsQuery(projectOf(mod) ?? "", fitFilter(instance, mod.kind)));
  const installed = mod.source.type === "modrinth" ? mod.source.versionId : null;
  const before = usePreviousVersions((s) => s[previousKey(instance.id, mod.id)]);
  const noteOf = useVersionNote({ installed, before });
  const [picked, setPicked] = useState<string | null>(null);
  const [showChanges, setShowChanges] = useState(false);

  const list = versions.data ?? [];
  const has = (id: string | null | undefined) => list.some((v) => v.id === id);
  // Passt die jetzige nicht, ist die neueste passende gemeint; nach einem Update die von davor.
  const suggested = broken ? list.find((v) => v.id !== installed)?.id : has(before) ? before : has(installed) ? installed : list[0]?.id;
  const chosen = list.find((v) => v.id === (picked ?? suggested));

  function take() {
    if (chosen && chosen.id !== installed) onPick(chosen);
    onClose();
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={title} footer={<DialogActions confirm={t("build.version.take")} disabled={!chosen} onConfirm={take} />}>
      {versions.isPending && <div className="grid gap-2 py-1">{[0, 1, 2].map((i) => <Skel key={i} className="h-11" />)}</div>}
      {versions.isError && <ErrorBox className="py-4" title={t("detail.content.versionLoadError")} error={versions.error} onRetry={() => void versions.refetch()} />}
      {versions.data && !list.length && <p>{t("detail.content.versionNone")}</p>}
      {chosen && (
        <>
          <ChoiceGroup label={t("common.version")} className="content-versions">
            {list.slice(0, SHOWN_VERSIONS).map((version) => (
              <ChoiceRow key={version.id} checked={version === chosen} autoFocus={version === chosen} data-autofocus={version === chosen ? "" : undefined} onClick={() => setPicked(version.id)}>
                <RowText title={version.version_number} />
                <small>{noteOf(version)}</small>
              </ChoiceRow>
            ))}
          </ChoiceGroup>
          {list.length > SHOWN_VERSIONS && <p className="sub content-hint">{t("detail.content.versionsCapped", { n: SHOWN_VERSIONS })}</p>}
          <SlimButton className="mt-3" iconEnd={showChanges ? "up" : "down"} aria-expanded={showChanges} onClick={() => setShowChanges(!showChanges)}>
            {t("build.version.changes", { version: chosen.version_number })}
          </SlimButton>
          {showChanges && <Changelog key={chosen.id} instance={instance} mod={mod} versionId={chosen.id} />}
        </>
      )}
    </Dialog>
  );
}
