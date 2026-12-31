import type { Dict } from "../types.ts";

/** Wörterbuch der Seitenbereiche: Start, 404, Bibliothek, Entdecken, Skins, Instanz-Detail, Einstellungen. */
export const pages = {
  // Startseite
  "pages.home.loadErrorTitle": "Deine Instanzen konnten nicht geladen werden",

  // Ankündigungen
  "pages.announcements.category": "Auf GitHub",
  "pages.announcements.loading": "Beiträge werden geladen …",
  "pages.announcements.refreshing": "Beiträge werden aktualisiert …",
  "pages.announcements.loadingMore": "Weitere Beiträge werden geladen …",
  "pages.announcements.loadError": "Beiträge konnten nicht geladen werden",
  "pages.announcements.refreshError": "Beiträge konnten nicht aktualisiert werden",
  "pages.announcements.moreError": "Weitere Beiträge konnten nicht geladen werden",
  "pages.announcements.emptyTitle": "Noch keine Beiträge",
  "pages.announcements.emptyBody": "In dieser GitHub-Kategorie sind noch keine Beiträge veröffentlicht.",
  "pages.announcements.unread": "Ungelesen",
  "pages.announcements.markRead": "Als gelesen markieren",
  "pages.announcements.markUnread": "Als ungelesen markieren",

  // 404-Seite
  "pages.notFound.backToHome": "Zum Start",
  "pages.notFound.body": "Diese Adresse gibt es in Pumpkin Launcher nicht (mehr).",

  // Bibliothek
  "pages.instances.colLastPlayed": "Zuletzt gespielt",
  "pages.instances.colPlaytime": "Spielzeit",
  "pages.instances.resultCount.one": "{shown} von {total} Instanz",
  "pages.instances.resultCount.other": "{shown} von {total} Instanzen",
  "pages.instances.loadErrorTitle": "Die Bibliothek konnte nicht geladen werden",
  "pages.instances.resetSearch": "Suche und Filter zurücksetzen",
  "pages.instances.pick": "Auswählen",
  "pages.instances.selectInstance": "{name} auswählen",
  "pages.instances.selectAll": "Alle auswählen",
  "pages.instances.selectionBar": "Aktionen für die Auswahl",
  "pages.instances.exportManyTask": "Auswahl exportieren ({n})",
  "pages.instances.exportManyDone": "Auswahl exportiert ({n})",
  "pages.instances.sortCreated": "Erstellt",
  "pages.instances.viewList": "Liste",

  // Entdecken
  "pages.discover.sortRelevance": "Relevanz",
  "pages.discover.sortDownloads": "Meiste Downloads",
  "pages.discover.sortFollows": "Beliebt bei Spielern",
  "pages.discover.sortNewest": "Neueste",
  "pages.discover.olderVersions": "Ältere Versionen",
  "pages.discover.filterByCategory": "Nach Kategorie {name} filtern",

  // Skins
  "pages.skins.loadErrorTitle": "Dein Skin konnte nicht geladen werden",
  "pages.skins.variant.classic": "Klassisch",
  "pages.skins.variant.slim": "Schlank",
  "pages.skins.variant.classic.tip": "Breite Arme (4 Pixel), das Steve-Modell",
  "pages.skins.variant.slim.tip": "Schmale Arme (3 Pixel), das Alex-Modell",
  "pages.skins.useDefault": "Standardskin verwenden",
  "pages.skins.useDefaultTitle": "Standardskin verwenden?",
  "pages.skins.useDefaultText": "Dein jetziger Skin geht dabei verloren. Speichere ihn vorher in der Bibliothek, wenn du ihn behalten willst.",
  "pages.skins.useDefaultConfirm": "Standardskin setzen",
  "pages.skins.noCapesHint": "Dieses Konto hat keine Umhänge.",
  "pages.skins.capeField": "Umhang",
  "pages.skins.capesTitle": "Umhänge",
  "pages.skins.fileDialogSkin": "Skin",
  "pages.skins.addSkin": "Skin hinzufügen",
  "pages.skins.playerField": "Spielername",
  "pages.skins.playerHelp": "Lädt den Skin, den dieser Spieler gerade trägt. Das geht ohne Konto.",
  "pages.skins.playerLoading": "Lädt",
  "pages.skins.emptyTitle": "Noch keine Skins",
  "pages.skins.deleteText": "Der Skin verschwindet aus deiner Bibliothek. Was du gerade trägst, bleibt.",
  "pages.skins.using": "Wird gesetzt",
  "pages.skins.renameTitle": "Skin umbenennen",
  "pages.skins.dropAllowed": "Skins sind PNG-Dateien mit 64×64 oder 64×32 Pixeln.",

  // Instanz-Detail (Kopf, Tabliste)
  "pages.detail.loadErrorTitle": "Diese Instanz konnte nicht geladen werden",

  // Einstellungen
  "pages.settings.tabGame": "Spiel",
  "pages.settings.langGerman": "Deutsch",
  "pages.settings.langEnglish": "English",
  "pages.settings.textSizeLabel": "Textgröße",
  "pages.settings.textSizeNormal": "Normal",
  "pages.settings.textSizeLarge": "Groß",
  "pages.settings.textSizeLarger": "Größer",
  "pages.settings.textSizeNow": "Textgröße: {size}",
  "pages.settings.textSizeMax": "Textgröße: {size}, das ist die größte",
  "pages.settings.textSizeMin": "Textgröße: {size}, das ist die kleinste",
  "pages.settings.shortcutsButton": "Tastaturkürzel anzeigen",
  "pages.settings.aboutSources": "Inhalte und Modpacks kommen von Modrinth, CurseForge, FTB und Technic. Minecraft ist eine Marke von Mojang.",
} satisfies Dict;
