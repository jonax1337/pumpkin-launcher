import type { ReactNode } from "react";
import type { Instance } from "@/lib/types";
import type { Landscape } from "@/stage/landscapes";

/** Eine Instanz, die „Anlegen“ gerade anlegen würde. */
export interface Plan {
  /** Woraus sie entsteht (Modpack, Vorlage …); ein getippter Name gilt nur dafür. */
  id: string;
  /** Vorschlag für den Namen. */
  name: string;
  landscape: Landscape;
  facts: string[];
}

/** Eine angelegte Instanz und die Landschaft, mit der sie auf der Bühne stand. */
export interface Created {
  instance: Instance;
  landscape: Landscape;
  /** Es fehlt noch etwas; „Anlegen und spielen“ startet sie dann nicht. */
  incomplete?: boolean;
}

/** Was jeder Weg vom Rahmen der Seite bekommt. */
export interface WayContext {
  /** Kennung der Vorgänge dieser Seite. */
  target: string;
  params: URLSearchParams;
  /** Ändert Angaben der Adresse; `null` entfernt eine. */
  patch: (changes: Record<string, string | null>) => void;
  /** Namen, die schon vergeben sind. */
  names: string[];
  /** Alle Landschaften, die am seltensten benutzten zuerst. */
  fresh: Landscape[];
}

/** Ein Weg zur neuen Instanz: ein Reiter des Bogens. */
export interface Way {
  /** Leer, solange noch etwas fehlt; mehrere, wenn man mehrere Instanzen auf einmal übernimmt. */
  plans: Plan[];
  /** Es fehlt noch eine Antwort, ohne die sich nichts anlegen lässt. */
  blocked?: boolean;
  /** Kennung des Vorgangs, der gerade anlegt. */
  target: string;
  /** Legt an; `name` gilt für eine einzelne Instanz. Leer, wenn es nicht geklappt hat (gemeldet ist das dann schon). */
  create: (name: string) => Promise<Created[]>;
  content: ReactNode;
  /** Die beschrifteten Schichten des aufgeklappten Modells; ohne sie steht das Modell geschlossen da. */
  rail?: () => ReactNode;
  /** Einen Schritt innerhalb des Wegs zurück; fehlt am ersten. */
  back?: () => void;
  /** Eigene Zählung, wo ein Vorgang aus mehreren Downloads besteht. */
  parts?: { done: number; total: number } | null;
}
