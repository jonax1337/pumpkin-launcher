import { create } from "zustand";
import { NO_FILTERS, type LibraryFilters } from "./libraryModel";

/** Suche und Filter überleben den Besuch in einer Instanz: „Zurück“ findet die Bibliothek, wie sie war. */
export const useLibraryFilters = create<LibraryFilters>(() => NO_FILTERS);

export const setFilters = (patch: Partial<LibraryFilters>) => useLibraryFilters.setState(patch);
export const resetFilters = () => useLibraryFilters.setState(NO_FILTERS);
