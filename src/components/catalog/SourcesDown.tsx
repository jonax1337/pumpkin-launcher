import { useI18n } from "@/i18n";
import { Button, Note } from "@/ui";
import { SOURCES, type Source } from "@/lib/content-types";
import { listed } from "./labels";

/** Hinweis über einer Trefferliste, wenn Quellen nicht antworten. */
export function SourcesDown({ failed, retrying, onRetry }: { failed: Source[]; retrying: boolean; onRetry: () => void }) {
  const { t } = useI18n();
  if (!failed.length) return null;
  const sources = listed(failed.map((source) => SOURCES[source].label));
  return (
    <Note tone="warn" role="status" actions={<Button disabled={retrying} onClick={onRetry}>{t("common.retry")}</Button>}>
      <b>{t(failed.length === 1 ? "discover.note.sourceDown.one" : "discover.note.sourceDown.other", { sources })}</b> {t("discover.note.sourceDownText")}
    </Note>
  );
}
