import { useState } from "react";
import { useCommitOnUnmount } from "@/hooks/useCommitOnUnmount";

/** Textfeld, das beim Verlassen des Felds oder der Seite speichert; ändert sich der Wert von außen, zieht es nach. */
export function useTextDraft(saved: string, commit: (text: string) => void) {
  const [value, setValue] = useState(saved);
  const [synced, setSynced] = useState(saved);
  if (saved !== synced) {
    setSynced(saved);
    setValue(saved);
  }
  const flush = () => {
    if (value !== saved) commit(value);
  };
  useCommitOnUnmount(flush);
  return { value, setValue, flush };
}
