import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { TOP } from "@/app/Screen";
import { usePlayAction } from "@/components/play/usePlayAction";
import { useMemory } from "@/hooks/useMemory";
import { useI18n } from "@/i18n";
import { Icon } from "@/ui";
import { formatMemory } from "@/lib/format";
import { LOADER_LABELS, type Instance } from "@/lib/types";
import type { LayerEdges } from "@/stage/engine";
import { buildAt } from "@/stage/geometry";
import type { Layer } from "@/stage/landscapes";
import { useStageAvailable } from "@/stage/StageProvider";
import { freeWidth, InstanceStage, stageFloor } from "../InstanceStage";
import { layersOf, type ContentLayer } from "./contentLayers";

/** Breite der Beschriftungen samt Abstand; das Modell steht links davon. */
const LABELS_WIDTH = 188;
/** Abstand zweier Beschriftungen und der Linie zur Beschriftung. */
const LABEL_GAP = 4;
const WIRE_GAP = 10;
/** So weit beginnt die Linie neben der Ecke ihrer Schicht. */
const EDGE_GAP = 6;
/** Niedrige Fenster: Das Modell rückt tiefer unter die Titelleiste und wird kleiner. */
const LOW_FLOOR = 480;

/** Höhe des Namensblocks samt Rand zum Fenster; sein oberes Ende ist der Boden für das Modell. */
function useNameHeight(anchor: React.RefObject<HTMLElement | null>) {
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const name = anchor.current?.closest(".screen")?.querySelector(".who");
    if (!name) return;
    const measure = () => setHeight(innerHeight - name.getBoundingClientRect().top);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(name);
    return () => observer.disconnect();
  }, [anchor]);
  return height;
}

function openedPose(nameHeight: number | null, crashed: boolean) {
  const floor = (h: number) => (nameHeight === null ? stageFloor(h) : h - nameHeight);
  const room = (w: number) => freeWidth(w) - LABELS_WIDTH;
  const high = (h: number) => floor(h) - TOP - (floor(h) < LOW_FLOOR ? 74 : 60);
  return {
    x: (w: number) => 12 + room(w) / 2,
    y: (_w: number, h: number) => TOP + (floor(h) < LOW_FLOOR ? 58 : 38) + high(h) / 2,
    // Die herausgezogene Schicht braucht oben mehr Platz.
    size: (w: number, h: number) => Math.min(room(w) / 0.76, high(h) / (crashed ? 1.2 : 1.12)),
  };
}

function useLayerValues(instance: Instance) {
  const { t } = useI18n();
  const memory = useMemory();
  const count = (kind: Instance["mods"][number]["kind"]) => instance.mods.filter((m) => m.kind === kind).length;
  const [packs, shaders] = [count("resourcepack"), count("shader")];
  const look = [
    packs > 0 && t(packs === 1 ? "build.packs.one" : "build.packs.other", { n: packs }),
    shaders > 0 && t(shaders === 1 ? "build.shaders.one" : "build.shaders.other", { n: shaders }),
  ].filter(Boolean).join(", ");
  return {
    all: instance.mods.length,
    look: look || t("build.packs.none"),
    mods: count("mod"),
    loader: [LOADER_LABELS[instance.loader], instance.loaderVersion].filter(Boolean).join(" "),
    minecraft: t("build.minecraftValue", { version: instance.minecraftVersion, memory: formatMemory(instance.memoryMb ?? memory.value) }),
  };
}

/** Pfeil hoch und runter, Pos1 und Ende wechseln die Schicht. */
function chooseByKey(e: KeyboardEvent<HTMLElement>) {
  const labels = [...e.currentTarget.querySelectorAll("button")];
  const at = labels.indexOf(document.activeElement as HTMLButtonElement);
  const goal = { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: labels.length - 1 }[e.key];
  if (at < 0 || goal === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  const next = labels[(goal + labels.length) % labels.length];
  next.focus();
  next.click();
}

/**
 * Das aufgeklappte Modell und links am Bogen seine Beschriftungen, je Schicht mit einer Linie verbunden. Ein Klick auf eine Schicht
 * des Modells wählt sie, ein zweiter zeigt wieder alles. `fault`: Schicht mit der Absturzursache, sie steht herausgezogen.
 */
export function LayerLabels({ instance, layer, fault, onChange }: {
  instance: Instance; layer: ContentLayer; fault: Layer | null; onChange: (layer: ContentLayer) => void;
}) {
  const { t } = useI18n();
  const nav = useRef<HTMLElement>(null);
  const wires = useRef<SVGSVGElement>(null);
  const nameHeight = useNameHeight(nav);
  const values = useLayerValues(instance);
  const layers = layersOf(instance);
  const drawn = useStageAvailable();
  const build = buildAt(usePlayAction(instance).percent);

  // Läuft je Bild: schreibt Stile und Pfade direkt, statt React neu rendern zu lassen.
  const place = useCallback((edges: LayerEdges) => {
    if (!nav.current || !wires.current) return;
    const [all, ...labels] = nav.current.querySelectorAll("button");
    const { offsetLeft, offsetTop } = nav.current;
    const left = offsetLeft - WIRE_GAP;
    const step = all.offsetHeight + LABEL_GAP;
    const half = all.offsetHeight / 2;
    // Der Name steht über den Beschriftungen: Die letzte endet an ihm, die anderen rücken dafür hoch, soweit Platz ist.
    const floor = innerHeight - TOP - (nameHeight ?? 0) - offsetTop;
    let next = step;
    labels.forEach((label, i) => {
      const edge = edges[label.dataset.block as Layer];
      const from = { x: edge.x + EDGE_GAP, y: edge.y - TOP };
      const lowest = floor - (labels.length - i) * step;
      const top = Math.max(next, Math.min(lowest, from.y - half - offsetTop));
      label.style.top = `${top}px`;
      next = top + step;
      const y = top + half + offsetTop;
      const bend = Math.max(from.x, left - Math.abs(y - from.y));
      // Von oben nach unten: Beim Installieren liegt die unterste Schicht zuerst; was noch fällt, bekommt keine Linie.
      const landed = build >= labels.length - i;
      wires.current!.children[i]?.setAttribute("d", landed ? `M${from.x} ${from.y}H${bend}L${left} ${y}` : "");
    });
  }, [nameHeight, build]);

  function onTap(block: Layer | null) {
    const hit = block && layers.find((l) => l.block === block);
    if (hit) onChange(hit === layer ? layers[0] : hit);
  }

  return (
    <div className="content-layers">
      <InstanceStage instance={instance} open={1} active={layer.block} fault={fault} {...openedPose(nameHeight, !!fault)} onTap={onTap} onFrame={place} />
      {drawn && (
        <svg ref={wires} aria-hidden="true">
          {layers.slice(1).map((l) => <path key={l.block} data-on={l === layer ? "" : undefined} />)}
        </svg>
      )}
      <nav ref={nav} aria-label={t("build.layers")} onKeyDown={chooseByKey}>
        {layers.map((l, i) => (
          <button
            key={l.label} type="button" data-block={l.block} aria-current={l === layer ? "true" : undefined} tabIndex={l === layer ? 0 : -1}
            style={{ "--i": i } as CSSProperties} onClick={() => onChange(l)}
          >
            <span><b>{t(l.label)}</b><small>{values[l.id ?? "all"]}</small></span>
            {fault && fault === l.block && <span className="flag" data-tone="bad" role="img" aria-label={t("build.layer.crashed")}><Icon name="error" size={18} /></span>}
          </button>
        ))}
      </nav>
    </div>
  );
}
