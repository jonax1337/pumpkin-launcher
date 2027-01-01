import { useQueries } from "@tanstack/react-query";
import { toast } from "sonner";
import { DeleteInstanceText } from "@/components/DeleteInstanceText";
import { derivePhase, isBusy, useInstanceBlockers } from "@/components/play/phase";
import { instanceStatusQuery } from "@/hooks/useInstances";
import { currentLanguage, useI18n } from "@/i18n";
import { ConfirmDialog, Dialog, DialogClose } from "@/ui";
import type { Instance } from "@/lib/types";
import { useGame } from "@/store/game";
import { useDeleteMany } from "./useBulkActions";

const NAMED = 3;

/** Die unter den gewählten, an denen gerade etwas arbeitet oder die laufen: Die lassen sich nicht löschen. */
function useBusy(targets: Instance[]): Instance[] {
  const statuses = useQueries({ queries: targets.map((instance) => instanceStatusQuery(instance.id)) });
  const installs = useGame((s) => s.installs);
  const launching = useGame((s) => s.launching);
  const blockerOf = useInstanceBlockers();
  return targets.filter(({ id }, index) =>
    !!blockerOf(id) || isBusy(derivePhase({ preparing: !!installs[id], launching: !!launching[id], crashed: false, status: statuses[index] })));
}

/** Rückfrage vor dem Löschen der Auswahl; läuft eine davon, sagt der Dialog stattdessen, warum es noch nicht geht. */
export function DeleteDialog({ targets, onClose, onDeleted }: { targets: Instance[]; onClose: () => void; onDeleted: () => void }) {
  const { t } = useI18n();
  const remove = useDeleteMany();
  const busy = useBusy(targets);
  const what = targets.length === 1 ? targets[0].name : t("library.instances", { n: targets.length });

  if (busy.length) {
    const rest = busy.length - NAMED;
    const names = new Intl.ListFormat(currentLanguage()).format([
      ...busy.slice(0, NAMED).map((instance) => instance.name),
      ...(rest > 0 ? [t("library.moreCount", { n: rest })] : []),
    ]);
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()} title={t("library.delete.busyTitle")} footer={<DialogClose autoFocus>{t("common.close")}</DialogClose>}>
        <p>{t(busy.length === 1 ? "library.delete.busy.one" : "library.delete.busy.other", { names })}</p>
      </Dialog>
    );
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={targets.length === 1 ? t("components.instance.deleteQuotedTitle", { name: what }) : t("library.delete.title", { n: targets.length })}
      text={<DeleteInstanceText instances={targets} />}
      cancelLabel={t("library.delete.keep")}
      pending={remove.isPending}
      onConfirm={() =>
        remove.mutate(targets.map((instance) => instance.id), {
          onSuccess: () => {
            toast.success(t("library.delete.done", { what }));
            onClose();
            onDeleted();
          },
        })
      }
    />
  );
}
