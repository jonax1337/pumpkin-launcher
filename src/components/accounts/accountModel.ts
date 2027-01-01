// Reine Logik der Konten (kein React), damit accountModel.check.mjs sie ohne Bundler prüft.
import type { ActiveAccount } from "../../store/settings.ts";

/** Eindeutiger Schlüssel eines Kontos (Art und Kennung): zwei Konten sind genau dann dasselbe, wenn ihre Schlüssel es sind. */
export const keyOf = (a: ActiveAccount) => (a.kind === "microsoft" ? `ms:${a.id}` : `off:${a.name}`);

/**
 * Das Konto, mit dem eine Instanz startet: ihr eigenes (`defaultAccount`), solange es unter `known` noch existiert und starten darf,
 * sonst das nutzbare aktive Konto (`null` = keins).
 */
export const pickLaunchAccount = (known: ActiveAccount[], defaultAccount: string | null, current: ActiveAccount | null): ActiveAccount | null =>
  known.find((account) => keyOf(account) === defaultAccount) ?? current;

/** Beschriftung des Wegs zu einem Microsoft-Konto: „Weiteres“ erst, wenn es schon eines gibt. */
export const microsoftAddKey = (accounts: ActiveAccount[]) =>
  accounts.some(({ kind }) => kind === "microsoft") ? "accounts.addMicrosoft" : "components.account.msLogin";

/** Warum ein Spielername nicht geht, den `isValidPlayerName` ablehnt. */
export const invalidNameReason = (name: string) => (name.length < 3 ? "short" : name.length > 16 ? "long" : "chars");

/** Kantenlänge des Kopfs in Texturpixeln und wo Gesicht und Hutschicht in der Textur liegen. */
export const HEAD_EDGE = 8;
const FACE_AT = [8, 8] as const;
const HAT_AT = [40, 8] as const;

/**
 * Der Kopf eines Skins von vorn (Gesicht, darüber die Hutschicht) als RGBA-Pixel, auch aus HD-Texturen. Wie im Spiel: Ein alter
 * 64×32-Skin, dessen Hutschicht keinen durchsichtigen Pixel hat, hat keinen Hut.
 */
export function headPixels({ width, height, data }: Pick<ImageData, "width" | "height" | "data">) {
  const unit = width / 64;
  const offset = (u: number, v: number) => (Math.floor((v + 0.5) * unit) * width + Math.floor((u + 0.5) * unit)) * 4;
  const opaque = (u: number, v: number) => data[offset(u, v) + 3] >= 128;
  const hatIsFilled = () => {
    for (let u = 32; u < 64; u++) for (let v = 0; v < 16; v++) if (!opaque(u, v)) return false;
    return true;
  };
  const bare = height * 2 === width && hatIsFilled();
  const head = new Uint8ClampedArray(HEAD_EDGE * HEAD_EDGE * 4);
  for (let y = 0; y < HEAD_EDGE; y++) {
    for (let x = 0; x < HEAD_EDGE; x++) {
      const hat = !bare && opaque(HAT_AT[0] + x, HAT_AT[1] + y);
      const [u, v] = hat ? HAT_AT : FACE_AT;
      const from = offset(u + x, v + y);
      head.set([data[from], data[from + 1], data[from + 2], 255], (y * HEAD_EDGE + x) * 4);
    }
  }
  return head;
}
