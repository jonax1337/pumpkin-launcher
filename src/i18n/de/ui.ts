import type { Dict } from "../types.ts";

/** Wörterbuch des ui-Bereichs (src/ui, src/app): deutsche Texte aus der Oberfläche. */
export const ui = {
  // ---------- Navigation und Fenstertitel ----------
  "ui.nav.home": "Start",
  "ui.nav.library": "Bibliothek",
  "ui.nav.discover": "Entdecken",
  "ui.nav.skins": "Skins",
  "ui.nav.announcements": "Neuigkeiten",
  "ui.nav.announcementsBadgeAria": "{name}, {count} ungelesen",
  "ui.nav.mainAreas": "Hauptbereiche",
  "ui.pageTitle.notFound": "Seite nicht gefunden",

  // ---------- Aufgaben (Fensterleiste) ----------
  "ui.tasks.title": "Aufgaben",
  "ui.tasks.ariaRunning.one": "1 Aufgabe läuft",
  "ui.tasks.ariaRunning.other": "Aufgaben, {count} laufen",
  "ui.tasks.clearDone": "Fertige entfernen",
  "ui.tasks.loadingContents": "Inhalte laden",

  // ---------- Fenster ----------
  "ui.window.minimize": "Minimieren",
  "ui.window.maximize": "Maximieren",
  "ui.titlebar.updateAvailable": "Update verfügbar",
  "ui.offline.label": "Offline",

  // ---------- Rückmeldungen ----------
  "ui.toast.containerAria": "Benachrichtigungen",
  "ui.dialog.pending": "Einen Moment",

  // ---------- Felder ----------
  "ui.field.optional": "(optional)",
  "ui.search.clear": "Suche leeren",
  "ui.select.placeholder": "Keine Auswahl",

  "ui.context.cut": "Ausschneiden",
  "ui.context.copy": "Kopieren",
  "ui.context.paste": "Einfügen",
  "ui.context.selectAll": "Alles auswählen",
  "ui.context.refresh": "Aktualisieren",
  "ui.context.editFailed": "Text konnte nicht bearbeitet werden",

  // ---------- Listen ----------
  "ui.list.undo": "Rückgängig",

  // ---------- Speicher und Schalter ----------
  "ui.memory.label": "Arbeitsspeicher",

  // ---------- Tastaturkürzel ----------
  "ui.skipToContent": "Zum Inhalt springen",
  "ui.pageError": "Diese Seite ließ sich nicht anzeigen",
  "ui.shortcut.ctrl": "Strg",
  "ui.shortcut.title": "Tastaturkürzel",
} satisfies Dict;
