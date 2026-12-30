import { useServerStatus } from "@/hooks/useWorlds";
import { useI18n } from "@/i18n";
import { Button, ContextMenu, Flag, Icon, IconButton, Menu, Row, type MenuEntry } from "@/ui";
import { copyWithToast } from "@/lib/clipboard";
import type { Instance, Server } from "@/lib/types";

type ServerRowProps = {
  instance: Instance;
  server: Server;
  /** Die Liste ist gerade nicht änderbar. */
  locked: boolean;
  playBlocked: boolean;
  onPlay: () => void;
  onEdit: () => void;
  onRemove: () => void;
};

/** Ein Server: Symbol, Name, Adresse und MOTD, sein Status, Menü und Spielen; ist er nicht erreichbar, der nächste Versuch. */
export function ServerRow({ instance, server, locked, playBlocked, onPlay, onEdit, onRemove }: ServerRowProps) {
  const { t } = useI18n();
  const status = useServerStatus(instance.id, server.address);
  const name = server.name || server.address;
  const checking = status.isPending;
  // Wer erneut fragt, setzt den Fehler zurück; die Zeile bleibt bis zur Antwort die eines nicht erreichbaren Servers.
  const down = status.isError || (checking && status.errorUpdateCount > 0);
  const answer = status.data;
  const menu: MenuEntry[] = [
    ...(down ? [{ id: "anyway", text: t("worlds.playAnyway"), icon: "play" as const, disabled: playBlocked, onSelect: onPlay }] : answer?.version ? [{ label: answer.version }] : []),
    { id: "copy", text: t("worlds.copyAddress"), icon: "copy", onSelect: () => copyWithToast(server.address, t("worlds.addressCopied")) },
    { id: "edit", text: t("worlds.edit"), icon: "edit", disabled: locked, onSelect: onEdit },
    "-",
    { id: "remove", text: t("common.remove"), icon: "trash", bad: true, disabled: locked, onSelect: onRemove },
  ];
  return (
    <ContextMenu items={menu}>
      <Row className="worlds-row">
        <span className="worlds-crest">
          {server.icon ? <img className="ico" src={server.icon} alt="" /> : <span className="ico blank"><Icon name="server" size={32} /></span>}
        </span>
        <div className="main">
          <b title={name}>{name}</b>
          <small><span title={server.address}>{server.address}</span></small>
          {!down && answer?.motd && <small title={answer.motd}><span>{answer.motd}</span></small>}
        </div>
        <div className="worlds-when">
          {checking ? (
            <small role="status">{t("worlds.probing")}</small>
          ) : down ? (
            <Flag tone="bad" icon="offline">{t("detail.servers.unreachable")}</Flag>
          ) : (
            answer && (
              <>
                <span>{t("worlds.players", { online: answer.playersOnline, max: answer.playersMax })}</span>
                <small>{t("detail.servers.latency", { ms: answer.latencyMs })}</small>
              </>
            )
          )}
        </div>
        <Menu align="start" items={menu} trigger={<IconButton icon="more" tip={false} label={t("detail.content.moreAbout", { name })} />} />
        {down ? (
          <Button icon="refresh" data-probe="" disabled={checking} onClick={() => void status.refetch()}>{t("worlds.probe")}</Button>
        ) : (
          <Button icon="play" disabled={playBlocked} aria-label={t("components.game.ariaPlay", { name })} onClick={onPlay}>{t("common.play")}</Button>
        )}
      </Row>
    </ContextMenu>
  );
}
