import { createContext, useContext, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { StageEngine, type LayerEdges, type StageModel, type StageOptions, type StagePose } from "./engine";
import type { StageLight } from "./lights";
import type { Layer } from "./landscapes";

/** Länge in CSS-Pixeln, fest oder aus der Fenstergröße gerechnet (dann folgt sie dem Fenster). */
type Length = number | ((width: number, height: number) => number);

/** Ein Modell an seinem Platz: `x` und `y` sind seine Mitte im Fenster, `size` seine Kantenlänge. */
interface StageView extends StageOptions {
  model: StageModel;
  x: Length;
  y: Length;
  size: Length;
  /** Vorgegebene Drehung im Bogenmaß; von Hand Gedrehtes bleibt stehen, bis sich die Vorgabe ändert. */
  turn?: number;
}

export interface StageSpec extends StageView {
  /** Licht statt des üblichen, etwa das der gewählten Welt. */
  light?: StageLight;
  /** Weitere Modelle neben dem ersten; sie lassen sich nicht anfassen. */
  extra?: { left?: StageView; right?: StageView };
  /** Klick auf die Bühne: die getroffene Schicht oder `null` daneben. */
  onTap?: (layer: Layer | null) => void;
  /** Der Zeiger liegt auf einer anderen Schicht, `null` daneben. */
  onHover?: (layer: Layer | null) => void;
  /**
   * Nach jedem Bild: die rechten Ecken der Schichten, wo das Modell zur Ruhe kommt, ob es schon dort steht (`settled`) und wie viele Schichten liegen.
   * Setzt Stile direkt am Element, nicht über React-Zustand.
   */
  onFrame?: (edges: LayerEdges, settled: boolean, built: number) => void;
}

export const length = (value: Length) => (typeof value === "function" ? value(innerWidth, innerHeight) : value);
const poseOf = ({ x, y, size, turn }: StageView): StagePose => ({ x: length(x), y: length(y), size: length(size), turn });

/** So lange nach dem Klick darf die Seite mit dem Modell noch auf sich warten lassen. */
const DEPARTURE_MS = 600;

/** Vermittelt zwischen den Seiten, die sagen, was zu sehen ist, und der einen Bühne. */
class Director {
  /** Das nächste Modell, wenn es dieses ist, kommt von hier. */
  private departure: { model: StageModel; from: StagePose; until: number } | null = null;
  private engine: StageEngine | null = null;
  private readonly specs = new Map<number, StageSpec>();
  private places = 0;
  private light: StageLight = "day";
  /** Das übliche Licht beim letzten Bild. */
  private lastLight: StageLight = "day";
  private paused = false;
  private queued = false;
  private readonly subscribers = new Set<() => void>();

  attach(engine: StageEngine) {
    this.engine = engine;
    engine.onFrame(this.reportFrame);
    engine.onHover((layer) => this.shown?.onHover?.(layer));
    engine.onAvailability(this.announce);
    this.announce();
    this.update();
  }

  detach() {
    this.engine = null;
  }

  setSurroundings(light: StageLight, paused: boolean) {
    this.light = light;
    this.paused = paused;
    this.update();
  }

  /** Beim Rendern vergeben: Eltern rendern vor ihren Kindern, also gewinnt die innere oder später geöffnete Seite. */
  readonly takePlace = () => ++this.places;

  claim(place: number, spec: StageSpec | null) {
    if (spec) this.specs.set(place, spec);
    else this.specs.delete(place);
    this.update();
  }

  readonly depart = (model: StageModel, from: StagePose) => void (this.departure = { model, from, until: performance.now() + DEPARTURE_MS });

  readonly turn = (by: number) => this.engine?.turn("main", by);

  readonly subscribe = (onChange: () => void) => {
    this.subscribers.add(onChange);
    return () => void this.subscribers.delete(onChange);
  };

  /** Bis die Bühne steht, gilt sie als vorhanden: sonst blitzte ein Ersatzbild auf. */
  readonly isAvailable = () => this.engine?.available ?? true;

  /** Was zu sehen wäre, wenn die Bühne zeichnen könnte. */
  readonly missing = () => (this.isAvailable() ? null : (this.shown ?? null));

  resize() {
    this.engine?.resize();
    this.apply(0);
  }

  private readonly reportFrame = () => {
    const frame = this.engine?.frameOf("main");
    if (frame) this.shown?.onFrame?.(frame.edges, frame.settled, frame.built);
  };

  private readonly announce = () => this.subscribers.forEach((onChange) => onChange());

  private get shown(): StageSpec | undefined {
    return this.specs.get(Math.max(...this.specs.keys()));
  }

  /** Gesammelt nach dem Commit: Beim Seitenwechsel geht die alte Seite, bevor die neue da ist, und das Modell soll dazwischen nicht verschwinden. */
  private update() {
    if (this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      this.apply();
    });
  }

  private apply(ms?: number) {
    const { engine, shown } = this;
    if (!engine) return;
    if (!engine.available) return this.announce();
    // Tag und Nacht schaltet die Oberfläche in einem Bild um, das Modell mit ihr; nur das Licht einer Welt blendet über.
    engine.setLight(shown?.light ?? this.light, this.light === this.lastLight);
    this.lastLight = this.light;
    engine.onTap(shown?.onTap ?? null);
    const views = { main: shown, left: shown?.extra?.left, right: shown?.extra?.right };
    const { departure } = this;
    const from = departure && departure.model === shown?.model && performance.now() < departure.until ? departure.from : undefined;
    if (shown) this.departure = null;
    for (const [key, view] of Object.entries(views)) {
      if (view) engine.show(key, view.model, poseOf(view), { ...view, ms: ms ?? view.ms, from: key === "main" ? from : undefined });
      else engine.show(key, null);
    }
    engine.setPaused(this.paused);
    // Steht das Modell schon, kommt kein weiteres Bild: Die Seite erfährt die Kanten trotzdem.
    this.reportFrame();
  }
}

