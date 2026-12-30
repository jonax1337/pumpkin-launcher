import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Vector3, type IUniform } from "three";
import { CENTER, GRAIN, MAX_THINGS_EDGE } from "./geometry";
import type { Block, Layer } from "./landscapes";

/*
 * Netz eines Modells aus Blöcken: je Schicht eine Gruppe mit nur den sichtbaren Flächen. Jede Ecke trägt zwei Verschattungen
 * (Modell geschlossen und aufgeklappt), dazwischen blendet `uOpen` über; `uFade` lässt eine Schicht in den Raum zurücktreten.
 */

/** Die Schichten von unten nach oben. */
export const LAYERS = ["low", "mid", "top", "things"] as const satisfies readonly Layer[];

interface ModelLayer {
  group: Group;
  /** 0 = geschlossen, 1 = aufgeklappt: welche Verschattung gilt. */
  open: IUniform<number>;
  /** 0 = volle Farbe, 1 = Farbe des Raums. */
  fade: IUniform<number>;
  /** Rechte Ecke der Schicht, an der die Beschriftung ansetzt. */
  edge: Vector3;
}

export interface Model {
  root: Group;
  layers: Record<Layer, ModelLayer>;
  /** Höhe der Unterseite, auf der der Schatten liegt. */
  floor: number;
  /** Orte der (höchstens `LAMPS`) Lichter, gleichmäßig aus den leuchtenden Blöcken gewählt. */
  lamps: Vector3[];
}

export const LAMPS = 4;

type Vec3 = readonly [x: number, y: number, z: number];
/** Normale und die beiden Achsen einer Blockfläche, gegen den Uhrzeigersinn von außen gesehen. */
type Face = { n: Vec3; u: Vec3; v: Vec3 };
const FACES: readonly Face[] = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;

/** Ganzzahliger Schlüssel einer Zelle; trägt Koordinaten von −64 bis 191. */
const cellKey = (x: number, y: number, z: number) => (x + 64) | ((y + 64) << 8) | ((z + 64) << 16);
type Cells = ReadonlySet<number>;
const cellsOf = (blocks: readonly Block[]): Cells => new Set(blocks.map(({ x, y, z }) => cellKey(x, y, z)));

/** Helligkeit einer Ecke von 0 (in der Kehle) bis 1 (frei), nach den drei Nachbarn vor der Fläche. */
function cornerLight(cells: Cells, { x, y, z }: Block, { n, u, v }: Face, a: number, b: number): number {
  const taken = (i: number, j: number) => cells.has(cellKey(x + n[0] + u[0] * i + v[0] * j, y + n[1] + u[1] * i + v[1] * j, z + n[2] + u[2] * i + v[2] * j));
  const [one, two] = [taken(a, 0), taken(0, b)];
  if (one && two) return 0;
  return (3 - Number(one) - Number(two) - Number(taken(a, b))) / 3;
}

/** Sichtbare Flächen der leuchtenden oder der nicht leuchtenden Blöcke einer Schicht. */
function layerGeometry(blocks: readonly Block[], all: Cells, glows: boolean): BufferGeometry {
  const own = cellsOf(blocks);
  const [position, normal, color, ao, index]: number[][] = [[], [], [], [], []];
  const tint = new Color();
  for (const block of blocks) {
    if (block.glows !== glows) continue;
    const { x, y, z } = block;
    tint.set(block.color).multiplyScalar(1 + (((x * 73 + y * 37 + z * 19) % 11) / 11 - 0.5) * GRAIN);
    for (const face of FACES) {
      const { n, u, v } = face;
      if (own.has(cellKey(x + n[0], y + n[1], z + n[2]))) continue;
      const first = position.length / 3;
      const closed: number[] = [];
      for (const [a, b] of CORNERS) {
        position.push(x + (n[0] + u[0] * a + v[0] * b) / 2, y + (n[1] + u[1] * a + v[1] * b) / 2, z + (n[2] + u[2] * a + v[2] * b) / 2);
        normal.push(...n);
        color.push(tint.r, tint.g, tint.b);
        const light = cornerLight(all, block, face, a, b);
        closed.push(light);
        ao.push(light, cornerLight(own, block, face, a, b));
      }
      // Die Diagonale folgt der dunkleren Ecke, sonst knickt die Verschattung sichtbar.
      const flipped = closed[0] + closed[2] < closed[1] + closed[3];
      for (const corner of flipped ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]) index.push(first + corner);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(color, 3));
  geometry.setAttribute("ao", new Float32BufferAttribute(ao, 2));
  geometry.setIndex(index);
  return geometry;
}

