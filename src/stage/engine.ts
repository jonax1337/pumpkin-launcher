import {
  Color, DirectionalLight, HemisphereLight, Mesh, OrthographicCamera, PCFShadowMap, PlaneGeometry, PointLight, Raycaster, Scene, ShadowMaterial, Vector2, Vector3,
  WebGLRenderer, type Group,
} from "three";
import { figureBlocks, plinthBlocks } from "./figure";
import { CAMERA, CENTER, FIGURE_SCALE, HALF, LANDSCAPE_CENTER, LANDSCAPE_SCALE, LIFT, LOOK_HEIGHT } from "./geometry";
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
  /** Diese Schicht ist herausgezogen. */
  fault?: Layer | null;
  /** Fertige Schichten, 0 bis 4, auch dazwischen. */
  build?: number;
  /** Dauer aller Bewegungen statt der üblichen. */
  ms?: number;
}

/** Fensterposition der rechten Ecke jeder Schicht. */
export type LayerEdges = Record<Layer, { x: number; y: number }>;
type StageEdges = ReadonlyMap<string, LayerEdges>;

const PLACE_MS = 420;
const LAYERS_MS = 360;
const LIGHT_MS = 500;
const SETTLE_MS = 260;

/** Weg der herausgezogenen Schicht und Fallhöhe einer Schicht beim Aufbau. */
const PULL = new Vector3(2.2, 0, -2.2);
const DROP = 9;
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
  askedTurn?: number;
  now: Values;
  goal: Values;
  moves: Map<Value, Move>;
}

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const mix = (from: number, to: number, t: number) => from + (to - from) * t;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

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
    now[key] = mix(move.from, move.to, easeInOut(t));
    if (t === 1) moves.delete(key);
  }
  return moves.size > 0;
}

/** Stellt Schichten und Drehung eines Modells auf den Stand seines Platzes. */
function arrange({ model: { root, layers }, now }: Actor) {
  root.rotation.y = now.turn;
  LAYERS.forEach((name, i) => {
    const layer = layers[name];
    const landed = landedPart(now.build, i);
    // Der Schatten eines Nachbarn, der angehoben oder noch nicht gelandet ist, stünde sonst als Fleck auf der Schicht.
    const bare = i + 1 < LAYERS.length ? 1 - landedPart(now.build, i + 1) : 0;
    layer.open.value = Math.max(now.open, 1 - landed, bare);
    layer.fade.value = now[`fade-${name}`];
    layer.group.visible = landed > 0;
    layer.group.position.set(0, LIFT[name] * now.open + (1 - landed) * DROP, 0).addScaledVector(PULL, now[`pull-${name}`]);
  });
}

