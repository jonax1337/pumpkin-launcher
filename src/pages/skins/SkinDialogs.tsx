import { NameDialog } from "@/components/NameDialog";
import { useAddPlayerSkin, useDeleteSkin, useResetSkin, useUpdateSkin } from "@/hooks/useSkins";
import { useI18n } from "@/i18n";
import { ConfirmDialog } from "@/ui";
import { errorMessage } from "@/lib/errors";
import type { LibrarySkin } from "@/lib/types";

export type SkinDialog =
  | { kind: "player" }
  | { kind: "rename" | "delete"; skin: LibrarySkin }
  | { kind: "reset"; accountId: string };

/** Minecraft-Spielernamen sind höchstens 16 Zeichen lang. */
const MAX_PLAYER_NAME_LEN = 16;
const MAX_SKIN_NAME_LEN = 64;

/** Fragt nach einem Spielernamen und legt den Skin, den dieser Spieler trägt, in der Bibliothek ab. */
function PlayerSkinDialog({ onAdded, onClose }: { onAdded: (skin: LibrarySkin) => void; onClose: () => void }) {
  const { t } = useI18n();
  const add = useAddPlayerSkin();
  return (
    <NameDialog
      title={t("skins.playerTitle")}
      label={t("pages.skins.playerField")}
      help={t("pages.skins.playerHelp")}
      error={add.error ? errorMessage(add.error) : undefined}
      initial=""
      maxLength={MAX_PLAYER_NAME_LEN}
      pending={add.isPending}
      confirm={{ label: t("common.add"), pending: t("pages.skins.playerLoading") }}
      onSubmit={(name) =>
        add.mutate(name, {
          onSuccess: (skin) => {
            onAdded(skin);
            onClose();
          },
        })
      }
      onClose={onClose}
    />
  );
}

function RenameDialog({ skin, onClose }: { skin: LibrarySkin; onClose: () => void }) {
  const { t } = useI18n();
  const update = useUpdateSkin();
  return (
    <NameDialog
      title={t("pages.skins.renameTitle")}
      label={t("common.name")}
      initial={skin.name}
      maxLength={MAX_SKIN_NAME_LEN}
      pending={update.isPending}
      confirm={{ label: t("common.rename"), pending: t("components.common.saving") }}
      onSubmit={(name) => update.mutate({ id: skin.id, name, variant: skin.variant }, { onSuccess: onClose })}
      onClose={onClose}
    />
  );
}

/** Die Datei lässt sich danach nicht zurückholen, daher die Rückfrage. */
function DeleteDialog({ skin, onClose }: { skin: LibrarySkin; onClose: () => void }) {
  const { t } = useI18n();
  const remove = useDeleteSkin();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("components.instance.deleteQuotedTitle", { name: skin.name })}
      text={t("pages.skins.deleteText")}
      pending={remove.isPending}
      onConfirm={() => remove.mutate(skin.id, { onSuccess: onClose })}
    />
  );
}

/** Der getragene Skin ist danach weg, wenn er nicht in der Bibliothek liegt. */
function ResetDialog({ accountId, onReset, onClose }: { accountId: string; onReset?: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const reset = useResetSkin();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("pages.skins.useDefaultTitle")}
      text={t("pages.skins.useDefaultText")}
      confirmLabel={t("pages.skins.useDefaultConfirm")}
      pending={reset.isPending}
      onConfirm={() =>
        reset.mutate({ accountId }, {
          onSuccess: () => {
            // Die Figur zeigt danach wieder, was getragen wird.
            onReset?.();
            onClose();
          },
        })
      }
    />
  );
}

export function SkinDialogs({ dialog, onAdded, onReset, onClose }: {
  dialog: SkinDialog | null;
  onAdded: (skin: LibrarySkin) => void;
  /** Nur die Skins-Seite bietet den Standardskin an. */
  onReset?: () => void;
  onClose: () => void;
}) {
  switch (dialog?.kind) {
    case "player":
      return <PlayerSkinDialog onAdded={onAdded} onClose={onClose} />;
    case "rename":
      return <RenameDialog key={dialog.skin.id} skin={dialog.skin} onClose={onClose} />;
    case "delete":
      return <DeleteDialog skin={dialog.skin} onClose={onClose} />;
    case "reset":
      return <ResetDialog accountId={dialog.accountId} onReset={onReset} onClose={onClose} />;
    default:
      return null;
  }
}