type LayerUniforms = { uOpen: IUniform<number>; uFade: IUniform<number>; uRoom: IUniform<Color> };

function layerMaterial(uniforms: LayerUniforms, glows: boolean) {
  const material = glows ? new MeshBasicMaterial({ vertexColors: true }) : new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 ao; uniform float uOpen; varying float vAo;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAo = mix(ao.x, ao.y, uOpen);");
    const shade = glows ? "" : "outgoingLight *= mix(0.56, 1.0, vAo);\n";
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uFade; uniform vec3 uRoom; varying float vAo;")
      .replace("#include <opaque_fragment>", `${shade}outgoingLight = mix(outgoingLight, uRoom, uFade);\n#include <opaque_fragment>`);
  };
  return material;
}

function layerMesh(blocks: readonly Block[], all: Cells, uniforms: LayerUniforms, glows: boolean): Mesh {
  const mesh = new Mesh(layerGeometry(blocks, all, glows), layerMaterial(uniforms, glows));
  mesh.castShadow = mesh.receiveShadow = !glows;
  mesh.position.set(-CENTER, 0, -CENTER);
  return mesh;
}

function rightEdge(layer: Layer, blocks: readonly Block[]): Vector3 {
  const top = Math.max(...blocks.map((block) => block.y));
  return new Vector3(
    Math.max(...blocks.map((block) => block.x)) - CENTER,
    layer === "things" ? Math.min(top, MAX_THINGS_EDGE) : top,
    Math.min(...blocks.map((block) => block.z)) - CENTER,
  );
}

function lampsOf(blocks: readonly Block[]): Vector3[] {
  const glowing = blocks.filter((block) => block.glows);
  const step = Math.ceil(glowing.length / LAMPS);
  return glowing.filter((_, i) => i % step === 0).map(({ x, y, z }) => new Vector3(x - CENTER + 0.8, y + 0.6, z - CENTER + 0.8));
}

/** `room` ist die geteilte Farbe des Raums, in die inaktive Schichten zurücktreten. */
export function buildModel(blocks: readonly Block[], room: IUniform<Color>, scale = 1): Model {
  const all = cellsOf(blocks);
  const root = new Group();
  const buildLayer = (layer: Layer): ModelLayer => {
    const own = blocks.filter((block) => block.layer === layer);
    const uniforms: LayerUniforms = { uOpen: { value: 0 }, uFade: { value: 0 }, uRoom: room };
    const group = new Group();
    group.add(layerMesh(own, all, uniforms, false), layerMesh(own, all, uniforms, true));
    root.add(group);
    return { group, open: uniforms.uOpen, fade: uniforms.uFade, edge: rightEdge(layer, own.length ? own : blocks) };
  };
  const layers = { low: buildLayer("low"), mid: buildLayer("mid"), top: buildLayer("top"), things: buildLayer("things") };
  root.scale.setScalar(scale);
  return { root, layers, floor: Math.min(...blocks.map((block) => block.y)) * scale - 0.5, lamps: lampsOf(blocks) };
}

/** Nimmt das Modell aus der Szene und gibt seinen Speicher auf der Grafikkarte frei; gezeichnet lädt es sich neu hoch. */
export function disposeModel({ root }: Model) {
  root.removeFromParent();
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    node.material.dispose();
  });
}
