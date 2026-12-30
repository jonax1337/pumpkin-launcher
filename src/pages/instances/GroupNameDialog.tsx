import { useId, useState, type FormEvent } from "react";
import { useI18n } from "@/i18n";
import { Dialog, DialogActions, LabeledField, TextField } from "@/ui";

const MAX_GROUP_NAME = 40;

/**
 * Name einer Gruppe: neu (`initial` leer) oder umbenennen. Leere und schon vergebene Namen (`taken`) lehnt der Dialog am
 * Feld ab; sonst schließt er sich nach `onSubmit`.
 */
export function GroupNameDialog({ title, confirm, initial, taken, onSubmit, onClose }: {
  title: string; confirm: string; initial: string; taken: string[]; onSubmit: (name: string) => void; onClose: () => void;
}) {
  const { t } = useI18n();
  const formId = useId();
  const [name, setName] = useState(initial);
  const [error, setError] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = name.trim();
    if (!next) return setError(t("library.groupNameRequired"));
    if (next !== initial && taken.includes(next)) return setError(t("library.groupNameTaken"));
    onSubmit(next);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={title} footer={<DialogActions form={formId} confirm={confirm} />}>
      <form id={formId} onSubmit={submit}>
        <LabeledField label={t("components.instance.groupName")} error={error}>
          {(field) => (
            <TextField {...field} value={name} maxLength={MAX_GROUP_NAME} autoFocus onChange={(e) => { setName(e.target.value); setError(""); }} />
          )}
        </LabeledField>
      </form>
    </Dialog>
  );
}
