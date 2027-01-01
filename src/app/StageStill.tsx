import { useSyncExternalStore } from "react";
import { Thumb } from "@/components/Thumb";
import { length, useMissingStage } from "@/stage/StageProvider";

const onResize = (change: () => void) => {
  addEventListener("resize", change);
  return () => removeEventListener("resize", change);
};

/** Das Bild der Landschaft an der Stelle des Modells, wenn die Bühne nicht zeichnen kann. Figuren haben ihr eigenes (`FigureShot`). */
export function StageStill() {
  useSyncExternalStore(onResize, () => `${innerWidth}x${innerHeight}`);
  const stage = useMissingStage();
  if (typeof stage?.model !== "string") return null;
  const size = length(stage.size);
  return (
    <div aria-hidden className="pointer-events-none fixed" style={{ left: length(stage.x) - size / 2, top: length(stage.y) - size / 2, width: size, height: size }}>
      <Thumb landscape={stage.model} className="size-full" />
    </div>
  );
}
