import { Thumb } from "@/components/Thumb";
import { useI18n } from "@/i18n";
import { ChoiceGroup } from "@/ui";
import { LANDSCAPES, type Landscape } from "@/stage/landscapes";
import "./landscapePicker.css";

/** Auswahl der Landschaft einer Instanz als Bilder. */
export function LandscapePicker({ value, onChange, label }: { value: Landscape; onChange: (landscape: Landscape) => void; label: string }) {
  const { t } = useI18n();
  return (
    <ChoiceGroup label={label} className="landscapes">
      {LANDSCAPES.map((landscape) => (
        <button
          key={landscape} type="button" role="radio" aria-checked={landscape === value} tabIndex={landscape === value ? 0 : -1}
          className="landscape" onClick={() => onChange(landscape)}
        >
          <Thumb landscape={landscape} />
          <b>{t(`create.landscape.${landscape}`)}</b>
        </button>
      ))}
    </ChoiceGroup>
  );
}
