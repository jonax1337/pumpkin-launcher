import { toast } from "sonner";
import { useNavigate } from "react-router";
import { ErrorBox } from "@/components/ErrorBox";
import { useFileDrop } from "@/hooks/useFileDrop";
import { useAddDatapacks, useDatapacks, useRemoveDatapack } from "@/hooks/useWorlds";
import { useI18n, type TKey } from "@/i18n";
import { Button, Dialog, DialogClose, Icon, IconButton, Row, Skel } from "@/ui";
import { api } from "@/lib/api";
import { TYPE_LABEL_KEYS } from "@/lib/catalog";
import { discoverUrl } from "@/lib/routes";
import { toastError } from "@/lib/toast";
import type { Datapack, Instance, World } from "@/lib/types";
import { rejectedFileToast } from "../dropFiles";

const isZip = (path: string) => /\.zip$/i.test(path);

/** Was `level.dat` über ein Datenpaket sagt; schalten kann es nur das Spiel. */
const stateKey = ({ enabled }: Datapack): TKey =>
  enabled == null ? "detail.worlds.packNotLoaded" : enabled ? "detail.worlds.packActive" : "detail.worlds.packOff";

/** Datenpakete einer Welt: eigene Zips (Auswahl oder aufs Fenster ziehen), Katalog in „Entdecken“, Papierkorb. */
export function DatapacksDialog({ instance, world, locked, onClose }: {
  instance: Instance; world: World; locked: boolean; onClose: () => void;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const packs = useDatapacks(instance.id, world.id);
  const add = useAddDatapacks(instance.id, world.id);
  const remove = useRemoveDatapack(instance.id, world.id);
  const dragging = useFileDrop(true, take);

  function take(paths: string[]) {
    if (locked) return void toast.error(t("detail.busy.jobRunning"));
    const other = paths.find((path) => !isZip(path));
    if (other) rejectedFileToast(other, t("detail.worlds.packsAllowed"));
    const zips = paths.filter(isZip);
    if (zips.length) add.mutate(zips);
  }

  async function pick() {
    const picked = await api.pickPaths({ multiple: true, filters: [{ name: t(TYPE_LABEL_KEYS.datapack), extensions: ["zip"] }] });
    if (picked.length) take(picked);
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      width={620}
      title={t("worlds.datapacksOf", { name: world.name })}
      footer={
        <>
          <DialogClose>{t("common.close")}</DialogClose>
          {/* Eigene Dateien gibt es nur in der App: Der Browser liefert keine Pfade. */}
          {api.capabilities.pickPaths && (
            <Button disabled={locked || add.isPending} onClick={() => void pick().catch(toastError)}>{t("worlds.addFile")}</Button>
          )}
          <Button look="strong" disabled={locked} onClick={() => navigate(discoverUrl({ tab: "datapack", instance: instance.id, world: world.id }))}>
            {t("worlds.searchInDiscover")}
          </Button>
        </>
      }
    >
      <p className="worlds-lead">{t("worlds.datapacksLead")}</p>
      {dragging ? (
        <p className="worlds-drop">{t("detail.drop.releaseToAdd")}</p>
      ) : packs.isPending ? (
        <Skel className="h-24" />
      ) : packs.isError ? (
        <ErrorBox title={t("detail.worlds.packsLoadError")} error={packs.error} onRetry={() => void packs.refetch()} />
      ) : packs.data.length === 0 ? (
        <p>{t("worlds.noDatapacks")}</p>
      ) : (
        packs.data.map((pack) => (
          <Row key={pack.id} className="worlds-pack">
            <span className="ico blank"><Icon name="package" /></span>
            <div className="main">
              <b title={pack.name}>{pack.name}</b>
              <small>
                <span>{t(stateKey(pack))}</span>
                {pack.description && <span title={pack.description}>{pack.description}</span>}
              </small>
            </div>
            <IconButton icon="trash" label={t("detail.worlds.packTrashAria", { name: pack.name })} disabled={locked || remove.isPending} onClick={() => remove.mutate(pack)} />
          </Row>
        ))
      )}
    </Dialog>
  );
}
