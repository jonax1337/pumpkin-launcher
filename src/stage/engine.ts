import {
  Color, DirectionalLight, HemisphereLight, Mesh, OrthographicCamera, PCFShadowMap, PlaneGeometry, PointLight, Raycaster, Scene, ShadowMaterial, Vector2, Vector3,
  WebGLRenderer, type Group,
} from "three";
import { figureBlocks, plinthBlocks } from "./figure";
import { CAMERA, CENTER, FIGURE_SCALE, HALF, LANDSCAPE_CENTER, LANDSCAPE_SCALE, LIFT, LOOK_HEIGHT, SCENE_MS } from "./geometry";
import { FLOATING, landscapeShape, type Landscape, type Layer } from "./landscapes";
import { LIGHTS, type LightSpec, type StageLight } from "./lights";
import { buildModel, disposeModel, LAMPS, LAYERS, type Model } from "./model";

/*
 * Zeichnet die Modelle live. Ein Canvas füllt das Fenster; jedes Modell bekommt darin seinen eigenen Ausschnitt, so können
 * mehrere nebeneinander stehen. Gezeichnet wird nur, solange sich etwas bewegt oder geändert hat.
 */

/** Spielfigur; `id` steht für das ganze Aussehen (Skin und Umhang), denn unter ihr wird das fertige Modell gemerkt. */
interface FigureModel {
  skin: ImageData;
  slim: boolean;
  cape?: ImageData;
  id: string;
}
export type StageModel = Landscape | FigureModel;

/** Mitte und Kantenlänge des Modells in CSS-Pixeln; `turn` ist die Drehung im Bogenmaß, ohne Angabe bleibt sie, wie sie ist. */
export interface StagePose {
  x: number;
  y: number;
  size: number;
  turn?: number;
}

export interface StageOptions {
  /** 0 = geschlossen, 1 = in Schichten aufgeklappt. */
  open?: number;
  /** Nur diese Schicht behält ihre Farbe. */
  active?: Layer | null;
  /** Auf diese Schicht zeigt gerade jemand; die anderen treten ein wenig zurück. */
  hint?: Layer | null;
  /** Diese Schicht ist herausgezogen. */
  fault?: Layer | null;
  /** Fertige Schichten, 0 bis 4, auch dazwischen. */
  build?: number;
  /** Dauer aller Bewegungen statt der üblichen. */
  ms?: number;
  /** Ein Modell wandert nur innerhalb einer Szene. In einer anderen steht es sofort an seinem Ort, statt quer durch die Seite zu fliegen. */
  scene?: string;
  /** Kommt das Modell neu auf die Bühne, dann von hier und noch geschlossen: Dort stand eben sein Bild. */
  from?: StagePose;
}

/** Fensterposition der rechten Ecke jeder Schicht, dort, wo das Modell zur Ruhe kommt: Beschriftungen stehen so vom ersten Bild an still. */
export type LayerEdges = Record<Layer, { x: number; y: number }>;
/** `settled`: Das Modell steht schon an diesen Ecken. `built`: So viele Schichten liegen schon. */
interface StageFrame {
  edges: LayerEdges;
  settled: boolean;
  built: number;
}

const FADE_MS = 160;
const LIGHT_MS = 500;
const SETTLE_MS = 260;

/** Weg der herausgezogenen Schicht und Fallhöhe einer Schicht beim Aufbau. */
const PULL = new Vector3(2.2, 0, -2.2);
const DROP = 5;
/** So flach (Anteil ihrer Höhe) gilt eine zusammenklappende Schicht als weg. */
const FOLDED = 0.06;
/** Mit diesem Anteil seiner Größe kommt ein Modell auf die Bühne. */
const ENTER = 0.94;
/** Der Ausschnitt ist größer als das Modell, damit weder offene Schichten noch der Schatten abgeschnitten werden. */
const REACH = 2.4;
/** Darunter (CSS-Pixel) gilt ein Modell als verschwunden. */
const MIN_SIZE = 2;
/** So weit (CSS-Pixel) darf sich der Zeiger bei einem Klick bewegen, und so weit dreht ein Pixel. */
const TAP_SLOP = 4;
const TURN_PER_PIXEL = 0.01;
const QUARTER = Math.PI / 2;
const UP = new Vector3(0, 1, 0);

