import { Fragment, type ReactNode } from "react";
import { useI18n } from "@/i18n";
import { CheckMark, Part, SheetScroll } from "@/ui";
import { api } from "@/lib/api";
import type { Screenshot } from "@/lib/types";
import { dayName, galleryParts } from "./galleryModel";
import { shotTime, shotTitle } from "./shotText";

/** Kopfzeile eines Abschnitts; bei zwei Tagen nebeneinander steht jeder Name über seinem Bild. `end`: Knöpfe am Zeilenende. */
function DayHead({ days, end }: { days: number[]; end?: ReactNode }) {
  if (days.length === 1) return <Part title={dayName(days[0])} end={end} />;
  return (
    <div className="part shots-pair">
      <h2>{dayName(days[0])}</h2>
      <div>
        <h2>{dayName(days[1])}</h2>
        {end && <div className="end">{end}</div>}
      </div>
    </div>
  );
}

type TileProps = {
  shot: Screenshot;
  picked: boolean;
  /** Im Auswahlmodus wählt ein Klick aufs Bild, statt es zu öffnen. */
  selecting: boolean;
  onOpen: () => void;
  /** `range`: mit Umschalt geklickt. */
  onPick: (range: boolean) => void;
};

function Tile({ shot, picked, selecting, onOpen, onPick }: TileProps) {
  const { t } = useI18n();
  const title = shotTitle(shot);
  return (
    <div className="shots-tile" data-picked={picked ? "" : undefined}>
      <button
        type="button"
        className="shots-open"
        data-shot={shot.fileName}
        // Mit der Tastatur wählt man im Auswahlmodus am Kästchen; das Bild wäre ein zweiter Halt für dasselbe.
        tabIndex={selecting ? -1 : 0}
        aria-label={t(selecting ? "shots.pick" : "shots.view", { title })}
        onClick={(e) => (selecting ? onPick(e.shiftKey) : onOpen())}
      >
        <img src={api.screenshotSrc(shot)} alt="" loading="lazy" draggable={false} />
        <span>{shotTime(shot)}</span>
      </button>
      <button type="button" className="shots-tick" role="checkbox" aria-checked={picked} aria-label={t("shots.pick", { title })} onClick={(e) => onPick(e.shiftKey)}>
        <CheckMark />
      </button>
    </div>
  );
}

/** Die Bilder nach Tagen; `tools` stehen hinter der ersten Überschrift, solange nicht ausgewählt wird. */
export function Gallery({ shots, picked, selecting, tools, onOpen, onPick }: {
  shots: Screenshot[];
  picked: ReadonlySet<string>;
  selecting: boolean;
  tools: ReactNode;
  onOpen: (fileName: string) => void;
  onPick: (fileName: string, range: boolean) => void;
}) {
  return (
    <SheetScroll className="shots-gallery" data-selecting={selecting ? "" : undefined}>
      {galleryParts(shots).map((part, i) => (
        <Fragment key={part.days[0]}>
          <DayHead days={part.days} end={i === 0 && !selecting && tools} />
          {part.rows.map((row) => (
            <div key={row.shots[0].fileName} className={`shots-row ${row.kind}`}>
              {row.shots.map((shot) => (
                <Tile
                  key={shot.fileName}
                  shot={shot}
                  picked={picked.has(shot.fileName)}
                  selecting={selecting}
                  onOpen={() => onOpen(shot.fileName)}
                  onPick={(range) => onPick(shot.fileName, range)}
                />
              ))}
            </div>
          ))}
        </Fragment>
      ))}
    </SheetScroll>
  );
}
