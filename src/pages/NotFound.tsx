import { Screen, TOP } from "@/app/Screen";
import { InstanceName } from "@/components/play/PlayBlock";
import { useI18n } from "@/i18n";
import { ButtonLink } from "@/ui";

/** Oberkante des Namens; der Sockel steht darüber. */
const NAME_ZONE = 250;

/** Unbekannte Adresse: ein Sockel, auf dem nichts steht, und der Weg zurück. */
export function NotFoundPage() {
  const { t } = useI18n();
  const size = (w: number, h: number) => Math.min(w * 0.56, (h - NAME_ZONE - TOP) * 1.2);
  return (
    <Screen layout="none" landscape="village" stage={{ model: "village", build: 1, x: (w) => w * 0.49, y: (w, h) => TOP + size(w, h) * 0.45, size }}>
      <section className="who">
        <InstanceName>{t("ui.pageTitle.notFound")}</InstanceName>
        <div className="facts">{t("pages.notFound.body")}</div>
        <div className="acts">
          <ButtonLink look="strong" icon="home" to="/" data-back="">{t("pages.notFound.backToHome")}</ButtonLink>
        </div>
      </section>
    </Screen>
  );
}
