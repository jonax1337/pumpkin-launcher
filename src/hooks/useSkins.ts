import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { t } from "@/i18n";
import { api } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import type { LibrarySkin, SkinVariant } from "@/lib/types";
import { skinKeys } from "./queryKeys";
import { SKIN_PROFILE_STALE_MS } from "./staleTimes";

const libraryQuery = { queryKey: skinKeys.library, queryFn: api.skinLibrary };

export function useSkinLibrary() {
  return useQuery(libraryQuery);
}

/** Bild eines Skins. Die ID ist der SHA-1 der Datei: Es ändert sich nie. */
export const textureQuery = (id: string) => ({ queryKey: skinKeys.texture(id), queryFn: () => api.skinTexture(id), staleTime: Infinity });

/** Liest die Bibliothek samt Bildern schon, wenn jemand auf „Skins“ zeigt. */
export async function prefetchSkinLibrary() {
  await queryClient.prefetchQuery(libraryQuery);
  queryClient.getQueryData<LibrarySkin[]>(skinKeys.library)?.forEach(({ id }) => void queryClient.prefetchQuery(textureQuery(id)));
}

/** Aktueller Skin und Umhänge eines Microsoft-Kontos; ohne Konto keine Anfrage. */
export function useSkinProfile(accountId: string | null) {
  return useQuery({
    queryKey: skinKeys.profile(accountId ?? ""),
    queryFn: () => api.skinProfile(accountId!),
    enabled: accountId != null,
    staleTime: SKIN_PROFILE_STALE_MS,
    retry: false,
  });
}

/** `first` läuft, bevor die Bibliothek neu lädt. `ownError`: Wer aufruft, zeigt den Fehler selbst. */
function useLibraryChange<V, R>(change: (v: V) => Promise<R>, done?: (result: R) => string, first?: (result: R) => void, ownError = false) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: change,
    meta: { ownErrorToast: ownError },
    onSuccess: (result) => {
      first?.(result);
      if (done) toast.success(done(result));
      return qc.invalidateQueries({ queryKey: skinKeys.library, exact: true });
    },
  });
}

const inLibrary = (skin: LibrarySkin) => t("hooks.skin.inLibrary", { name: skin.name });

export const useAddSkin = () => useLibraryChange(api.skinAdd, inLibrary);

/** Der Fehler gehört unter das Namensfeld des Dialogs, nicht in eine Meldung daneben. */
export const useAddPlayerSkin = () => useLibraryChange(api.skinAddPlayer, inLibrary, undefined, true);

export const useUpdateSkin = () =>
  useLibraryChange(({ id, name, variant }: { id: string; name: string; variant: SkinVariant }) => api.skinUpdate(id, name, variant));

export const useDeleteSkin = () => useLibraryChange(api.skinDelete);

export const useSaveActiveSkin = (first?: (skin: LibrarySkin) => void) =>
  useLibraryChange(({ accountId, name }: { accountId: string; name: string }) => api.skinSaveActive(accountId, name), inLibrary, first);

/** Änderung am Profil bei Minecraft; danach zeigt die Seite den neuen Stand des Kontos. */
function useProfileChange<V extends { accountId: string }>(change: (v: V) => Promise<void>, done: (v: V) => string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: (_, v) => {
      toast.success(done(v));
      return qc.invalidateQueries({ queryKey: skinKeys.profile(v.accountId) });
    },
  });
}

export const useResetSkin = () =>
  useProfileChange(({ accountId }: { accountId: string }) => api.skinReset(accountId), () => t("hooks.skin.wearingDefault"));