/** Blockkanten brauchen mindestens doppelte Auflösung; mehr Punkte als ein 4K-Bild bremsen schwache Grafikchips. */
const MIN_PIXEL_RATIO = 2;
const MAX_PIXEL_RATIO = 3;
const MAX_PIXELS = 3840 * 2160;
/** So viele Modelle bleiben auf der Grafikkarte. */
const MAX_MODELS = 14;

interface LightSetting {
  sky: Color;
  ground: Color;
  ambient: number;
  sun: Color;
  power: number;
  from: Vector3;
  shadow: number;
  lamps: number;
}
const settingOf = ({ sky, ground, sun, from, ...rest }: LightSpec): LightSetting => ({ ...rest, sky: new Color(sky), ground: new Color(ground), sun: new Color(sun), from: new Vector3(...from) });
const SETTINGS: Record<StageLight, LightSetting> = { day: settingOf(LIGHTS.day), evening: settingOf(LIGHTS.evening), night: settingOf(LIGHTS.night) };

type Value = "x" | "y" | "size" | "turn" | "open" | "build" | `fade-${Layer}` | `pull-${Layer}`;
type Values = Record<Value, number>;
/** Solange sich davon etwas bewegt, stehen die Schichten noch nicht an ihren Ecken. */
const PLACING: Value[] = ["x", "y", "size", "open", "pull-low", "pull-mid", "pull-top", "pull-things"];
interface Move {
  from: number;
  to: number;
  start: number;
  ms: number;
}
/** Ein Platz auf der Bühne: was dort steht, wie es gerade aussieht und wohin es sich bewegt. */
interface Actor {
  what: StageModel;
  model: Model;
  active: Layer | null;
  hint: Layer | null;
  scene?: string;
  askedTurn?: number;
  now: Values;
  goal: Values;
  moves: Map<Value, Move>;
}

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const mix = (from: number, to: number, t: number) => from + (to - from) * t;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

const isLandscape = (what: StageModel): what is Landscape => typeof what === "string";
const modelId = (what: StageModel) => (isLandscape(what) ? what : `figure:${what.slim ? "slim" : "classic"}:${what.id}`);

/** Setzt Werte sofort, eine laufende Bewegung dorthin entfällt. */
function put(actor: Actor, values: Partial<Values>) {
  for (const key of Object.keys(values) as Value[]) {
    actor.moves.delete(key);
    actor.now[key] = actor.goal[key] = values[key]!;
  }
}

/** Rückt alle Bewegungen auf den Zeitpunkt vor; `true`, solange welche laufen. */
function advance({ moves, now }: Actor, time: number): boolean {
  for (const [key, move] of moves) {
    const t = move.ms > 0 ? clamp01((time - move.start) / move.ms) : 1;
    now[key] = mix(move.from, move.to, easeOut(t));
    if (t === 1) moves.delete(key);
  }
  return moves.size > 0;
}

/** Stellt Schichten und Drehung eines Modells auf den Stand seines Platzes. */
function arrange({ model: { root, layers }, now, goal }: Actor) {
  root.rotation.y = now.turn;
  // Aufgebaut fallen Schichten von oben; abgebaut klappen sie auf ihren Grund zusammen, statt über die Seite zu fliegen.
  const folding = goal.build < now.build;
  LAYERS.forEach((name, i) => {
    const layer = layers[name];
    const landed = landedPart(now.build, i);
    // Der Schatten eines Nachbarn, der angehoben oder noch nicht gelandet ist, stünde sonst als Fleck auf der Schicht.
    const bare = i + 1 < LAYERS.length ? 1 - landedPart(now.build, i + 1) : 0;
    layer.open.value = Math.max(now.open, 1 - landed, bare);
    layer.fade.value = now[`fade-${name}`];
    // Zusammengeklappt bliebe die Schicht sonst noch lange als bunte Fläche liegen.
    layer.group.visible = landed > (folding ? FOLDED : 0);
    layer.group.scale.y = folding && landed > 0 ? landed : 1;
    layer.group.position.set(0, LIFT[name] * now.open + (1 - landed) * (folding ? layer.base : DROP), 0).addScaledVector(PULL, now[`pull-${name}`]);
  });
}