/** Wie weit die Schicht `index` beim Aufbau schon gelandet ist. */
const landedPart = (build: number, index: number) => easeOut(clamp01(build - index));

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

  private readonly actors = new Map<string, Actor>();
  /** In Reihenfolge der letzten Benutzung: vorn das am längsten ungenutzte. */
  private readonly models = new Map<string, Model>();
  private readonly edges = new Map<string, LayerEdges>();
  private standing: Group | null = null;
  private light: { name: StageLight; from: LightSetting; to: LightSetting; start: number } = { name: "day", from: SETTINGS.day, to: SETTINGS.day, start: -Infinity };
  /** Werte zwischen zwei Lichtern, die erst zusammen mit dem Modell gelten. */
  private lampPower = 0;
  private shadowOpacity = 0;

  private readonly listeners = new AbortController();
  private frameCallback: (edges: StageEdges) => void = () => {};
  private tapCallback: (layer: Layer | null) => void = () => {};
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
    canvas.style.cursor = "grab";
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

  /** Nach jedem gezeichneten Bild, noch im selben Schritt. */
  onFrame(callback: (edges: StageEdges) => void) {
    this.frameCallback = callback;
  }

  /** Klick auf das Modell `main`; `null` daneben. */
  onTap(callback: (layer: Layer | null) => void) {
    this.tapCallback = callback;
  }

  /** `available` hat sich geändert. */
  onAvailability(callback: () => void) {
    this.availabilityCallback = callback;
  }

  /** Kanten des zuletzt gezeichneten Bilds. */
  edgesOf(key: string): LayerEdges | undefined {
    return this.edges.get(key);
  }

  /** Farbe des Raums hinter dem Modell. */
  setRoom(color: string) {
    this.room.value.set(color);
    this.ground.material.color.set(color).multiplyScalar(0.2);
    this.request();
  }

  setLight(name: StageLight) {
    if (this.light.name === name) return;
    // Beim ersten Bild steht das Licht sofort, sonst blitzte nachts der Tag auf.
    const start = this.edges.size > 0 ? performance.now() : -Infinity;
    this.light = { name, from: this.light.to, to: SETTINGS[name], start };
    for (const actor of this.actors.values()) this.tween(actor, this.fades(actor.active), LAYERS_MS);
    this.request();
  }

  /**
   * Zeigt ein Modell am Platz `key` (`main` lässt sich drehen und anklicken) oder blendet ihn mit `null` aus.
   * Dasselbe Modell wandert weich an seinen neuen Ort.
   */
  show(key: string, what: StageModel | null, pose?: StagePose, { open = 0, active = null, fault = null, build = LAYERS.length, ms }: StageOptions = {}) {
    if (!this.renderer) return;
    let actor = this.actors.get(key);
    if (!what || !pose) {
      if (actor) this.tween(actor, { size: 0 }, ms ?? PLACE_MS);
      return;
    }
    const { x, y, size, turn } = pose;
    const model = this.modelOf(what);
    if (!actor) {
      const start = { x, y, size, turn: turn ?? 0, open, build, ...this.fades(null), ...pulls(null) };
      actor = { what, model, active, askedTurn: turn, now: start, goal: { ...start }, moves: new Map() };
      this.actors.set(key, actor);
      this.request();
    } else if (actor.model !== model) {
      // Aus dem Nichts erscheint es am neuen Ort statt vom alten herüberzuwandern.
      if (actor.now.size < MIN_SIZE) put(actor, { x, y, size: size * 0.9 });
      // Ein neues Modell beginnt von vorn, es dreht sich nicht erst dorthin.
      if (turn === undefined) put(actor, { turn: 0 });
      actor.model = model;
      this.request();
    }
    actor.what = what;
    actor.active = active;
    // Nur eine neue Vorgabe dreht: sonst nähme jedes Neuzeichnen der Seite zurück, was der Nutzer gedreht hat.
    if (turn !== undefined && turn !== actor.askedTurn) this.tween(actor, { turn }, ms ?? PLACE_MS);
    actor.askedTurn = turn;
    this.tween(actor, { x, y, size }, ms ?? PLACE_MS);
    this.tween(actor, { open, build, ...this.fades(active), ...pulls(fault) }, ms ?? LAYERS_MS);
    this.dropUnusedModels();
  }

  /** Dreht um `by` (Bogenmaß) weiter. */
  turn(key: string, by: number) {
    const actor = this.actors.get(key);
    if (actor) this.tween(actor, { turn: actor.goal.turn + by }, PLACE_MS);
  }

  /** Schicht unter einem Punkt des Fensters. */
  layerAt(key: string, x: number, y: number): Layer | null {
    const actor = this.actors.get(key);
    if (!actor || actor.now.size < MIN_SIZE) return null;
    arrange(actor);
    this.aim(actor);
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

  /** Wie weit die Schichten neben der aktiven in den Raum zurücktreten. */
  private fades(active: Layer | null) {
    const strength = this.light.name === "night" ? 0.66 : 0.5;
    const fade = (layer: Layer) => (active && active !== layer ? strength : 0);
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
      if (Math.abs(moved) >= TAP_SLOP) {
        if (isLandscape(actor.what)) this.tween(actor, { turn: Math.round(actor.now.turn / QUARTER) * QUARTER }, SETTLE_MS);
      } else if (event.type === "pointerup") {
        this.tapCallback(this.layerAt("main", down.clientX, down.clientY));
      }
    };
    canvas.addEventListener("pointerup", release, { signal });
    canvas.addEventListener("pointercancel", release, { signal });
  };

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
    this.light.start = -Infinity;
    this.draw(performance.now());
  }

  private draw(time: number) {
    const renderer = this.renderer!;
    this.stale = false;
    if (!this.fitted) this.fit(renderer);
    let moving = this.blendLight(time);
    // Bis zum ersten Modell (auch nach einem Kontextverlust) löschte three sonst mit deckendem Schwarz.
    renderer.setClearAlpha(0);
    renderer.clear();
    for (const [key, actor] of this.actors) {
      if (advance(actor, time)) moving = true;
      if (actor.now.size < MIN_SIZE) this.edges.delete(key);
      else this.edges.set(key, this.drawActor(renderer, actor));
    }
    this.canvas.style.visibility = this.edges.size > 0 ? "" : "hidden";
    if (moving) this.request();
    this.frameCallback(this.edges);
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

  private drawActor(renderer: WebGLRenderer, actor: Actor): LayerEdges {
    const { model, now } = actor;
    arrange(actor);
    this.lightActor(actor);
    this.aim(actor);
    if (this.standing !== model.root) {
      this.standing?.removeFromParent();
      this.scene.add(model.root);
      this.standing = model.root;
    }
    const side = now.size * REACH;
    renderer.clearDepth();
    renderer.setViewport(now.x - side / 2, innerHeight - now.y - side / 2, side, side);
    renderer.render(this.scene, this.camera);

    const edge = (layer: Layer) => {
      const corner = model.layers[layer].edge.clone().add(model.layers[layer].group.position).project(this.camera);
      return { x: now.x + (corner.x * side) / 2, y: now.y - (corner.y * side) / 2 };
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
  private aim({ now }: Actor) {
    const middle = (LIFT.things / 2) * now.open + LOOK_HEIGHT;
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
