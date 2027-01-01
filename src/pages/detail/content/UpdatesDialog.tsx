import { useState } from "react";
import { useCurrentUpdates } from "@/hooks/useContent";
import { useOnline } from "@/hooks/useOnline";
import { useI18n } from "@/i18n";
import { Dialog, DialogActions, Icon, IconButton, Row } from "@/ui";
import type { ModUpdate } from "@/lib/content-types";
import type { Instance, Mod } from "@/lib/types";
import { useBusyReason } from "../guards";
import { Changelog } from "./Changelog";
import { ContentIcon } from "./ContentIcon";
import { useContentActions } from "./useContentActions";
import { useContentNames } from "./useContentNames";
import "./content.css"; // Der Dialog kommt auch auf dem Start vor, wo der Reiter „Aufbau“ nicht geladen ist.

type DialogProps = {
  instance: Instance;
  /** Nur diese Inhalte; ohne Angabe alle mit einem Update. */
  ids?: readonly string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Liste zum Bestätigen, bevor mehrere Updates installiert werden; danach nimmt „Rückgängig“ sie zurück. */
export function UpdatesDialog({ open, ...props }: DialogProps) {
  return open ? <OpenDialog {...props} /> : null;
}

function OpenDialog({ instance, ids, onOpenChange }: Omit<DialogProps, "open">) {
  const { t } = useI18n();
  const online = useOnline();
  const updates = useCurrentUpdates(instance, online);
  const names = useContentNames(instance.mods);
  const { runUpdates } = useContentActions(instance, names.titleOf);
  const busy = useBusyReason(instance.id);
  const items = instance.mods.filter((mod) => ids?.includes(mod.id) ?? true).flatMap((mod) => {
    const update = updates.get(mod.id);
    return update ? [{ mod, update }] : [];
  });
  const fromPack = items.filter(({ mod }) => mod.packManaged).length;
  const n = items.length;
  return (
    <Dialog
      open
      onOpenChange={onOpenChange}
      title={t(n === 1 ? "detail.content.confirmTitle.one" : "detail.content.confirmTitle.other", { n })}
      footLeft={busy}
      footer={
        <DialogActions
          confirm={t("detail.content.updateAction")}
          disabled={!n || !!busy}
          onConfirm={() => {
            runUpdates(items.map(({ mod }) => mod.id));
            onOpenChange(false);
          }}
        />
      }
    >
      {!n && <p>{t("build.updates.none")}</p>}
      {items.map(({ mod, update }) => <UpdateItem key={mod.id} instance={instance} mod={mod} update={update} title={names.titleOf(mod)} icon={names.iconOf(mod)} />)}
      {fromPack > 0 && <p className="sub content-hint">{t(fromPack === 1 ? "detail.content.confirmPackHint.one" : "detail.content.confirmPackHint.other", { n: fromPack })}</p>}
    </Dialog>
  );
}

/** Ein Update: alte und neue Version, die Änderungen auf Wunsch. */
function UpdateItem({ instance, mod, update, title, icon }: { instance: Instance; mod: Mod; update: ModUpdate; title: string; icon: string | null | undefined }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div className="content-update">
      <Row>
        <ContentIcon mod={mod} url={icon} />
        <div className="main"><b>{title}</b></div>
        <span className="sub ell" title={mod.version}>{mod.version}</span>
        <Icon name="right" size={18} />
        <span className="content-new" title={update.versionNumber}>{update.versionNumber}</span>
        <IconButton icon="down" iconSize={18} className="content-toggle" label={t("build.updates.changes", { name: title })} aria-expanded={open} onClick={() => setOpen(!open)} />
      </Row>
      {open && <Changelog instance={instance} mod={mod} versionId={update.versionId} />}
    </div>
  );
}
