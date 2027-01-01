import { useId, useState } from "react";
import { EnvFields } from "@/components/EnvFields";
import { useI18n } from "@/i18n";
import { Dialog, DialogActions } from "@/ui";
import { envRowProblem } from "@/lib/launchSettings";
import { platform } from "@/lib/platform";
import type { EnvVar } from "@/lib/types";

/** Umgebungsvariablen in einem Dialog; gespeichert wird erst mit „Speichern“. */
export function EnvDialog({ title, env, onSave, onClose }: { title: string; env: EnvVar[]; onSave: (env: EnvVar[]) => void; onClose: () => void }) {
  const { t } = useI18n();
  const formId = useId();
  const [rows, setRows] = useState(() => (env.length ? env : [{ name: "", value: "" }]));
  const refused = rows.some((_, index) => envRowProblem(rows, index, platform) !== null);
  return (
    <Dialog
      open
      width={640}
      onOpenChange={(open) => !open && onClose()}
      title={title}
      footer={<DialogActions form={formId} confirm={t("common.save")} disabled={refused} />}
    >
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          onSave(rows);
          onClose();
        }}
      >
        <EnvFields
          env={rows}
          rowClassName="settings-env"
          namePlaceholder={t("settings.env.namePlaceholder")}
          valuePlaceholder={t("settings.env.valuePlaceholder")}
          addLabel={t("settings.env.addRow")}
          onChange={setRows}
          onRemove={setRows}
        />
      </form>
    </Dialog>
  );
}
