import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { TOP } from "@/app/Screen";
import { usePlayAction } from "@/components/play/usePlayAction";
import { useCurrentUpdates } from "@/hooks/useContent";
import { useMemory } from "@/hooks/useMemory";
import { useI18n } from "@/i18n";
import { Icon } from "@/ui";
import { isMoving } from "@/lib/dom";
import { formatMemory, updatesLabel } from "@/lib/format";
import { LOADER_LABELS, type Instance } from "@/lib/types";
import type { LayerEdges } from "@/stage/engine";
import type { Layer } from "@/stage/landscapes";
import { LAYERS } from "@/stage/model";
import { useStageAvailable } from "@/stage/StageProvider";
import { freeWidth, InstanceStage, stageFloor } from "../InstanceStage";
import { layersOf, type ContentLayer } from "./contentLayers";

/** Abstand der Beschriftungen zum Modell links davon. */
const LABELS_GAP = 24;
/** Abstand zweier Beschriftungen und der Linie zur Beschriftung. */
const LABEL_GAP = 4;
const WIRE_GAP = 10;
/** So weit beginnt die Linie neben der Ecke ihrer Schicht. */
const EDGE_GAP = 6;
/** Kürzer wäre eine Linie nur noch ein Punkt zwischen Modell und Beschriftung: Dann stehen alle ohne da, statt nur manche. */
const SHORTEST_WIRE = 16;
/** Niedrige Fenster: Das Modell rückt tiefer unter die Titelleiste und wird kleiner. */
const LOW_FLOOR = 480;

/** Was neben dem Bogen schon belegt ist: die Höhe des Namensblocks samt Rand zum Fenster (sein oberes Ende ist der Boden für das Modell) und die Breite der Beschriftungen. */
interface Taken {
  name: number | null;
  labels: number;
}