/** Wie weit die Schicht `index` beim Aufbau schon gelandet ist. */
const landedPart = (build: number, index: number) => clamp01(build - index);

/** `null`, wo es kein WebGL 2 gibt: dann bleibt die Bühne leer. */
function createRenderer(canvas: HTMLCanvasElement): WebGLRenderer | null {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
  if (!context) return null;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  renderer.autoClear = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  return renderer;
}

export class StageEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer | null;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-HALF * REACH, HALF * REACH, HALF * REACH, -HALF * REACH, 1, 220);
  private readonly sky = new HemisphereLight();
  private readonly sun = new DirectionalLight();
  private readonly ground = new Mesh(new PlaneGeometry(64, 64).rotateX(-Math.PI / 2), new ShadowMaterial());
  private readonly lamps = Array.from({ length: LAMPS }, () => new PointLight("#ffb84d", 0, 10, 1.6));
  private readonly room = { value: new Color("#ffffff") };
  private roomBlend = { from: new Color(), to: new Color(), start: -Infinity };

  private readonly actors = new Map<string, Actor>();
  /** In Reihenfolge der letzten Benutzung: vorn das am längsten ungenutzte. */
  private readonly models = new Map<string, Model>();
  /** So viele Modelle zeigt das letzte Bild. */
  private drawn = 0;
  private standing: Group | null = null;
  private light: { name: StageLight; from: LightSetting; to: LightSetting; start: number } = { name: "day", from: SETTINGS.day, to: SETTINGS.day, start: -Infinity };
  /** Werte zwischen zwei Lichtern, die erst zusammen mit dem Modell gelten. */
  private lampPower = 0;
  private shadowOpacity = 0;

  private readonly listeners = new AbortController();
  private frameCallback: () => void = () => {};
  private tapCallback: ((layer: Layer | null) => void) | null = null;
  private hoverCallback: (layer: Layer | null) => void = () => {};
  private hovered: Layer | null = null;
  private availabilityCallback: () => void = () => {};

  private queued = 0;
  /** Es gibt etwas zu zeichnen, das noch nicht zu sehen ist. */
  private stale = false;
  private fitted = false;
  private lost = false;
  private paused = false;
  private reducedMotion = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    // Ohne Modell soll das Canvas weder Klicks fangen noch zusammengesetzt werden.
    canvas.style.visibility = "hidden";
    this.renderer = createRenderer(canvas);
    if (!this.renderer) return;

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -30, right: 30, top: 42, bottom: -30, near: 1, far: 110 });
    this.sun.shadow.radius = 4;
    this.sun.shadow.normalBias = 0.04;
    this.ground.receiveShadow = true;
    this.scene.add(this.sky, this.sun, this.ground, ...this.lamps);

    const { signal } = this.listeners;
    canvas.addEventListener("pointerdown", this.grab, { signal });
    canvas.addEventListener("pointermove", this.hover, { signal });
    canvas.addEventListener("pointerleave", () => this.pointAt(null), { signal });
    // Nach dem Renderer angemeldet: three hat seinen Zustand dann schon erneuert.
    canvas.addEventListener("webglcontextlost", this.onLost, { signal });
    canvas.addEventListener("webglcontextrestored", this.onRestored, { signal });
    document.addEventListener("visibilitychange", this.schedule, { signal });
  }

  /** Kann die Bühne zeichnen? Falsch ohne WebGL und solange der Grafiktreiber den Kontext entzogen hat. */
  get available(): boolean {
    return this.renderer !== null && !this.lost;
  }

  dispose() {
    this.listeners.abort();
    cancelAnimationFrame(this.queued);
    this.releaseGpu();
    this.models.clear();
    this.actors.clear();
    this.renderer?.dispose();
    // Browser erlauben nur wenige Kontexte; ohne das bliebe dieser bis zur Speicherbereinigung bestehen.
    this.renderer?.forceContextLoss();
  }

  /** Nach jedem gezeichneten Bild, noch im selben Schritt; `frameOf` sagt, was darauf steht. */
  onFrame(callback: () => void) {
    this.frameCallback = callback;
  }

  /** Klick auf das Modell `main`, `null` daneben; ohne `callback` lädt der Zeiger nur zum Drehen ein. */
  onTap(callback: ((layer: Layer | null) => void) | null) {
    this.tapCallback = callback;
  }

  /** Der Zeiger liegt auf einer anderen Schicht von `main`, `null` daneben. */
  onHover(callback: (layer: Layer | null) => void) {
    this.hoverCallback = callback;
  }

  /** `available` hat sich geändert. */
  onAvailability(callback: () => void) {
    this.availabilityCallback = callback;
  }

  /** Wo die Schichten eines Modells stehen werden und ob sie es schon tun; `undefined`, wenn es keins gibt. */
  frameOf(key: string): StageFrame | undefined {
    const actor = this.actors.get(key);
    if (!actor || actor.goal.size < MIN_SIZE) return undefined;
    return { edges: this.edgesOf(actor), settled: !PLACING.some((value) => actor.moves.has(value)), built: Math.floor(actor.now.build) };
  }

  /** Farbe des Raums hinter dem Modell; `smooth` blendet im Takt der Oberfläche über. */
  setRoom(color: string, smooth: boolean) {
    this.roomBlend = { from: this.room.value.clone(), to: new Color(color), start: smooth ? performance.now() : -Infinity };
    this.request();
  }

  /** `smooth`: Das Licht blendet über. Beim ersten Bild steht es immer sofort, sonst blitzte nachts der Tag auf. */
  setLight(name: StageLight, smooth: boolean) {
    if (this.light.name === name) return;
    const start = smooth && this.drawn > 0 ? performance.now() : -Infinity;
    this.light = { name, from: this.light.to, to: SETTINGS[name], start };
    for (const actor of this.actors.values()) this.tween(actor, this.fades(actor), FADE_MS);
    this.request();
  }

  /**
   * Zeigt ein Modell am Platz `key` (`main` lässt sich drehen und anklicken) oder blendet ihn mit `null` aus.
   * Dasselbe Modell wandert weich an seinen neuen Ort. Was neu auf die Bühne kommt, steht sofort fertig da und wächst nur ein wenig;
   * was geht, ist mit seiner Seite weg.
   */
  show(key: string, what: StageModel | null, pose?: StagePose, { open = 0, active = null, hint = null, fault = null, build = LAYERS.length, ms = SCENE_MS, scene, from }: StageOptions = {}) {
    if (!this.renderer) return;
    let actor = this.actors.get(key);
    if (!what || !pose) {
      if (!actor) return;
      put(actor, { size: 0 });
      this.request();
      return;
    }
    const { x, y, size, turn } = pose;
    const model = this.modelOf(what);
    const layers = { open, build, ...pulls(fault) };
    if (!actor) {
      const start = { x, y, size: 0, turn: turn ?? 0, ...layers, ...this.fades({ active, hint }) };
      actor = { what, model, active, hint, scene, askedTurn: turn, now: start, goal: { ...start }, moves: new Map() };
      this.actors.set(key, actor);
    }
    const absent = actor.now.size < MIN_SIZE;
    // Nur eine neue Vorgabe dreht: sonst nähme jedes Neuzeichnen der Seite zurück, was der Nutzer gedreht hat.
    const newTurn = turn !== actor.askedTurn ? turn : undefined;
    if (absent || actor.model !== model || actor.scene !== scene) {
      // Eine Figur wechselt nur die Kleider, sie kommt nicht neu herein.
      const start = absent || isLandscape(what) ? size * ENTER : size;
      put(actor, { x, y, size: start, ...layers, ...this.fades({ active, hint }) });
      // Eine Figur, die sich gerade dreht, dreht sich mit neuen Kleidern weiter.
      if (absent || turn === undefined) put(actor, { turn: turn ?? 0 });
      if (absent && from) put(actor, { ...from, open: 0, ...pulls(null) });
      this.request();
    }
    Object.assign(actor, { what, model, active, hint, scene, askedTurn: turn });
    if (newTurn !== undefined) this.tween(actor, { turn: newTurn }, ms);
    this.tween(actor, { x, y, size, ...layers }, ms);
    this.tween(actor, this.fades(actor), Math.min(ms, FADE_MS));
    this.dropUnusedModels();
  }

  /** Dreht um `by` (Bogenmaß) weiter. */
  turn(key: string, by: number) {
    const actor = this.actors.get(key);
    if (actor) this.tween(actor, { turn: actor.goal.turn + by }, SCENE_MS);
  }

  /** Schicht unter einem Punkt des Fensters. */
  layerAt(key: string, x: number, y: number): Layer | null {
    const actor = this.actors.get(key);
    if (!actor || actor.now.size < MIN_SIZE) return null;
    arrange(actor);
    this.aim(actor.now.open);
    actor.model.root.updateMatrixWorld(true);
    const half = (actor.now.size * REACH) / 2;
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2((x - actor.now.x) / half, (actor.now.y - y) / half), this.camera);
    const { layers } = actor.model;
    const [hit] = ray.intersectObjects(LAYERS.map((name) => layers[name].group).filter((group) => group.visible));
    return LAYERS.find((name) => layers[name].group === hit?.object.parent) ?? null;
  }

  /** Pausiert wird nicht gezeichnet. Vorher springt alles für ein letztes Bild ans Ziel, damit keine halbe Bewegung stehen bleibt. */
  setPaused(paused: boolean) {
    if (this.paused === paused) return;
    if (paused && this.stale && this.available && !document.hidden) this.drawSettled();
    this.paused = paused;
    this.schedule();
  }

  setReducedMotion(reduced: boolean) {
    this.reducedMotion = reduced;
  }

  /** Das Fenster hat eine neue Größe oder Pixeldichte. */
  resize() {
    this.fitted = false;
    this.request();
  }

  // ---------- Modelle ----------

  private modelOf(what: StageModel): Model {
    const id = modelId(what);
    const model = this.models.get(id) ?? this.build(what);
    this.models.delete(id);
    this.models.set(id, model);
    return model;
  }

  private build(what: StageModel): Model {
    if (isLandscape(what)) return buildModel(landscapeShape(what), this.room, { scale: LANDSCAPE_SCALE, center: LANDSCAPE_CENTER });
    const blocks = [...plinthBlocks(), ...figureBlocks(what.skin, what.slim, what.cape)];
    return buildModel({ blocks }, this.room, { scale: FIGURE_SCALE, center: CENTER });
  }

  private dropUnusedModels() {
    const used = new Set(Array.from(this.actors.values(), (actor) => actor.model));
    for (const [id, model] of this.models) {
      if (this.models.size <= MAX_MODELS) return;
      if (used.has(model)) continue;
      disposeModel(model);
      this.models.delete(id);
    }
  }

  /** Wie weit die Schichten neben der aktiven oder der gezeigten in den Raum zurücktreten. */
  private fades({ active, hint }: Pick<Actor, "active" | "hint">) {
    const beside = active ? (this.light.name === "night" ? 0.66 : 0.5) : hint ? 0.3 : 0;
    const fade = (layer: Layer) => (layer === active || layer === hint ? 0 : beside);
    return { "fade-low": fade("low"), "fade-mid": fade("mid"), "fade-top": fade("top"), "fade-things": fade("things") };
  }

  // ---------- Bewegung ----------

  private tween(actor: Actor, values: Partial<Values>, ms: number) {
    for (const key of Object.keys(values) as Value[]) {
      const to = values[key]!;
      if (actor.goal[key] === to) continue;
      actor.goal[key] = to;
      actor.moves.set(key, { from: actor.now[key], to, start: performance.now(), ms: this.reducedMotion ? 0 : ms });
      this.request();
    }
  }

  /** Ziehen dreht `main`; eine Landschaft rastet danach auf der nächsten Vierteldrehung ein, eine Figur bleibt stehen. */
  private readonly grab = (down: PointerEvent) => {
    const actor = this.actors.get("main");
    if (!actor || down.button !== 0) return;
    const { canvas } = this;
    const from = actor.now.turn;
    let moved = 0;
    this.pointAt(null);
    canvas.style.cursor = "grabbing";
    canvas.setPointerCapture(down.pointerId);
    const drag = new AbortController();
    const { signal } = drag;
    canvas.addEventListener(
      "pointermove",
      (event) => {
        moved = event.clientX - down.clientX;
        put(actor, { turn: from + moved * TURN_PER_PIXEL });
        this.request();
      },
      { signal },
    );
    const release = (event: PointerEvent) => {
      drag.abort();
      canvas.style.cursor = "";
      if (Math.abs(moved) >= TAP_SLOP) {
        if (isLandscape(actor.what)) this.tween(actor, { turn: Math.round(actor.now.turn / QUARTER) * QUARTER }, SETTLE_MS);
      } else if (event.type === "pointerup") {
        this.tapCallback?.(this.layerAt("main", down.clientX, down.clientY));
      }
    };
    canvas.addEventListener("pointerup", release, { signal });
    canvas.addEventListener("pointercancel", release, { signal });
  };

  private readonly hover = ({ buttons, clientX, clientY }: PointerEvent) => {
    if (buttons === 0) this.pointAt(this.layerAt("main", clientX, clientY));
  };

  private pointAt(layer: Layer | null) {
    this.canvas.style.cursor = layer ? (this.tapCallback ? "pointer" : "grab") : "";
    if (layer === this.hovered) return;
    this.hovered = layer;
    this.hoverCallback(layer);
  }

  // ---------- Zeichnen ----------

  private request() {
    this.stale = true;
    this.schedule();
  }

  /** Bestellt ein Bild, wenn es etwas zu zeichnen gibt und gezeichnet werden darf. */
  private readonly schedule = () => {
    if (this.queued || !this.stale || !this.mayDraw()) return;
    this.queued = requestAnimationFrame((time) => {
      this.queued = 0;
      if (this.mayDraw()) this.draw(time);
    });
  };

  private mayDraw() {
    return this.available && !this.paused && !document.hidden;
  }

  private readonly onLost = () => {
    this.lost = true;
    // Alles gehört noch dem alten Kontext; freigegeben lädt es der neue beim nächsten Bild frisch hoch.
    this.releaseGpu();
    this.canvas.style.visibility = "hidden";
    this.availabilityCallback();
  };

  /** Gibt allen Speicher auf der Grafikkarte frei; die Modelle selbst bleiben benutzbar. */
  private releaseGpu() {
    this.models.forEach(disposeModel);
    this.standing = null;
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.sun.dispose();
  }

  private readonly onRestored = () => {
    this.lost = false;
    // Der Inhalt ist weg: auch in der Pause braucht es ein Bild, damit wieder etwas dasteht.
    if (this.paused && !document.hidden) this.drawSettled();
    else this.request();
    this.availabilityCallback();
  };

  private drawSettled() {
    for (const { moves } of this.actors.values()) for (const move of moves.values()) move.ms = 0;
    this.light.start = this.roomBlend.start = -Infinity;
    this.draw(performance.now());
  }

  private draw(time: number) {
    const renderer = this.renderer!;
    this.stale = false;
    if (!this.fitted) this.fit(renderer);
    const blending = [this.blendLight(time), this.blendRoom(time)];
    let moving = blending.includes(true);
    // Bis zum ersten Modell (auch nach einem Kontextverlust) löschte three sonst mit deckendem Schwarz.
    renderer.setClearAlpha(0);
    renderer.clear();
    this.drawn = 0;
    for (const actor of this.actors.values()) {
      if (advance(actor, time)) moving = true;
      if (actor.now.size < MIN_SIZE) continue;
      this.drawActor(renderer, actor);
      this.drawn++;
    }
    this.canvas.style.visibility = this.drawn > 0 ? "" : "hidden";
    if (moving) this.request();
    this.frameCallback();
  }

  /** Größe und Auflösung ändern sich erst mit dem nächsten Bild: ein neu bemessenes Canvas ist leer. */
  private fit(renderer: WebGLRenderer) {
    const [width, height] = [Math.max(1, innerWidth), Math.max(1, innerHeight)];
    const ratio = Math.min(Math.max(devicePixelRatio, MIN_PIXEL_RATIO), MAX_PIXEL_RATIO, Math.sqrt(MAX_PIXELS / (width * height)));
    renderer.setDrawingBufferSize(width, height, ratio);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.fitted = true;
  }

  private blendLight(time: number): boolean {
    const { from, to, start } = this.light;
    const t = this.reducedMotion ? 1 : clamp01((time - start) / LIGHT_MS);
    this.sky.color.lerpColors(from.sky, to.sky, t);
    this.sky.groundColor.lerpColors(from.ground, to.ground, t);
    this.sky.intensity = mix(from.ambient, to.ambient, t);
    this.sun.color.lerpColors(from.sun, to.sun, t);
    this.sun.intensity = mix(from.power, to.power, t);
    this.sun.position.lerpVectors(from.from, to.from, t);
    this.shadowOpacity = mix(from.shadow, to.shadow, t);
    this.lampPower = mix(from.lamps, to.lamps, t);
    return t < 1;
  }

  private blendRoom(time: number): boolean {
    const { from, to, start } = this.roomBlend;
    const t = this.reducedMotion ? 1 : clamp01((time - start) / SCENE_MS);
    this.room.value.lerpColors(from, to, easeOut(t));
    this.ground.material.color.copy(this.room.value).multiplyScalar(0.2);
    return t < 1;
  }

  private drawActor(renderer: WebGLRenderer, actor: Actor) {
    const { model, now } = actor;
    arrange(actor);
    this.lightActor(actor);
    this.aim(now.open);
    if (this.standing !== model.root) {
      this.standing?.removeFromParent();
      this.scene.add(model.root);
      this.standing = model.root;
    }
    const side = now.size * REACH;
    renderer.clearDepth();
    renderer.setViewport(now.x - side / 2, innerHeight - now.y - side / 2, side, side);
    renderer.render(this.scene, this.camera);
  }

  private edgesOf({ model, goal }: Actor): LayerEdges {
    this.aim(goal.open);
    const half = (goal.size * REACH) / 2;
    const edge = (layer: Layer) => {
      const corner = model.layers[layer].edge.clone().addScaledVector(PULL, goal[`pull-${layer}`]);
      corner.y += LIFT[layer] * goal.open;
      corner.project(this.camera);
      return { x: goal.x + corner.x * half, y: goal.y - corner.y * half };
    };
    return { low: edge("low"), mid: edge("mid"), top: edge("top"), things: edge("things") };
  }

  /** Schatten und Lampen eines Modells; fehlende Lampen bleiben dunkel, denn eine andere Anzahl hieße neue Shader. */
  private lightActor({ what, model, now }: Actor) {
    this.ground.material.opacity = this.shadowOpacity * (1 - now.open * 0.55);
    this.ground.position.y = model.floor - (isLandscape(what) && FLOATING.has(what) ? 2 : 0);
    const power = this.lampPower * (1 - now.open * 0.4) * landedPart(now.build, LAYERS.length - 1);
    this.lamps.forEach((lamp, i) => {
      const place = model.lamps[i];
      lamp.intensity = place ? power : 0;
      if (!place) return;
      lamp.position.copy(place);
      lamp.position.y += LIFT.things * now.open;
      lamp.position.applyAxisAngle(UP, now.turn);
    });
  }

  /** Die Kamera steigt mit dem Aufklappen, damit das Modell in der Mitte bleibt. */
  private aim(open: number) {
    const middle = (LIFT.things / 2) * open + LOOK_HEIGHT;
    this.camera.position.set(CAMERA.x, CAMERA.y + middle, CAMERA.z);
    this.camera.lookAt(0, middle, 0);
    this.camera.updateMatrixWorld();
  }
}

/** Herausgezogen ist höchstens eine Schicht. */
function pulls(fault: Layer | null) {
  const pull = (layer: Layer) => (fault === layer ? 1 : 0);
  return { "pull-low": pull("low"), "pull-mid": pull("mid"), "pull-top": pull("top"), "pull-things": pull("things") };
}
