import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { skinKeys } from "@/hooks/queryKeys";
import { t } from "@/i18n";
import { toastUndo } from "@/ui";
import { api } from "@/lib/api";
import type { Cape } from "@/lib/types";
import type { Outfit } from "./skinLooks";

type Wear = { accountId: string; change: Outfit; undo?: Outfit; message: string };

/** Die Meldung nennt den Skin, ohne Skinwechsel den Umhang. */
export function wornMessage({ skin, capeId }: Outfit, capes: Cape[]) {
  if (skin) return t("hooks.skin.nowWearing", { name: skin.name });
  const cape = capes.find((c) => c.id === capeId);
  return cape ? t("hooks.skin.nowWearingCape", { name: cape.alias }) : t("hooks.skin.capeRemoved");
}

/** Zieht Skin und Umhang in einem Zug an, mit dem Weg zurück, wo es einen gibt. */
export function useWearOutfit() {
  const qc = useQueryClient();
  const wear = useMutation({
    mutationFn: async ({ accountId, change: { skin, capeId } }: Wear) => {
      if (skin === null) await api.skinReset(accountId);
      else if (skin) await api.skinUpload(accountId, skin.id);
      if (capeId !== undefined) await api.skinCape(accountId, capeId);
    },
    onSuccess: (_, { accountId, undo, message }) => {
      if (!undo) return void toast.success(message);
      toastUndo(message, () => wear.mutate({ accountId, change: undo, message: t("skins.restored") }));
    },
    // Auch nach einem halben Erfolg (Skin ja, Umhang nein) zeigt die Seite den Stand des Kontos.
    onSettled: (_, __, { accountId }) => qc.invalidateQueries({ queryKey: skinKeys.profile(accountId) }),
  });
  return wear;
}
