import { Screen, TOP } from "@/app/Screen";
import { InstanceName } from "@/components/play/PlayBlock";
import { useI18n } from "@/i18n";
import { ButtonLink, type IconName } from "@/ui";

/** Oberkante des Namens; der Sockel steht darüber. */
const NAME_ZONE = 250;

/** Etwas, das es nicht gibt: ein Sockel, auf dem nichts steht, und der Weg zurück. */
function Nothing({ title, body, to, icon, action }: { title: string; body: string; to: string; icon: IconName; action: string }) {
  const size = (w: number, h: number) => Math.min(w * 0.56, (h - NAME_ZONE - TOP) * 1.2);
  return (
    <Screen layout="none" landscape="village" stage={{ model: "village", build: 1, x: (w) => w * 0.49, y: (w, h) => TOP + size(w, h) * 0.45, size }}>
      <section className="who">
        <InstanceName>{title}</InstanceName>
        <div className="facts">{body}</div>
        <div className="acts">
          <ButtonLink look="strong" icon={icon} to={to} data-back="">{action}</ButtonLink>
        </div>
      </section>
    </Screen>
  );
}

/** Unbekannte Adresse. */
export function NotFoundPage() {
  const { t } = useI18n();
  return <Nothing title={t("ui.pageTitle.notFound")} body={t("pages.notFound.body")} to="/" icon="home" action={t("pages.notFound.backToHome")} />;
}

/** Eine Instanz, die es nicht (mehr) gibt: ein neuer Versuch könnte nichts ändern. */
export function InstanceNotFoundPage() {
  const { t } = useI18n();
  return (
    <Nothing
      title={t("components.instanceMissing.title")}
      body={t("components.instanceMissing.body")}
      to="/instances"
      icon="library"
      action={t("components.instanceMissing.toLibrary")}
    />
  );
}
