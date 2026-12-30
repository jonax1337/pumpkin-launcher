import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ErrorBox } from "@/components/ErrorBox";
import { useInstallPack } from "@/hooks/usePackInstall";
import { useI18n } from "@/i18n";
import { Dialog, DialogActions, Flag, LabeledField, Skel, TextField } from "@/ui";
import { catalogApi } from "@/lib/catalogApi";
import type { ProjectRef, Source } from "@/lib/content-types";
import { pickPackVersion } from "@/lib/mods";
import { versionLoadersOrVanilla } from "./labels";

const MAX_NAME = 64;

/** Modpack anlegen und den Namen der Instanz vorher selbst wählen; zeigt, welche Version der Launcher nimmt. */
export function PackNameDialog({ pack, source, onClose }: { pack: ProjectRef; source: Source; onClose: () => void }) {
  const { t } = useI18n();
  const formId = useId();
  const [name, setName] = useState(pack.title.slice(0, MAX_NAME));
  const { run, blocked } = useInstallPack({ pack, source });
  const versions = useQuery(catalogApi(source).versionsQuery(pack.id));
  const picked = versions.data && pickPackVersion(versions.data);
  const version = picked?.version;
  const facts: [string, string][] = version
    ? [[t("components.pack.versionLabel"), version.version_number], ["Minecraft", version.game_versions.at(-1) ?? ""], [t("components.common.loader"), versionLoadersOrVanilla(version)]]
    : [];
  return (
    <Dialog
      open onOpenChange={(open) => !open && onClose()} title={t("discover.pack.title", { name: pack.title })}
      footer={<DialogActions confirm={t("discover.add.make")} form={formId} disabled={!version || blocked} />}
    >
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          if (!version || blocked) return;
          void run({ versionId: version.id, name: name.trim() || pack.title });
          onClose();
        }}
      >
        <LabeledField label={t("components.instance.nameField")}>
          {(field) => <TextField {...field} value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)} />}
        </LabeledField>
      </form>
      {versions.isPending && <Skel className="mt-4 h-[126px]" />}
      {versions.isError && <ErrorBox title={t("components.version.loadFailed")} error={versions.error} onRetry={() => void versions.refetch()} />}
      {picked?.reason && <Flag tone="bad" icon="error" className="mt-4">{picked.reason}</Flag>}
      {version && <dl className="disc-facts mt-4">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
    </Dialog>
  );
}
