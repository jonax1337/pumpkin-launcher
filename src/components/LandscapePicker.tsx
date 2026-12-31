import type { KeyboardEvent } from "react";
import { Thumb } from "@/components/Thumb";
import { useI18n } from "@/i18n";
import { ChoiceGroup } from "@/ui";
import { LANDSCAPES, type Landscape } from "@/stage/landscapes";
import "./landscapePicker.css";

/** Hoch und runter gehen im Raster eine Reihe weiter; links und rechts überlässt es der Auswahlgruppe. */
function stepRow(event: KeyboardEvent<HTMLDivElement>) {
  const rows = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!rows || event.altKey || event.ctrlKey || event.metaKey) return;
  const tiles = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=radio]")];
  const at = tiles.indexOf(document.activeElement as HTMLButtonElement);
  if (at < 0) return;
  // Die Gruppe lässt Tasten liegen, die schon verbraucht sind.
  event.preventDefault();
  const columns = getComputedStyle(tiles[at].parentElement!).gridTemplateColumns.split(" ").length;
  const next = tiles[at + rows * columns];
  next?.focus();
  next?.click();
}

/** Auswahl der Landschaft einer Instanz als Bilder. */
export function LandscapePicker({ value, onChange, label }: { value: Landscape; onChange: (landscape: Landscape) => void; label: string }) {
  const { t } = useI18n();
  return (
    <div onKeyDownCapture={stepRow}>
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
    </div>
  );
}
