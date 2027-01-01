import { create } from "zustand";
import { persist } from "zustand/middleware";

interface PackImagesState {
  /** Adresse des Bildes je Modpack (`Quelle:Projekt`); `null`: Das Pack hat keines. */
  urls: Record<string, string | null>;
  remember: (pack: string, url: string | null) => void;
}

/** Zuletzt bekannte Bilder der Modpacks: So stehen sie beim Start gleich da, auch ohne Netz. */
export const usePackImages = create<PackImagesState>()(
  persist(
    (set) => ({
      urls: {},
      remember: (pack, url) => set((state) => (state.urls[pack] === url ? state : { urls: { ...state.urls, [pack]: url } })),
    }),
    { name: "launcher-pack-images", version: 1, partialize: ({ urls }) => ({ urls }) },
  ),
);
