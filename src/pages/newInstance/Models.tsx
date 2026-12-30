import { Thumb } from "@/components/Thumb";
import { TOP } from "@/app/Screen";
import { useI18n } from "@/i18n";
import { freeWidth, stageFloor } from "@/pages/detail/InstanceStage";
import { buildAt } from "@/stage/geometry";
import type { Landscape } from "@/stage/landscapes";
import { useStage } from "@/stage/StageProvider";
import type { Plan } from "./way";

/** Schichten der leeren Grundplatte. */
const SLAB = 1;
/** Um so viel (px) hebt sich die Platte einer Datei entgegen, die über dem Fenster schwebt. */
const LIFTED = 24;
/** Verhältnis zum Platz, wie auf der Instanzseite: So steht das Modell beim Wechsel dorthin schon da. */
const FILL = 1.02;

/** Das geschlossene Modell; ohne Vorlage nur seine Grundplatte. `percent`: So weit ist das Anlegen. */
export function ClosedModel({ landscape, empty, held, percent }: { landscape: Landscape; empty: boolean; held: boolean; percent: number | null }) {
  // Ohne Vorlage gibt es auch keinen Namen darunter: Die Platte liegt dann tiefer im Raum.
  const heightOf = (h: number) => (empty ? h : stageFloor(h)) - TOP;
  useStage({
    model: landscape,
    x: (w) => freeWidth(w) / 2,
    y: (_w, h) => TOP + heightOf(h) * (empty ? 0.42 : 0.5) - (held ? LIFTED : 0),
    size: (w, h) => Math.min(freeWidth(w), heightOf(h)) * FILL,
    build: empty ? SLAB : buildAt(percent),
  });
  return null;
}

/** So viele Bilder passen neben den Bogen; darüber steht statt des letzten, wie viele es noch sind. */
const MOST = 6;

/** Mehrere Instanzen auf einmal stehen nebeneinander, wo sonst eine stünde. */
export function TakenModels({ plans }: { plans: Plan[] }) {
  const { t } = useI18n();
  const shown = plans.length > MOST ? plans.slice(0, MOST - 1) : plans;
  const rest = plans.length - shown.length;
  return (
    <div className="new-taken" data-count={plans.length}>
      {shown.map(({ id, name, landscape }) => <figure key={id}><Thumb landscape={landscape} /><figcaption className="ell">{name}</figcaption></figure>)}
      {rest > 0 && <p>{t("create.andMore", { n: rest })}</p>}
    </div>
  );
}
