import { useRef } from "react";
import { sheetWidth, TOP } from "@/app/Screen";
import { TEXT_SCALE } from "@/app/useAppearance";
import { useI18n } from "@/i18n";
import { freeWidth, stageFloor } from "@/pages/detail/InstanceStage";
import type { LayerEdges } from "@/stage/engine";
import type { Landscape } from "@/stage/landscapes";
import { useStage } from "@/stage/StageProvider";
import { useSettings } from "@/store/settings";
import { cornerHeights, labelTops, openPlace, ROOMY, TIGHT } from "./layerPlaces";
import { STEPS, type Step } from "./ownPlan";
import { useWindowSize } from "./useWindowSize";

/** Maße wie `.new-layers` in new.css. */
const RAIL = { top: 16, gap: 4 };
/** Unter dieser Fensterbreite sind die Beschriftungen einzeilig und schmal, damit das Modell den Platz bekommt. */
const NARROW_BELOW = 1080;
const WIDE = { width: 164, label: 54, space: ROOMY };
const NARROW = { width: 112, label: 40, space: TIGHT };
/** Abstand der Linien zu Schicht und Beschriftung. */
const WIRE_START = 6;
const WIRE_END = 10;

const railFor = (width: number) => (width < NARROW_BELOW ? NARROW : WIDE);
/** Größere Schrift (`scale`) macht den Namensblock höher und schmale Beschriftungen breiter (new.css); beides geht vom Platz des Modells ab. */
function placeIn(width: number, height: number, scale: number) {
  const rail = railFor(width);
  const wider = rail === NARROW ? (scale - 1) * 100 : 0;
  return openPlace(freeWidth(width) - wider, stageFloor(height) - (scale - 1) * 80, rail.space);
}

/** Das Modell, in Schichten aufgeklappt, und neben jeder Schicht ihre Entscheidung samt Stand. Es wächst mit jeder angesehenen Entscheidung. */
export function LayerRail({ landscape, step, seen, values, onStep }: {
  landscape: Landscape; step: Step;
  /** Index der weitesten Entscheidung, die man schon angesehen hat. */
  seen: number;
  values: Record<Step, string>; onStep: (step: Step) => void;
}) {
  const { t } = useI18n();
  const { width, height } = useWindowSize();
  const scale = TEXT_SCALE[useSettings((s) => s.textSize)];
  const wires = useRef<SVGSVGElement>(null);
  const nav = useRef<HTMLElement>(null);
  const rail = railFor(width);
  const narrow = rail === NARROW;
  const corners = cornerHeights(landscape, placeIn(width, height, scale));
  const tops = labelTops(corners.map((y) => y - TOP - RAIL.top), rail.label, RAIL.gap);

  function draw(edges: LayerEdges, settled: boolean, built: number) {
    if (!wires.current) return;
    // Unterwegs liefe das Modell quer durch die Linien.
    wires.current.toggleAttribute("data-settled", settled);
    // Schmale Beschriftungen wachsen mit der Textgröße (new.css): Die Linien enden an ihrem wirklichen Rand.
    const railLeft = width - sheetWidth(width) - (nav.current?.offsetWidth ?? rail.width) - WIRE_END;
    STEPS.forEach(({ layer }, i) => {
      const edge = edges[layer];
      const [fromX, fromY, toY] = [edge.x + WIRE_START, edge.y - TOP, RAIL.top + tops[i] + rail.label / 2];
      const bend = Math.max(fromX, railLeft - Math.abs(toY - fromY));
      wires.current!.children[i]?.setAttribute("d", i < built ? `M${fromX} ${fromY}H${bend}L${railLeft} ${toY}` : "");
    });
  }

  useStage({
    model: landscape,
    x: (w, h) => placeIn(w, h, scale).x, y: (w, h) => placeIn(w, h, scale).y, size: (w, h) => placeIn(w, h, scale).size,
    // Die Landschaft färbt alle vier Schichten, dann blasst keine ab.
    open: 1, active: step === "landscape" ? null : STEPS.find(({ id }) => id === step)!.layer, build: seen + 1,
    onFrame: draw,
    onTap: (layer) => layer && onStep(STEPS.find((s) => s.layer === layer)!.id),
  });

  return (
    <>
      <svg ref={wires} className="new-wires" aria-hidden="true">
        {STEPS.map(({ id }) => <path key={id} data-on={id === step ? "" : undefined} />)}
      </svg>
      <nav ref={nav} className="new-layers" data-narrow={narrow || undefined} aria-label={t("create.decisions")}>
        {STEPS.map(({ id }, i) => (
          <button key={id} type="button" style={{ top: tops[i] }} title={narrow ? values[id] : undefined} aria-current={id === step ? "step" : undefined} onClick={() => onStep(id)}>
            <span className="min-w-0"><b className="ell">{t(`create.step.${id}`)}</b><small className={narrow ? "sr" : "ell"}>{values[id]}</small></span>
          </button>
        )).reverse()}
      </nav>
    </>
  );
}
