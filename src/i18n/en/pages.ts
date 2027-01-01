import { pages as dePages } from "../de/pages.ts";

/** Englische Seitenbereiche; muss exakt dieselben Schlüssel wie das deutsche Wörterbuch definieren. */
export const pages: typeof dePages = {
  // Startseite
  "pages.home.loadErrorTitle": "Your instances couldn’t be loaded",

  // Ankündigungen
  "pages.announcements.category": "On GitHub",
  "pages.announcements.loading": "Loading posts …",
  "pages.announcements.refreshing": "Refreshing posts …",
  "pages.announcements.loadingMore": "Loading more posts …",
  "pages.announcements.loadError": "Posts couldn’t be loaded",
  "pages.announcements.refreshError": "Posts couldn’t be refreshed",
  "pages.announcements.moreError": "More posts couldn’t be loaded",
  "pages.announcements.emptyTitle": "No posts yet",
  "pages.announcements.emptyBody": "No posts have been published in this GitHub category yet.",
  "pages.announcements.unread": "Unread",
  "pages.announcements.markRead": "Mark as read",
  "pages.announcements.markUnread": "Mark as unread",

  // 404-Seite
  "pages.notFound.backToHome": "Back to home",
  "pages.notFound.body": "This address doesn’t exist in Pumpkin Launcher (anymore).",

  // Bibliothek
  "pages.instances.colLastPlayed": "Last played",
  "pages.instances.colPlaytime": "Playtime",
  "pages.instances.resultCount.one": "{shown} of {total} instance",
  "pages.instances.resultCount.other": "{shown} of {total} instances",
  "pages.instances.loadErrorTitle": "The library couldn’t be loaded",
  "pages.instances.resetSearch": "Reset search and filters",
  "pages.instances.pick": "Select",
  "pages.instances.selectInstance": "Select {name}",
  "pages.instances.selectAll": "Select all",
  "pages.instances.selectionBar": "Actions for the selection",
  "pages.instances.exportManyTask": "Exporting selection ({n})",
  "pages.instances.exportManyDone": "Selection exported ({n})",
  "pages.instances.sortCreated": "Created",
  "pages.instances.viewList": "List",

  // Entdecken
  "pages.discover.sortRelevance": "Relevance",
  "pages.discover.sortDownloads": "Most downloads",
  "pages.discover.sortFollows": "Popular with players",
  "pages.discover.sortNewest": "Newest",
  "pages.discover.olderVersions": "Older versions",
  "pages.discover.filterByCategory": "Filter by category {name}",

  // Skins
  "pages.skins.loadErrorTitle": "Your skin couldn’t be loaded",
  "pages.skins.variant.classic": "Classic",
  "pages.skins.variant.slim": "Slim",
  "pages.skins.variant.classic.tip": "Wide arms (4 pixels), the Steve model",
  "pages.skins.variant.slim.tip": "Narrow arms (3 pixels), the Alex model",
  "pages.skins.useDefault": "Use default skin",
  "pages.skins.useDefaultTitle": "Use the default skin?",
  "pages.skins.useDefaultText": "Your current skin will be lost. Save it to your library first if you want to keep it.",
  "pages.skins.useDefaultConfirm": "Use default skin",
  "pages.skins.noCapesHint": "This account has no capes.",
  "pages.skins.capeField": "Cape",
  "pages.skins.capesTitle": "Capes",
  "pages.skins.fileDialogSkin": "Skin",
  "pages.skins.addSkin": "Add skin",
  "pages.skins.playerField": "Player name",
  "pages.skins.playerHelp": "Loads the skin this player is wearing right now. No account needed.",
  "pages.skins.playerLoading": "Loading",
  "pages.skins.emptyTitle": "No skins yet",
  "pages.skins.deleteText": "The skin disappears from your library. What you’re wearing stays on.",
  "pages.skins.using": "Applying…",
  "pages.skins.renameTitle": "Rename skin",
  "pages.skins.dropAllowed": "Skins are PNG files of 64×64 or 64×32 pixels.",

  // Instanz-Detail (Kopf, Tabliste)
  "pages.detail.loadErrorTitle": "This instance couldn’t be loaded",

  // Einstellungen
  "pages.settings.tabGame": "Game",
  "pages.settings.langGerman": "Deutsch",
  "pages.settings.langEnglish": "English",
  "pages.settings.textSizeLabel": "Text size",
  "pages.settings.textSizeNormal": "Normal",
  "pages.settings.textSizeLarge": "Large",
  "pages.settings.textSizeLarger": "Larger",
  "pages.settings.textSizeNow": "Text size: {size}",
  "pages.settings.textSizeMax": "Text size: {size}, already the largest",
  "pages.settings.textSizeMin": "Text size: {size}, already the smallest",
  "pages.settings.shortcutsButton": "Show keyboard shortcuts",
  "pages.settings.aboutSources": "Content and modpacks come from Modrinth, CurseForge, FTB and Technic. Minecraft is a trademark of Mojang.",
};