const StageContext = createContext<Director | null>(null);

function useDirector(): Director {
  const director = useContext(StageContext);
  if (!director) throw new Error("Die Bühne braucht einen StageProvider weiter oben im Baum");
  return director;
}

interface StageProviderProps {
  children: ReactNode;
  /** Farbe des Raums (--room) als Hex-Wert. */
  room: string;
  /** Licht, wenn die Seite keines vorgibt. */
  light?: StageLight;
  /** Kein Bild mehr zeichnen, solange die Grafikkarte dem Spiel gehört; der letzte Stand bleibt stehen. */
  paused?: boolean;
  reducedMotion?: boolean;
}

/**
 * Legt die Bühne als ein Canvas über das ganze Fenster hinter `children`. Es fängt Klicks und Ziehen auf freier Fläche:
 * Was darüber liegt, muss positioniert sein, und durchsichtige Hüllen brauchen `pointer-events: none`.
 */
export function StageProvider({ children, room, light = "day", paused = false, reducedMotion = false }: StageProviderProps) {
  const [director] = useState(() => new Director());
  const [engine, setEngine] = useState<StageEngine | null>(null);
  const host = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    // Je Bühne ein frisches Canvas: Ein freigegebener WebGL-Kontext kommt auf demselben Element nicht zurück.
    const canvas = document.createElement("canvas");
    canvas.style.display = "block";
    host.current!.append(canvas);
    const stage = new StageEngine(canvas);
    director.attach(stage);
    setEngine(stage);
    const onResize = () => director.resize();
    addEventListener("resize", onResize);
    return () => {
      removeEventListener("resize", onResize);
      director.detach();
      stage.dispose();
      canvas.remove();
    };
  }, [director]);

  // Tag und Nacht wechseln mit der Schrift in einem Bild; nur von Raum zu Raum blendet die Farbe über (siehe app/room.ts).
  const colored = useRef<{ engine: StageEngine; light: StageLight } | null>(null);
  useLayoutEffect(() => {
    if (!engine) return;
    engine.setRoom(room, colored.current?.engine === engine && colored.current.light === light);
    colored.current = { engine, light };
  }, [engine, room, light]);
  useLayoutEffect(() => engine?.setReducedMotion(reducedMotion), [engine, reducedMotion]);
  useLayoutEffect(() => director.setSurroundings(light, paused), [director, light, paused]);

  return (
    <StageContext value={director}>
      <div ref={host} aria-hidden style={{ position: "fixed", inset: 0 }} />
      {children}
    </StageContext>
  );
}

/**
 * Sagt, was auf der Bühne zu sehen ist, solange die Komponente eingehängt ist. Haben mehrere etwas zu zeigen, gewinnt die innerste
 * oder zuletzt geöffnete; `null` überlässt die Bühne den anderen. Zeigt niemand etwas, verschwindet das Modell.
 */
export function useStage(spec: StageSpec | null) {
  const director = useDirector();
  const [place] = useState(director.takePlace);
  useLayoutEffect(() => director.claim(place, spec));
  useLayoutEffect(() => () => director.claim(place, null), [director, place]);
}

/** Sagt vor einem Seitenwechsel, wo das Bild des nächsten Modells gerade steht: Von dort kommt es auf die Bühne. */
export const useStageDeparture = () => useDirector().depart;

/** Dreht das Modell um einen Winkel im Bogenmaß weiter, für Tastatur und Knöpfe. */
export const useStageTurn = () => useDirector().turn;

/** Was auf der Bühne stehen sollte, solange sie nicht zeichnen kann, sonst `null`. */
export function useMissingStage(): StageSpec | null {
  const director = useDirector();
  return useSyncExternalStore(director.subscribe, director.missing);
}

/** Falsch, wenn die Bühne nicht zeichnen kann (kein WebGL, Grafiktreiber abgestürzt): Zeit für ein Ersatzbild. */
export function useStageAvailable(): boolean {
  const director = useDirector();
  return useSyncExternalStore(director.subscribe, director.isAvailable);
}
