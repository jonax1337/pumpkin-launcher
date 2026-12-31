import { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { ErrorBox } from "@/components/ErrorBox";
import { useConfirmTarget } from "@/hooks/useConfirmTarget";
import { useOnline } from "@/hooks/useOnline";
import { useRefreshServerStatus, useRemoveServer } from "@/hooks/useWorlds";
import { useI18n } from "@/i18n";
import { Button, ConfirmDialog, IconButton, Part, Skel } from "@/ui";
import type { Instance, QuickPlay, Server } from "@/lib/types";
import { ServerDialog } from "./ServerDialog";
import { ServerRow } from "./ServerRow";

/** Ein Eintrag mit seiner Stelle in der Serverliste; die Liste darf denselben Server mehrmals enthalten. */
type ListedServer = { server: Server; index: number };

type ServerSectionProps = {
  instance: Instance;
  query: UseQueryResult<Server[]>;
  /** Die Server, die zur Suche passen. */
  shown: ListedServer[];
  locked: boolean;
  onPlay: (target: QuickPlay) => void;
  playBlocked: boolean;
};

/** Serverliste der Instanz (`servers.dat`): hineinspielen, hinzufügen, bearbeiten, entfernen, Status prüfen. */
export function ServerSection({ instance, query, shown, locked, onPlay, playBlocked }: ServerSectionProps) {
  const { t } = useI18n();
  const online = useOnline();
  const remove = useRemoveServer(instance.id);
  const removal = useConfirmTarget<ListedServer>();
  const { fetching, refresh } = useRefreshServerStatus(instance.id);
  // Stelle des Servers im Dialog; `null` = neuer Eintrag.
  const [editing, setEditing] = useState<{ index: number | null } | null>(null);
  const hasServers = (query.data?.length ?? 0) > 0;

  return (
    <section aria-labelledby="worlds-servers">
      <Part
        id="worlds-servers"
        title={t("worlds.servers")}
        end={
          <>
            {hasServers && <IconButton icon="refresh" label={t("worlds.probeAll")} disabled={fetching} onClick={() => void refresh()} />}
            <Button icon="plus" disabled={locked || query.isError} onClick={() => setEditing({ index: null })}>{t("detail.servers.addTitle")}</Button>
          </>
        }
      />
      {instance.sharing.servers && <p className="sub worlds-none">{t("detail.servers.sharedHint")}</p>}
      {hasServers && !online && <p className="sub worlds-none">{t("worlds.offline")}</p>}
      {query.isPending ? (
        <><Skel className="my-3 h-16" /><Skel className="my-3 h-16" /></>
      ) : query.isError ? (
        <ErrorBox title={t("detail.servers.loadError")} error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <p className="sub worlds-none">{t("worlds.noServers")}</p>
      ) : (
        shown.map((entry) => (
          <ServerRow
            key={entry.index}
            instance={instance}
            server={entry.server}
            locked={locked}
            playBlocked={playBlocked}
            onPlay={() => onPlay({ type: "server", address: entry.server.address })}
            onEdit={() => setEditing({ index: entry.index })}
            onRemove={() => removal.ask(entry)}
          />
        ))
      )}
      {editing && query.data && <ServerDialog instanceId={instance.id} servers={query.data} index={editing.index} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        {...removal.dialogProps({
          title: ({ server }) => t("detail.servers.removeTitle", { name: server.name || server.address }),
          text: () => t("detail.servers.removeText"),
          confirmLabel: t("common.remove"),
          pending: remove.isPending,
          onConfirm: (entry, done) => remove.mutate(entry, { onSuccess: done }),
        })}
      />
    </section>
  );
}
