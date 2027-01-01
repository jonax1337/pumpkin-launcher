import { useReducedMotion } from "@/hooks/useMediaQuery";
import { useI18n } from "@/i18n";
import { Option, Segments, Select, Switch } from "@/ui";
import { useSettings, type Theme } from "@/store/settings";
import { TEXT_SIZES } from "./areas";
import type { RowProps } from "./GameRows";

const THEMES: Theme[] = ["day", "night", "system"];

export function ThemeRow({ label }: RowProps) {
  const { t } = useI18n();
  const theme = useSettings((s) => s.theme);
  const set = useSettings((s) => s.set);
  return (
    <Option label={label}>
      <Segments label={label} value={theme} items={THEMES.map((value) => ({ value, label: t(`settings.look.${value}`) }))} onChange={(next) => set({ theme: next })} />
    </Option>
  );
}

export function TextSizeRow({ label }: RowProps) {
  const { t } = useI18n();
  const textSize = useSettings((s) => s.textSize);
  const set = useSettings((s) => s.set);
  return (
    <Option label={label}>
      <Segments label={label} value={textSize} items={TEXT_SIZES.map((size) => ({ value: size.value, label: t(size.label) }))} onChange={(next) => set({ textSize: next })} />
    </Option>
  );
}

export function MotionRow({ label }: RowProps) {
  const { t } = useI18n();
  const motion = useSettings((s) => s.motion);
  const set = useSettings((s) => s.set);
  const reduced = useReducedMotion();
  return (
    <Option label={label} hint={t(reduced ? "settings.look.motionReduced" : "settings.look.motionHint")}>
      <Switch label={label} checked={motion && !reduced} disabled={reduced} onChange={(next) => set({ motion: next })} />
    </Option>
  );
}

export function LanguageRow({ label }: RowProps) {
  const { t } = useI18n();
  const language = useSettings((s) => s.language);
  const set = useSettings((s) => s.set);
  return (
    <Option label={label}>
      <Select
        ariaLabel={label}
        value={language}
        options={[
          { value: "system", label: t("settings.look.system") },
          { value: "de", label: t("pages.settings.langGerman") },
          { value: "en", label: t("pages.settings.langEnglish") },
        ]}
        onChange={(next) => set({ language: next })}
      />
    </Option>
  );
}
