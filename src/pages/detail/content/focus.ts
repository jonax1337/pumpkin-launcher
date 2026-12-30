/** Frames, die Fokus-Versuche auf ein noch unsichtbares Ziel warten (neue Zeilen, Menüs). */
const FOCUS_RETRY_FRAMES = 60;

/**
 * Fokus setzen, sobald das Ziel sichtbar ist: Umsortierte Zeilen erscheinen erst nach dem optimistischen Update, Menüs geben den
 * Fokus einen Takt später ab.
 */
export function focusSoon(find: () => HTMLElement | null | undefined) {
  let failed = 0;
  const attempt = () => {
    const el = find();
    if (el?.isConnected && el.checkVisibility()) el.focus({ focusVisible: true } as FocusOptions);
    else if (++failed < FOCUS_RETRY_FRAMES) requestAnimationFrame(attempt);
  };
  setTimeout(attempt, 0);
}

/** Die Zeile verschwindet gleich: Der Fokus geht zur nächsten, die bleibt, sonst zur vorigen. */
export function focusAfterRemoving(modId: string) {
  const rows = [...document.querySelectorAll<HTMLElement>(".content-row")];
  const at = rows.findIndex((row) => row.dataset.mod === modId);
  const others = [...rows.slice(at + 1), ...rows.slice(0, Math.max(at, 0)).reverse()];
  focusSoon(() => (rows[at]?.isConnected ? null : others.find((row) => row.isConnected)?.querySelector<HTMLElement>("[role=checkbox], .more")));
}
