import { useEffect, useRef, useState } from "react";
import { useStageAvailable, useStageTurn } from "@/stage/StageProvider";
import { capeFacing } from "./skinLooks";

/**
 * Wohin die Figur schaut: `facing` ist die Vorgabe an die Bühne (oder an das Ersatzbild), `turn` dreht von Hand weiter,
 * `showCape` wendet sie nach der Wahl eines Umhangs.
 */
export function useFigureFacing() {
  const [facing, setFacing] = useState(0);
  const byHand = useRef(false);
  const turnStage = useStageTurn();
  const onStage = useStageAvailable();

  // Gezogen wird in der Bühne selbst; die Seite erfährt davon nur durch den Zeiger auf ihrer Fläche.
  useEffect(() => {
    const drag = ({ buttons, target }: PointerEvent) => {
      if (buttons && target instanceof HTMLCanvasElement) byHand.current = true;
    };
    addEventListener("pointermove", drag);
    return () => removeEventListener("pointermove", drag);
  }, []);

  function turn(by: number) {
    if (!onStage) return setFacing((current) => current + by);
    byHand.current = true;
    turnStage(by);
  }
  function showCape(worn: boolean) {
    const turned = byHand.current;
    byHand.current = false;
    setFacing((current) => capeFacing(current, worn, turned));
  }
  return { facing, turn, showCape, onStage };
}
