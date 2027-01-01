import { useI18n } from "@/i18n";
import { LabeledField, TextField } from "@/ui";

/** Warum der Name nicht geht: schon vorhanden oder gegen die Regeln von Minecraft. */
type PlayerNameProblem = "taken" | "short" | "long" | "chars";

/**
 * Feld für den Spielernamen (Dialog „Spielername hinzufügen“, erster Start). Wann geprüft wird, entscheidet, wer es einsetzt:
 * `problem` ersetzt den Hinweis `help` an derselben Stelle.
 */
export function PlayerNameField({ value, onChange, help, problem }: {
  value: string; onChange: (name: string) => void; help?: string; problem?: PlayerNameProblem | null;
}) {
  const { t } = useI18n();
  return (
    <LabeledField label={t("accounts.name.label")} hint={help ?? t("accounts.name.hint")} error={problem && t(`accounts.name.${problem}`)}>
      {(field) => <TextField {...field} value={value} onChange={(e) => onChange(e.target.value)} />}
    </LabeledField>
  );
}
