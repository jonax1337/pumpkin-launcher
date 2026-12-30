import { useRef } from "react";
import { sheetWidth, TOP } from "@/app/Screen";
import { useI18n } from "@/i18n";
import { freeWidth, stageFloor } from "@/pages/detail/InstanceStage";
import type { LayerEdges } from "@/stage/engine";
import type { Landscape } from "@/stage/landscapes";
import { useStage } from "@/stage/StageProvider";
import { cornerHeights, labelTops, openPlace } from "./layerPlaces";
import { STEPS, type Step } from "./ownPlan";
import { useWindowSize } from "./useWindowSize";

/** Maße wie `.new-layers` in new.css. */
const RAIL = { top: 16, width: 164, label: 54, gap: 4 };
/** Abstand der Linien zu Schicht und Beschriftung. */
const WIRE_START = 6;
const WIRE_END = 10;
/** So nah (px) an der Ruhelage gilt eine Schicht als gelandet. */
const LANDED = 6;

const placeIn = (width: number, height: number) => openPlace(freeWidth(width), stageFloor(height));

/** Das Modell, in Schichten aufgeklappt, und neben jeder Schicht ihre Entscheidung samt Stand. Es wächst mit jeder angesehenen Entscheidung. */
export function LayerRail({ landscape, step, seen, values, disabled, onStep }: {
  landscape: Landscape; step: Step;
  /** Index der weitesten Entscheidung, die man schon angesehen hat. */
  seen: number;
  values: Record<Step, string>; disabled: boolean; onStep: (step: Step) => void;
}) {
  const { t } = useI18n();
  const { width, height } = useWindowSize();
  const wires = useRef<(SVGPathElement | null)[]>([]);
  const corners = cornerHeights(landscape, placeIn(width, height));
  const tops = labelTops(corners.map((y) => y - TOP - RAIL.top), RAIL.label, RAIL.gap);
  const railLeft = width - sheetWidth(width) - RAIL.width - WIRE_END;

  function draw(edges: LayerEdges) {
    STEPS.forEach(({ layer }, i) => {
      const edge = edges[layer];
      const landed = i <= seen && Math.abs(edge.y - corners[i]) < LANDED;
      const [fromX, fromY, toY] = [edge.x + WIRE_START, edge.y - TOP, RAIL.top + tops[i] + RAIL.label / 2];
      const bend = Math.max(fromX, railLeft - Math.abs(toY - fromY));
      wires.current[i]?.setAttribute("d", landed ? `M${fromX} ${fromY}H${bend}L${railLeft} ${toY}` : "");
    });
  }

  useStage({
    model: landscape,
    x: (w, h) => placeIn(w, h).x, y: (w, h) => placeIn(w, h).y, size: (w, h) => placeIn(w, h).size,
    open: 1, active: STEPS.find(({ id }) => id === step)!.layer, build: seen + 1,
    onFrame: draw,
    onTap: (layer) => layer && !disabled && onStep(STEPS.find((s) => s.layer === layer)!.id),
  });

  return (
    <>
      <svg className="new-wires" aria-hidden="true">
        {STEPS.map(({ id }, i) => <path key={id} ref={(path) => void (wires.current[i] = path)} data-on={id === step ? "" : undefined} />)}
      </svg>
      <nav className="new-layers" aria-label={t("create.decisions")}>
        {STEPS.map(({ id }, i) => (
          <button key={id} type="button" style={{ top: tops[i] }} aria-current={id === step ? "step" : undefined} disabled={disabled} onClick={() => onStep(id)}>
            <span className="min-w-0"><b>{t(`create.step.${id}`)}</b><small className="ell">{values[id]}</small></span>
          </button>
        )).reverse()}
      </nav>
    </>
  );
}
