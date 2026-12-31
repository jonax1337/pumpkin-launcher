import type { ReactNode, Ref } from "react";
import { InstanceName } from "@/components/play/PlayBlock";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useI18n } from "@/i18n";
import { Button, Icon, IconButton, Menu, Tip, type ButtonLook, type MenuEntry } from "@/ui";

/** Was der Hauptknopf unter dem Namen anbietet; `worn`: nichts mehr, er sagt nur, dass man es trägt. */
export type SkinAction = "signIn" | "wear" | "keep" | "worn";

/** Wie in skins.css: Darunter steht „Umdrehen“ nur als Symbol. */
const NARROW_WINDOW = "(max-width: 1060px)";

type Slot = ButtonLook & { text: ReactNode; name?: string; className?: string; run?: () => void };

/** Name der Figur und ihre Aktion, dort, wo eine Instanz Name und Spielen hat. */
export function SkinWho({ ref, name, ready, hasAccount, wearing, action, pending, offline, menu, onSignIn, onWear, onKeep, onTurn }: {
  ref: Ref<HTMLElement>;
  name: string;
  /** Falsch, solange keine Figur feststeht: Dann steht nur die Überschrift der Seite da, unsichtbar, aber fokussierbar. */
  ready: boolean;
  hasAccount: boolean;
  wearing: boolean;
  action: SkinAction;
  pending: boolean;
  offline: boolean;
  menu: MenuEntry[];
  onSignIn: () => void;
  onWear: () => void;
  onKeep: () => void;
  onTurn: () => void;
}) {
  const { t } = useI18n();
  const iconOnly = useMediaQuery(NARROW_WINDOW);
  const blocked = pending || offline;
  // Ein Knopf für alle Fälle: So bleibt der Fokus auf ihm, und „Umdrehen“ behält seinen Platz.
  const slot: Slot = {
    signIn: {
      look: "strong" as const, icon: "microsoft" as const, name: t("components.account.msLogin"), run: onSignIn,
      text: <><span className="skins-long">{t("components.account.msLogin")}</span><span className="skins-short">{t("skins.signIn")}</span></>,
    },
    wear: { look: "strong" as const, text: pending ? t("pages.skins.using") : t("skins.wear"), run: blocked ? undefined : onWear },
    keep: { icon: "download" as const, text: t("common.save"), run: blocked ? undefined : onKeep },
    worn: { icon: "check" as const, text: t("skins.wearing"), className: "skins-worn" },
  }[action];
  return (
    <section ref={ref} className="who skins-who" data-empty={!ready || undefined}>
      <div className="skins-name"><InstanceName>{name}</InstanceName></div>
      {ready && (
        <>
          <div className="facts" role="status">
            {!hasAccount ? t("skins.needsAccount")
              // Trägt man es, sagt das der Knopf darunter; Vorleser hören es hier.
              : action === "worn" ? <span className="sr">{t("skins.worn")}</span>
                : wearing ? <><Icon name="check" size={18} /><span>{t("skins.worn")}</span></> : t("skins.tryingOn")}
          </div>
          <div className="acts">
            <Button look={slot.look} icon={slot.icon} className={slot.className} aria-label={slot.name} aria-disabled={!slot.run || undefined} onClick={slot.run}>{slot.text}</Button>
            <Tip label={iconOnly ? t("skins.turn") : null}>
              <Button icon="rotate" className="skins-turn" aria-label={t("skins.turn")} aria-keyshortcuts="ArrowLeft ArrowRight" onClick={onTurn}><span>{t("skins.turn")}</span></Button>
            </Tip>
            {hasAccount && menu.length > 0 && <Menu align="start" items={menu} trigger={<IconButton icon="more" look="plain" label={t("components.instance.moreActions")} />} />}
          </div>
        </>
      )}
    </section>
  );
}
