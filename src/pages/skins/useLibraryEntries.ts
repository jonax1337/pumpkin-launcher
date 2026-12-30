import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { skinKeys } from "@/hooks/queryKeys";
import { api } from "@/lib/api";
import { pixelSignature } from "@/lib/pixelSignature";
import type { LibrarySkin, SkinProfile } from "@/lib/types";
import type { LibraryEntry, WornSkin } from "./skinLooks";

const newestFirst = (a: LibrarySkin, b: LibrarySkin) => b.addedAt - a.addedAt;

/**
 * Der Fingerabdruck des getragenen Skins. Nach einem Wechsel gilt der alte, bis der neue gelesen ist, sonst verschwände die Figur kurz;
 * ein Bild, das sich nicht lesen lässt, zählt nicht mehr als „lädt“.
 */
export function useWornSkin(skin: SkinProfile["skin"] | undefined): { worn: WornSkin | undefined; reading: boolean } {
  const url = skin?.url;
  const signature = useQuery({
    queryKey: skinKeys.signature(url ?? ""), queryFn: () => pixelSignature(url!), enabled: url !== undefined,
    staleTime: Infinity, retry: false, placeholderData: keepPreviousData,
  });
  return { worn: skin && signature.data ? { signature: signature.data, variant: skin.variant } : undefined, reading: signature.isLoading };
}

/** Die Bibliothek, neueste zuerst, mit Texturen und Fingerabdrücken (Schlüssel aus hooks/queryKeys). */
export function useLibraryEntries(library: LibrarySkin[] | undefined): { entries: LibraryEntry[]; reading: boolean } {
  const skins = [...(library ?? [])].sort(newestFirst);
  // Die ID ist der SHA-1 der Datei: Textur und Fingerabdruck ändern sich nie.
  const textures = useQueries({
    queries: skins.map((skin) => ({ queryKey: skinKeys.texture(skin.id), queryFn: () => api.skinTexture(skin.id), staleTime: Infinity })),
  });
  const signatures = useQueries({
    queries: skins.map((skin, i) => ({
      queryKey: skinKeys.signature(skin.id), queryFn: () => pixelSignature(textures[i].data!), enabled: textures[i].data !== undefined,
      staleTime: Infinity, retry: false,
    })),
  });
  return {
    entries: skins.map((skin, i) => ({ skin, src: textures[i].data, signature: signatures[i].data })),
    reading: [...textures, ...signatures].some((query) => query.isLoading),
  };
}
