export type StageLight = "day" | "evening" | "night";

export interface LightSpec {
  sky: string;
  ground: string;
  ambient: number;
  sun: string;
  power: number;
  /** Stand der Sonne. */
  from: readonly [x: number, y: number, z: number];
  shadow: number;
  lamps: number;
}

/** Die Lichter der Bühne; auch die gerechneten Bilder der Figuren (pages/skins/isoFigure.ts) stehen in ihnen. */
export const LIGHTS: Record<StageLight, LightSpec> = {
  day: { sky: "#ffffff", ground: "#b9aecb", ambient: 1.85, sun: "#fff1dc", power: 2.55, from: [-9, 24, 15], shadow: 0.2, lamps: 0 },
  evening: { sky: "#ffd2c4", ground: "#75609a", ambient: 1.2, sun: "#ff9d55", power: 3, from: [-22, 13, 14], shadow: 0.26, lamps: 14 },
  night: { sky: "#a9bcf5", ground: "#3a4378", ambient: 1.75, sun: "#b9caff", power: 1.35, from: [-9, 24, 15], shadow: 0.42, lamps: 30 },
};