function useTaken(nav: React.RefObject<HTMLElement | null>): Taken {
  const [taken, setTaken] = useState<Taken>({ name: null, labels: 0 });
  useLayoutEffect(() => {
    const labels = nav.current;
    const name = labels?.closest(".screen")?.querySelector(".who");
    if (!labels || !name) return;
    const measure = () => {
      const next = { name: innerHeight - name.getBoundingClientRect().top, labels: labels.offsetWidth };
      setTaken((last) => (last.name === next.name && last.labels === next.labels ? last : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(name);
    observer.observe(labels);
    return () => observer.disconnect();
  }, [nav]);
  return taken;
}

function openedPose({ name, labels }: Taken, crashed: boolean) {
  const floor = (h: number) => (name === null ? stageFloor(h) : h - name);
  const room = (w: number) => freeWidth(w) - labels - LABELS_GAP;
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
  const [mods, packs, shaders] = [count("mod"), count("resourcepack"), count("shader")];
  const pending = useCurrentUpdates(instance, false);
  const updates = instance.mods.filter((m) => m.kind === "mod" && pending.has(m.id)).length;
  const look = [
    packs > 0 && t(packs === 1 ? "build.packs.one" : "build.packs.other", { n: packs }),
    shaders > 0 && t(shaders === 1 ? "build.shaders.one" : "build.shaders.other", { n: shaders }),
  ].filter(Boolean).join(", ");
  return {
    all: instance.mods.length,
    look: look || t("build.packs.none"),
    mods: updates === 0 ? mods : `${mods}, ${updatesLabel(updates)}`,
    loader: [LOADER_LABELS[instance.loader], instance.loaderVersion].filter(Boolean).join(" "),
    minecraft: t("build.minecraftValue", { version: instance.minecraftVersion, memory: formatMemory(instance.memoryMb ?? memory.value) }),
  };
}

/** Liegt die Schicht schon? Beim Installieren kommt die unterste zuerst. */
const stands = (block: Layer, build: number) => build > LAYERS.indexOf(block);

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
 * des Modells wählt sie, ein zweiter zeigt wieder alles. Zeigt man auf eine Beschriftung, hebt sich ihre Schicht ab, und umgekehrt.
 * `fault`: Schicht mit der Absturzursache, sie steht herausgezogen; `warned`: Schichten, in denen etwas nicht passt;
 * `hint`: Schicht der Zeile, auf die in der Liste gezeigt wird.
 */
export function LayerLabels({ instance, layer, fault, warned, hint = null, onChange }: {
  instance: Instance; layer: ContentLayer; fault: Layer | null; warned: Set<Layer>; hint?: Layer | null; onChange: (layer: ContentLayer) => void;
}) {
  const { t } = useI18n();
  const nav = useRef<HTMLElement>(null);
  const wires = useRef<SVGSVGElement>(null);
  const taken = useTaken(nav);
  const [pointed, setPointed] = useState<Layer | null>(null);
  const values = useLayerValues(instance);
  const layers = layersOf(instance);
  const drawn = useStageAvailable();
  const { build } = usePlayAction(instance);

  // Läuft je Bild: schreibt Stile und Pfade direkt, statt React neu rendern zu lassen.
  const place = useCallback((edges: LayerEdges, settled: boolean) => {
    if (!nav.current || !wires.current) return;
    // Unterwegs liefe das Modell quer durch die Linien.
    wires.current.toggleAttribute("data-settled", settled);
    const [all, ...labels] = nav.current.querySelectorAll("button");
    const { offsetLeft, offsetTop } = nav.current;
    const left = offsetLeft - WIRE_GAP;
    const step = all.offsetHeight + LABEL_GAP;
    const half = all.offsetHeight / 2;
    // Der Name steht über den Beschriftungen: Die letzte endet an ihm, die anderen rücken dafür hoch, soweit Platz ist.
    const floor = innerHeight - TOP - (taken.name ?? 0) - offsetTop;
    const startOf = (label: HTMLElement) => edges[label.dataset.block as Layer].x + EDGE_GAP;
    const wired = labels.every((label) => left - startOf(label) >= SHORTEST_WIRE);
    let next = step;
    labels.forEach((label, i) => {
      const edge = edges[label.dataset.block as Layer];
      const from = { x: startOf(label), y: edge.y - TOP };
      const lowest = floor - (labels.length - i) * step;
      const top = Math.max(next, Math.min(lowest, from.y - half - offsetTop));
      label.style.top = `${top}px`;
      next = top + step;
      const y = top + half + offsetTop;
      const bend = Math.max(from.x, left - Math.abs(y - from.y));
      wires.current!.children[i]?.setAttribute("d", wired && stands(label.dataset.block as Layer, build) ? `M${from.x} ${from.y}H${bend}L${left} ${y}` : "");
    });
  }, [taken, build]);

  function onTap(block: Layer | null) {
    const hit = block && layers.find((l) => l.block === block);
    if (hit) onChange(hit === layer ? layers[0] : hit);
  }

  return (
    <div className="content-layers">
      <InstanceStage instance={instance} open={1} active={layer.block} hint={pointed ?? hint} fault={fault} {...openedPose(taken, !!fault)} onTap={onTap} onHover={setPointed} onFrame={place} />
      {drawn && (
        <svg ref={wires} aria-hidden="true">
          {layers.slice(1).map((l) => <path key={l.block} data-on={l === layer || l.block === pointed ? "" : undefined} />)}
        </svg>
      )}
      <nav ref={nav} aria-label={t("build.layers")} onKeyDown={chooseByKey}>
        {layers.map((l, i) => (
          <button
            key={l.label} type="button" data-block={l.block} aria-current={l === layer ? "true" : undefined} data-pointed={l.block && l.block === pointed ? "" : undefined} data-missing={l.block && !stands(l.block, build) ? "" : undefined} tabIndex={l === layer ? 0 : -1}
            style={{ "--i": i } as CSSProperties} onClick={() => onChange(l)} onPointerMove={(e) => isMoving(e) && setPointed(l.block)} onPointerLeave={() => setPointed(null)}
          >
            <span><b>{t(l.label)}</b><small>{values[l.id ?? "all"]}</small></span>
            {l.block && fault === l.block ? <span className="flag" data-tone="bad" role="img" aria-label={t("build.layer.crashed")}><Icon name="error" size={18} /></span>
              : l.block && warned.has(l.block) && <span className="flag" data-tone="warn" role="img" aria-label={t("build.layer.warned")}><Icon name="warn" size={18} /></span>}
          </button>
        ))}
      </nav>
    </div>
  );
}
