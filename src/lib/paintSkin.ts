/** Farben eines einfachen Skins. */
export type Look = { skin: string; hair: string; eyes: string; shirt: string; pants: string };

/** Einfache Skin-Textur (64×64): Gliedmaßen einfarbig, dazu Haare, Augen und Hände. */
export function paintSkin(look: Look): string {
  const canvas = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
  const ctx = canvas.getContext("2d")!;
  const fill = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  fill(look.skin, 0, 0, 32, 16);
  fill(look.hair, 8, 0, 16, 8);
  fill(look.hair, 0, 8, 32, 2);
  fill(look.eyes, 9, 12, 2, 1);
  fill(look.eyes, 13, 12, 2, 1);
  fill(look.shirt, 16, 16, 24, 16);
  fill(look.shirt, 40, 16, 16, 16);
  fill(look.shirt, 32, 48, 16, 16);
  fill(look.skin, 40, 28, 16, 4);
  fill(look.skin, 32, 60, 16, 4);
  fill(look.pants, 0, 16, 16, 16);
  fill(look.pants, 16, 48, 16, 16);
  return canvas.toDataURL();
}

const STANDARD_LOOK: Look = { skin: "#E0A882", hair: "#3B2A1E", eyes: "#3E5A9A", shirt: "#5C9DB3", pants: "#5F5888" };
let standard: string | undefined;

/** Figur für alle, die keinen eigenen Skin tragen; eigens gezeichnet, denn die Skins von Minecraft gehören Mojang. */
export const standardSkin = () => (standard ??= paintSkin(STANDARD_LOOK));
