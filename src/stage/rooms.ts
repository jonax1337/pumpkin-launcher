import type { Landscape } from "./landscapes";

/** Raum- und Tintenfarbe je Landschaft, für Tag und Nacht. */
export const ROOMS: Record<Landscape, { day: [room: string, ink: string]; night: [room: string, ink: string] }> = {
  village: { day: ["#B9DDF0", "#143A26"], night: ["#13222F", "#DCEBE2"] },
  factory: { day: ["#D3DCC8", "#3A2413"], night: ["#231C14", "#F1E6D2"] },
  islands: { day: ["#EBCBEA", "#43195A"], night: ["#271530", "#F2DFF5"] },
  jungle: { day: ["#A6D6C2", "#07382C"], night: ["#0B2620", "#D3EEE3"] },
  canyon: { day: ["#CFCDF0", "#3B1538"], night: ["#241630", "#F0E0F2"] },
  snow: { day: ["#CBDDF3", "#16305A"], night: ["#141E36", "#DCE7FA"] },
  coast: { day: ["#A8E2E3", "#06414D"], night: ["#0A2830", "#D0F0F2"] },
  nether: { day: ["#F6C2B9", "#4A1217"], night: ["#2C1110", "#F5E1DE"] },
  end: { day: ["#DCE1AA", "#301F52"], night: ["#1B1C08", "#E9EAD3"] },
  cave: { day: ["#CBCED2", "#232A42"], night: ["#1A1C20", "#E1E5EA"] },
  desert: { day: ["#F4DCB5", "#492515"], night: ["#2D1B06", "#F2E6D2"] },
  mushroom: { day: ["#F3C2D1", "#461834"], night: ["#2A101B", "#F3DEE5"] },
};

/** Anteil der Raumfarbe im Bogen; der Rest ist Weiß. */
const SHEET_SHARE = { day: 0.22, night: 0.9 };

type Triple = [number, number, number];

export const toLinear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
export const toGamma = (light: number) => (light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055);

function oklabOf(hex: string): Triple {
  const [r, g, b] = [1, 3, 5].map((at) => toLinear(parseInt(hex.slice(at, at + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function hexOf([lightness, a, b]: Triple): string {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channels = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const byte = (light: number) => Math.round(Math.min(1, Math.max(0, toGamma(light))) * 255);
  return `#${channels.map((light) => byte(light).toString(16).padStart(2, "0")).join("")}`;
}

/** Wie `color-mix(in oklab, <room> <share>, #fff)`, aber als fertiger Hexwert. */
function mixWithWhite(room: string, share: number): string {
  const [lightness, a, b] = oklabOf(room);
  return hexOf([lightness * share + (1 - share), a * share, b * share]);
}

/** Farben, in denen die Oberfläche zu einer Landschaft steht. */
export function roomColors(id: Landscape, night: boolean): { room: string; ink: string; sheet: string } {
  const time = night ? "night" : "day";
  const [room, ink] = ROOMS[id][time];
  return { room, ink, sheet: mixWithWhite(room, SHEET_SHARE[time]) };
}
