import { useId } from "react";
import { useI18n } from "@/i18n";
import { Part, TextArea } from "@/ui";
import { NOTES_MAX_LENGTH, type Instance } from "@/lib/types";
import { useSaveInstance } from "./useSaveInstance";
import { useTextDraft } from "./useTextDraft";

/** Eigene Notizen zur Instanz; gespeichert wird beim Verlassen des Felds oder der Seite. */
export function NotesSection({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const save = useSaveInstance(instance);
  const notes = useTextDraft(instance.notes, (text) => save({ notes: text }));
  const titleId = useId();
  return (
    <>
      <Part id={titleId} title={t("detail.settings.notesSection")} />
      <TextArea
        className="setup-notes"
        aria-labelledby={titleId}
        value={notes.value}
        maxLength={NOTES_MAX_LENGTH}
        placeholder={t("instanceSettings.notes.placeholder")}
        readOnly={locked}
        onChange={(e) => notes.setValue(e.target.value)}
        onBlur={notes.flush}
      />
    </>
  );
}
