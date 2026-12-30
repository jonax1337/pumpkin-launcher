/** Offener Dialog, auch Rückfrage und Vollbild; Menüs und Auswahllisten zählen nicht. */
export const dialogOpen = () => !!document.querySelector(":is([role=alertdialog], [role=dialog])[data-state=open]");
