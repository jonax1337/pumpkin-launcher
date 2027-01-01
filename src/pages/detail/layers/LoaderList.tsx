import { useI18n } from "@/i18n";
import { ChoiceGroup, ChoiceRow, Flag, RowText } from "@/ui";
import { LOADER_LABELS, type ModLoader } from "@/lib/types";
import { LOADER_TEXTS } from "./loaders";

/** Loader als Einfachauswahl mit je einem Satz; `mark` steht rechts in der Zeile, `problem` sperrt sie. */
export function LoaderList({ choices, value, onChange, problem, mark }: {
  choices: ModLoader[]; value: ModLoader; onChange: (loader: ModLoader) => void;
  problem: (loader: ModLoader) => string | null; mark?: (loader: ModLoader) => string | null;
}) {
  const { t } = useI18n();
  return (
    <ChoiceGroup label={t("components.common.loader")} className="layer-loaders">
      {choices.map((loader) => {
        const reason = problem(loader);
        const badge = mark?.(loader);
        return (
          <ChoiceRow key={loader} checked={loader === value} disabled={!!reason && loader !== value} onClick={() => onChange(loader)}>
            <RowText title={loader === "vanilla" ? t("instanceSettings.loader.none") : LOADER_LABELS[loader]} sub={reason ?? t(LOADER_TEXTS[loader])} />
            {badge && <Flag>{badge}</Flag>}
          </ChoiceRow>
        );
      })}
    </ChoiceGroup>
  );
}
