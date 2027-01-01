import { useId, useState, type FormEvent } from "react";
import { useI18n } from "@/i18n";
import { Dialog, DialogActions, LabeledField, TextField } from "@/ui";

/**
 * Dialog mit einem Namensfeld (Umbenennen, neue Gruppe, Vorlage speichern). Ruft `onSubmit` mit dem getrimmten Namen auf;
 * `onClose` kommt nach Abbrechen und Schließen. Leer ist nur mit `allowBlank` erlaubt (dann entscheidet der Aufrufer, was gilt).
 * Der Name startet bei jedem Einhängen mit `initial`, der Aufrufer vergibt dafür einen `key`.
 * `confirm` ersetzt „Speichern“ und „Speichert“, wenn der Dialog etwas anderes tut als zu speichern.
 */
export function NameDialog({ title, label, help, error, initial, maxLength, pending, allowBlank, confirm, onSubmit, onClose }: {
  title: string; label: string; help?: string; initial: string; maxLength: number; pending: boolean; allowBlank?: boolean;
  /** Warum der zuletzt abgeschickte Name nicht ging; steht unter dem Feld, bis man ihn ändert. */
  error?: string;
  confirm?: { label: string; pending: string };
  onSubmit: (name: string) => void; onClose: () => void;
}) {
  const { t } = useI18n();
  const formId = useId();
  const [name, setName] = useState(initial);
  const [sent, setSent] = useState<string | null>(null);
  const trimmed = name.trim();
  const ready = (allowBlank || trimmed !== "") && !pending;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setSent(trimmed);
    onSubmit(trimmed);
  }

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={title}
      footer={<DialogActions form={formId} disabled={!ready} confirm={pending ? (confirm?.pending ?? t("components.common.saving")) : (confirm?.label ?? t("common.save"))} />}
    >
      <form id={formId} onSubmit={submit}>
        <LabeledField label={label} hint={help} error={trimmed === sent ? error : undefined}>
          {(field) => <TextField {...field} value={name} onChange={(e) => setName(e.target.value)} maxLength={maxLength} autoFocus />}
        </LabeledField>
      </form>
    </Dialog>
  );
}
