import { ui as deUi } from "../de/ui.ts";

/** English dictionary for the ui area — must define exactly the same keys as the German one. */
export const ui: typeof deUi = {
  // ---------- Navigation and window title ----------
  "ui.nav.home": "Home",
  "ui.nav.library": "Library",
  "ui.nav.discover": "Discover",
  "ui.nav.skins": "Skins",
  "ui.nav.announcements": "News",
  "ui.nav.announcementsBadgeAria": "{name}, {count} unread",
  "ui.nav.mainAreas": "Main areas",
  "ui.pageTitle.notFound": "Page not found",

  // ---------- Tasks (title bar) ----------
  "ui.tasks.title": "Tasks",
  "ui.tasks.ariaRunning.one": "1 task running",
  "ui.tasks.ariaRunning.other": "Tasks, {count} running",
  "ui.tasks.clearDone": "Clear finished",
  "ui.tasks.loadingContents": "Loading content",

  // ---------- Window ----------
  "ui.window.minimize": "Minimize",
  "ui.window.maximize": "Maximize",
  "ui.titlebar.updateAvailable": "Update available",
  "ui.offline.label": "Offline",

  // ---------- Feedback ----------
  "ui.toast.containerAria": "Notifications",
  "ui.dialog.pending": "One moment",

  // ---------- Fields ----------
  "ui.field.optional": "(optional)",
  "ui.search.clear": "Clear search",
  "ui.select.placeholder": "No selection",

  "ui.context.cut": "Cut",
  "ui.context.copy": "Copy",
  "ui.context.paste": "Paste",
  "ui.context.selectAll": "Select all",
  "ui.context.refresh": "Refresh",
  "ui.context.editFailed": "Could not edit text",

  // ---------- Lists ----------
  "ui.list.undo": "Undo",

  // ---------- Memory and switches ----------
  "ui.memory.label": "Memory",

  // ---------- Keyboard shortcuts ----------
  "ui.skipToContent": "Skip to content",
  "ui.pageError": "This page couldn’t be shown",
  "ui.shortcut.ctrl": "Ctrl",
  "ui.shortcut.title": "Keyboard shortcuts",
};
