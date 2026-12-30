import { useState } from "react";
import { useI18n, type TKey } from "@/i18n";
import { Button, Icon, IconButton, TextField } from "@/ui";
import { envRowProblem, MAX_ENV_NAME_LENGTH, MAX_ENV_VALUE_LENGTH, MAX_ENV_VARS, type EnvRowProblem } from "@/lib/launchSettings";
import { platform } from "@/lib/platform";
import type { EnvVar } from "@/lib/types";

const PROBLEM_KEYS: Record<EnvRowProblem, TKey> = {
  unnamed: "instanceSettings.env.unnamed",
  invalid: "instanceSettings.env.invalid",
  reserved: "instanceSettings.env.reserved",
  duplicate: "instanceSettings.env.duplicate",
};

/**
 * Umgebungsvariablen als Zeilen aus Name, Wert und „Entfernen“, darunter der Knopf für eine weitere. An jeder Zeile steht,
 * was das Backend an ihr ablehnen würde.
 */
export function EnvFields({ env, disabled = false, rowClassName, namePlaceholder, valuePlaceholder, addLabel, onChange, onRemove, onBlur }: {
  env: EnvVar[];
  disabled?: boolean;
  rowClassName: string;
  namePlaceholder: string;
  valuePlaceholder: string;
  addLabel: string;
  /** Eingabe in einem Feld oder eine neue, noch leere Zeile. */
  onChange: (env: EnvVar[]) => void;
  onRemove: (env: EnvVar[]) => void;
  onBlur?: () => void;
}) {
  const { t } = useI18n();
  // Erst eine selbst ergänzte Zeile holt sich den Fokus.
  const [focusRow, setFocusRow] = useState<number | null>(null);
  const change = (index: number, patch: Partial<EnvVar>) => onChange(env.map((row, at) => (at === index ? { ...row, ...patch } : row)));
  return (
    <>
      {env.map((row, index) => {
        const problem = envRowProblem(env, index, platform);
        return (
          <div key={index} className={rowClassName}>
            <TextField
              aria-label={t("launchSettings.env.name")}
              aria-invalid={problem !== null || undefined}
              placeholder={namePlaceholder}
              maxLength={MAX_ENV_NAME_LENGTH}
              value={row.name}
              disabled={disabled}
              autoFocus={focusRow === index}
              onChange={(e) => change(index, { name: e.target.value })}
              onBlur={onBlur}
            />
            <TextField
              aria-label={t("launchSettings.env.value")}
              placeholder={valuePlaceholder}
              maxLength={MAX_ENV_VALUE_LENGTH}
              value={row.value}
              disabled={disabled}
              onChange={(e) => change(index, { value: e.target.value })}
              onBlur={onBlur}
            />
            <IconButton
              icon="close"
              label={row.name.trim() ? t("launchSettings.env.remove", { name: row.name.trim() }) : t("launchSettings.env.removeEmpty")}
              disabled={disabled}
              onClick={() => onRemove(env.filter((_, at) => at !== index))}
            />
            {problem && <p className="flag" data-tone="bad" role="alert"><Icon name="error" size={16} />{t(PROBLEM_KEYS[problem])}</p>}
          </div>
        );
      })}
      <Button
        icon="plus"
        disabled={disabled || env.length >= MAX_ENV_VARS}
        onClick={() => {
          setFocusRow(env.length);
          onChange([...env, { name: "", value: "" }]);
        }}
      >
        {addLabel}
      </Button>
    </>
  );
}
