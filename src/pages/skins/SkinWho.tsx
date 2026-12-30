import { useRef, type Ref } from "react";
import { InstanceName } from "@/components/play/PlayBlock";
import { useI18n } from "@/i18n";
import { Button, Icon, IconButton, Menu, type MenuEntry } from "@/ui";

/** Was der Hauptknopf unter dem Namen anbietet. */
export type SkinAction = "signIn" | "wear" | "keep" | undefined;

/** Name der Figur und ihre Aktion, dort, wo eine Instanz Name und Spielen hat. */
export function SkinWho({ ref, name, hasAccount, wearing, action, pending, offline, menu, onSignIn, onWear, onKeep, onTurn }: {
  ref: Ref<HTMLElement>;
  name: string;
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
  const turnButton = useRef<HTMLButtonElement>(null);
  /** „Anziehen“ verschwindet danach; ohne das fiele der Fokus der Tastatur an den Seitenanfang. */
  const wear = () => {
    turnButton.current?.focus();
    onWear();
  };
  return (
    <section ref={ref} className="who skins-who">
      <InstanceName>{name}</InstanceName>
      <div className="facts" role="status">
        {!hasAccount ? t("skins.needsAccount") : wearing ? <><Icon name="check" size={18} /><span>{t("skins.worn")}</span></> : t("skins.tryingOn")}
      </div>
      <div className="acts">
        {action === "signIn" && <Button look="strong" icon="microsoft" onClick={onSignIn}>{t("components.account.msLogin")}</Button>}
        {action === "wear" && <Button look="strong" disabled={pending || offline} onClick={wear}>{pending ? t("pages.skins.using") : t("skins.wear")}</Button>}
        {action === "keep" && <Button icon="download" disabled={pending || offline} onClick={onKeep}>{t("common.save")}</Button>}
        <Button ref={turnButton} icon="rotate" className="skins-turn" aria-label={t("skins.turn")} aria-keyshortcuts="ArrowLeft ArrowRight" onClick={onTurn}><span>{t("skins.turn")}</span></Button>
        {hasAccount && menu.length > 0 && <Menu align="start" items={menu} trigger={<IconButton icon="more" look="plain" label={t("components.instance.moreActions")} />} />}
      </div>
    </section>
  );
}
