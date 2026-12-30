import { useRef, type RefObject } from "react";
import { Screen, TOP } from "@/app/Screen";
import { InstanceName } from "@/components/play/PlayBlock";
import { useI18n } from "@/i18n";
import { ButtonLink } from "@/ui";
import { discoverUrl, newInstanceUrl } from "@/lib/routes";
import type { StageSpec } from "@/stage/StageProvider";

/** Noch ist nichts gebaut: Die unterste Schicht liegt über dem Text. */
function bareGround(who: RefObject<HTMLElement | null>): StageSpec {
  const size = (width: number, height: number) => Math.min(width * 0.5, (who.current?.getBoundingClientRect().top ?? height) - TOP);
  return { model: "village", x: (w) => w * 0.62, y: (w, h) => TOP + size(w, h) * 0.4, size, build: 1 };
}

export function EmptyLibrary() {
  const { t } = useI18n();
  const who = useRef<HTMLElement>(null);
  return (
    <Screen layout="none" landscape="village" stage={bareGround(who)}>
      <section ref={who} className="who">
        <InstanceName>{t("library.empty.title")}</InstanceName>
        <div className="facts">{t("library.empty.body")}</div>
        <div className="acts">
          <ButtonLink look="strong" icon="plus" to={newInstanceUrl()}>{t("components.newInstance.title")}</ButtonLink>
          <ButtonLink icon="package" to={discoverUrl({ tab: "modpack" })}>{t("library.empty.findPack")}</ButtonLink>
        </div>
      </section>
    </Screen>
  );
}
