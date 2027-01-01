import {
  BufferGeometry, Color, DataArrayTexture, Float32BufferAttribute, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  RepeatWrapping, RGFormat, Vector3, type IUniform,
} from "three";
import { GRAIN, layerCorner } from "./geometry";
import type { Block, Layer, Material, Part } from "./landscapes";
import { EVEN_TONE, TILE_COUNT, TILE_SIZE, tileOf, tilePixels } from "./tiles";

/*
 * Netz eines Modells aus Blöcken: je Schicht eine Gruppe mit nur den sichtbaren Flächen. Jede Ecke trägt zwei Verschattungen
 * (Modell geschlossen und aufgeklappt), dazwischen blendet `uOpen` über; `uFade` lässt eine Schicht in den Raum zurücktreten.
 * Ganze Blöcke und feine Teile landen im selben Netz, dazu kommt je eines für Leuchtendes und für Wasser.
 */

/** Woraus ein Modell entsteht. */
export interface Shape {
  blocks: readonly Block[];
  parts?: readonly Part[];
  /** Orte der Lichter, in Blöcken. */
  lamps?: readonly Vec3[];
}
/** Die Kante eines Blocks in Einheiten der Bühne, und welcher Block auf der Drehachse steht. */
export interface Fit {
  scale: number;
  center: number;
}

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
  /** Höhe ihrer Unterseite, auf die sie beim Abbau zusammenklappt. */
  base: number;
}

export interface Model {
  root: Group;
  layers: Record<Layer, ModelLayer>;
  /** Höhe der Unterseite, auf der der Schatten liegt. */
  floor: number;
  /** Orte der Lichter; höchstens `LAMPS`. */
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

/** Leuchtendes, Durchscheinendes und alles Übrige brauchen je ein eigenes Material. */
type Kind = "solid" | "glowing" | "clear";
const kindOf = ({ glows, clear }: Material): Kind => (glows ? "glowing" : clear ? "clear" : "solid");

/** So viel tiefer liegt die Oberfläche von Wasser. */
const WATER_DROP = 0.14;
/** Verschattung am Fuß feiner Teile, die auf einem Block stehen. */
const FOOT_LIGHT = 0.6;

/** Lage eines Punktes im Muster seiner Fläche: seitlich von links nach rechts, bei Seitenflächen dazu nach oben. */
function onTile([nx, ny, nz]: Vec3, [x, y, z]: Vec3): [number, number] {
  if (ny) return [x, z];
  return nx ? [nx > 0 ? -z : z, y] : [nz > 0 ? x : -x, y];
}

/** Sammelt Flächen zu einem Netz. */
class Faces {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  private readonly trim: number[] = [];
  private readonly tile: number[] = [];
  private readonly ao: number[] = [];
  private readonly index: number[] = [];
  private readonly tint = new Color();
  private readonly edging = new Color();

  /** `corners` in Blöcken, `lights` je Ecke geschlossen und offen; `grain` streut die Helligkeit. */
  add({ n }: Face, corners: readonly Vec3[], lights: readonly (readonly [number, number])[], { color, trim, pattern = "plain" }: Material, grain: number) {
    const first = this.position.length / 3;
    const brightness = 1 + grain * GRAIN;
    this.tint.set(color).multiplyScalar(brightness);
    this.edging.set(trim ?? color).multiplyScalar(brightness);
    const tile = tileOf(pattern, n[1] === 0);
    corners.forEach((corner, i) => {
      this.position.push(...corner);
      this.normal.push(...n);
      this.color.push(this.tint.r, this.tint.g, this.tint.b);
      this.trim.push(this.edging.r, this.edging.g, this.edging.b);
      this.tile.push(...onTile(n, corner), tile);
      this.ao.push(...lights[i]);
    });
    // Die Diagonale folgt der dunkleren Ecke, sonst knickt die Verschattung sichtbar.
    const flipped = lights[0][0] + lights[2][0] < lights[1][0] + lights[3][0];
    for (const corner of flipped ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]) this.index.push(first + corner);
  }

  geometry(): BufferGeometry | null {
    if (this.index.length === 0) return null;
    const geometry = new BufferGeometry();
    const attributes = { position: this.position, normal: this.normal, color: this.color, trim: this.trim, tile: this.tile };
    for (const [name, values] of Object.entries(attributes)) geometry.setAttribute(name, new Float32BufferAttribute(values, 3));
    geometry.setAttribute("ao", new Float32BufferAttribute(this.ao, 2));
    geometry.setIndex(this.index);
    return geometry;
  }
}

