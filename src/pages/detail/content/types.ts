import type { Mod } from "@/lib/types";

/** Hinweis zu einem Inhalt mit dem Weg, ihn zu beheben. `text` passt in die Zeile, `detail` erklärt mehr. */
export type Warn = { text: string; detail?: string; actionLabel: string; fix: () => void };

/** Ein Inhalt mit den Namen derer, die ihn brauchen. */
export type ContentEntry = { mod: Mod; owners: string[] };

/** Was ein Update oder Versionswechsel an der Inhaltsliste geändert hat; `text` sagt es dem Nutzer („3 Inhalte aktualisiert“). */
export type AppliedChange = { before: Mod[]; after: Mod[]; text: string };
