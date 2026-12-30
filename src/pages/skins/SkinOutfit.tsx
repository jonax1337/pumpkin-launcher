import { FigureShot } from "./FigureShot";
import { useI18n } from "@/i18n";
import { ChoiceGroup, Option, Part, Segments, Skel } from "@/ui";
import type { Cape, SkinVariant } from "@/lib/types";

const VARIANTS: SkinVariant[] = ["classic", "slim"];

/** Modell des Skins. Nur ein Skin der Bibliothek lässt sich ändern, sonst fehlt `onChange`. */
export function SkinModel({ value, onChange }: { value: SkinVariant; onChange: ((variant: SkinVariant) => void) | undefined }) {
  const { t } = useI18n();
  return (
    <Option label={t("skins.model")} hint={onChange ? t("skins.modelHint") : t("skins.modelSaveFirst")}>
      <Segments
        label={t("skins.model")}
        value={value}
        onChange={(variant) => variant !== value && onChange?.(variant)}
        items={VARIANTS.map((variant) => ({ value: variant, label: t(`pages.skins.variant.${variant}`), disabled: !onChange }))}
      />
    </Option>
  );
}

/** Umhänge des Kontos mit „Ohne Umhang“ davor; wählen probiert nur an. */
export function SkinCapes({ hasAccount, capes, chosen, skin, onPick }: {
  hasAccount: boolean;
  /** Fehlt, solange das Profil lädt oder sich nicht laden ließ. */
  capes: Cape[] | undefined;
  chosen: string | undefined;
  /** Die Figur, an der die Umhänge gezeigt werden. */
  skin: { src: string | undefined; variant: SkinVariant };
  onPick: (cape: Cape | undefined) => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <Part title={t("pages.skins.capesTitle")} />
      {!hasAccount ? (
        <p className="sub">{t("skins.capesNeedAccount")}</p>
      ) : !capes ? (
        <Skel className="skins-skel skins-capes" />
      ) : capes.length === 0 ? (
        <p className="sub">{t("pages.skins.noCapesHint")}</p>
      ) : (
        <ChoiceGroup label={t("pages.skins.capeField")} className="skins-grid skins-capes">
          {[undefined, ...capes].map((cape) => {
            const checked = cape?.id === chosen;
            const worn = cape ? cape.active : !capes.some((c) => c.active);
            const name = cape?.alias ?? t("skins.noCape");
            return (
              <div key={cape?.id ?? ""} className="skins-cell">
                <button type="button" role="radio" aria-checked={checked} tabIndex={checked ? 0 : -1} title={name} onClick={() => onPick(cape)}>
                  <FigureShot src={skin.src} variant={skin.variant} capeSrc={cape?.url} back={cape !== undefined} />
                  <b>{name}</b>
                  <small>{worn && !checked ? t("skins.worn") : ""}</small>
                </button>
              </div>
            );
          })}
        </ChoiceGroup>
      )}
    </>
  );
}