/** Blöcke und Teile einer Schicht als Flächen, nach Art getrennt. Block 0 reicht im Netz von 0 bis 1. */
function layerFaces(blocks: readonly Block[], parts: readonly Part[], all: Cells): Record<Kind, Faces> {
  const faces = { solid: new Faces(), glowing: new Faces(), clear: new Faces() };
  const own = cellsOf(blocks.filter((block) => !block.clear));
  const water = cellsOf(blocks.filter((block) => block.clear));
  for (const block of blocks) {
    const { x, y, z, clear } = block;
    const grain = ((x * 73 + y * 37 + z * 19) % 11) / 11 - 0.5;
    const surface = clear && !water.has(cellKey(x, y + 1, z)) ? 1 - WATER_DROP : 1;
    for (const face of FACES) {
      const { n, u, v } = face;
      const next = cellKey(x + n[0], y + n[1], z + n[2]);
      if (own.has(next) || (clear && water.has(next))) continue;
      const corners = CORNERS.map(([a, b]): Vec3 => {
        const [cx, cy, cz] = [0, 1, 2].map((i) => (1 + n[i] + u[i] * a + v[i] * b) / 2);
        return [x + cx, y + cy * surface, z + cz];
      });
      const lights = CORNERS.map(([a, b]) => [cornerLight(all, block, face, a, b), cornerLight(own, block, face, a, b)] as const);
      faces[kindOf(block)].add(face, corners, lights, block, grain);
    }
  }
  for (const part of parts) {
    const { from, to } = part;
    const standing = Number.isInteger(from[1]);
    for (const face of FACES) {
      const { n, u, v } = face;
      const corners = CORNERS.map(([a, b]) => [0, 1, 2].map((i) => (n[i] + u[i] * a + v[i] * b > 0 ? to[i] : from[i])) as unknown as Vec3);
      const lights = corners.map(([, y]) => {
        const light = standing && n[1] === 0 && y === from[1] ? FOOT_LIGHT : 1;
        return [light, light] as const;
      });
      faces[kindOf(part)].add(face, corners, lights, part, 0);
    }
  }
  return faces;
}

const tiles = new DataArrayTexture(tilePixels(), TILE_SIZE, TILE_SIZE, TILE_COUNT);
tiles.format = RGFormat;
tiles.wrapS = tiles.wrapT = RepeatWrapping;
tiles.magFilter = LinearFilter;
tiles.minFilter = LinearMipmapLinearFilter;
tiles.generateMipmaps = true;
tiles.needsUpdate = true;

type LayerUniforms = { uOpen: IUniform<number>; uFade: IUniform<number>; uRoom: IUniform<Color> };

const WATER_OPACITY = 0.64;

/** Punkte des Musters mit scharfen, aber geglätteten Kanten, egal wie groß das Modell steht. */
const TILE_COLOR = `
  vec2 spot = vTile.xy * ${TILE_SIZE}.0;
  vec2 seam = floor(spot + 0.5);
  spot = seam + clamp((spot - seam) / max(fwidth(spot), 1e-4), -0.5, 0.5);
  vec2 texel = textureGrad(uTiles, vec3(spot / ${TILE_SIZE}.0, floor(vTile.z + 0.5)), dFdx(vTile.xy), dFdy(vTile.xy)).rg;
  diffuseColor.rgb *= mix(vColor.rgb, vTrim, texel.g) * texel.r * ${(255 / EVEN_TONE).toFixed(4)};
`;

function layerMaterial(uniforms: LayerUniforms, kind: Kind) {
  const material = kind === "glowing" ? new MeshBasicMaterial({ vertexColors: true }) : new MeshLambertMaterial({ vertexColors: true });
  if (kind === "clear") Object.assign(material, { transparent: true, opacity: WATER_OPACITY });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uTiles: { value: tiles } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 ao; attribute vec3 tile; attribute vec3 trim; uniform float uOpen; varying float vAo; varying vec3 vTile; varying vec3 vTrim;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAo = mix(ao.x, ao.y, uOpen); vTile = tile; vTrim = trim;");
    const shade = kind === "glowing" ? "" : "outgoingLight *= mix(0.5, 1.0, vAo);\n";
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uTiles; uniform float uFade; uniform vec3 uRoom; varying float vAo; varying vec3 vTile; varying vec3 vTrim;")
      .replace("#include <color_fragment>", TILE_COLOR)
      .replace("#include <opaque_fragment>", `${shade}outgoingLight = mix(outgoingLight, uRoom, uFade);\n#include <opaque_fragment>`);
  };
  return material;
}

/** `room` ist die geteilte Farbe des Raums, in die inaktive Schichten zurücktreten. */
export function buildModel({ blocks, parts = [], lamps = [] }: Shape, room: IUniform<Color>, { scale, center }: Fit): Model {
  const all = cellsOf(blocks.filter((block) => !block.clear));
  const root = new Group();
  // Im Netz liegt die Ecke eines Blocks auf der ganzen Zahl, in den Maßen der Bühne seine Mitte.
  const placed = ([x, y, z]: Vec3) => new Vector3((x - 0.5 - center) * scale, (y - 0.5) * scale, (z - 0.5 - center) * scale);
  const buildLayer = (layer: Layer): ModelLayer => {
    const own = blocks.filter((block) => block.layer === layer);
    const uniforms: LayerUniforms = { uOpen: { value: 0 }, uFade: { value: 0 }, uRoom: room };
    const group = new Group();
    const faces = layerFaces(own, parts.filter((part) => part.layer === layer), all);
    for (const kind of ["solid", "glowing", "clear"] as const) {
      const geometry = faces[kind].geometry();
      if (!geometry) continue;
      const mesh = new Mesh(geometry, layerMaterial(uniforms, kind));
      mesh.castShadow = kind === "solid";
      mesh.receiveShadow = kind !== "glowing";
      mesh.position.copy(placed([0, 0, 0]));
      mesh.scale.setScalar(scale);
      group.add(mesh);
    }
    root.add(group);
    const { x, y, z } = layerCorner(own.length ? own : blocks, layer, scale, center);
    const base = (Math.min(...own.map((block) => block.y)) - 0.5) * scale;
    return { group, open: uniforms.uOpen, fade: uniforms.uFade, edge: new Vector3(x, y, z), base: Number.isFinite(base) ? base : 0 };
  };
  const layers = { low: buildLayer("low"), mid: buildLayer("mid"), top: buildLayer("top"), things: buildLayer("things") };
  return { root, layers, floor: Math.min(...blocks.map((block) => block.y)) * scale - 0.5, lamps: lamps.map(placed) };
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
