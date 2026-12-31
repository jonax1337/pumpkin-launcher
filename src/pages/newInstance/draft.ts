/*
 * Der Entwurf von „Neue Instanz“: Was man selbst gebaut und getippt hat, übersteht das Verlassen der Seite, bis etwas angelegt ist.
 * Er gilt nur für diese Sitzung. Ohne Laufzeit-Importe, damit node es prüfen kann.
 */
const KEPT = ["step", "seen", "version", "loader", "build", "mods", "landscape", "memory", "previews", "named", "name"];

let draft = new URLSearchParams();

/** Die Angaben der Seite: die der Adresse, sonst die des Entwurfs. */
export function withDraft(address: URLSearchParams): URLSearchParams {
  const params = new URLSearchParams(draft);
  address.forEach((value, key) => params.set(key, value));
  return params;
}

/** Ändert die Angaben (`null` entfernt eine) und merkt sie im Entwurf; gibt zurück, was in die Adresse gehört. */
export function changeDraft(address: URLSearchParams, changes: Record<string, string | null>): URLSearchParams {
  const next = withDraft(address);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) next.delete(key);
    else next.set(key, value);
  }
  draft = new URLSearchParams([...next].filter(([key]) => KEPT.includes(key)));
  return next;
}

export function clearDraft() {
  draft = new URLSearchParams();
}
