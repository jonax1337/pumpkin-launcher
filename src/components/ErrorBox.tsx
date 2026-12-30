import { useI18n } from "@/i18n";
import { Button, Icon } from "@/ui";
import { cn } from "@/lib/utils";

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Etwas ließ sich nicht laden: was, warum und, mit `onRetry`, der nächste Versuch. Ohne `title` steht die Meldung selbst vorn. */
export function ErrorBox({ error, title, onRetry, className }: { error: unknown; title?: string; onRetry?: () => void; className?: string }) {
  const { t } = useI18n();
  return (
    <div role="alert" className={cn("empty", className)}>
      <h2 className="flex items-center gap-2"><Icon name="error" />{title ?? message(error)}</h2>
      {title && <p>{message(error)}</p>}
      {onRetry && <Button icon="refresh" onClick={onRetry}>{t("common.retry")}</Button>}
    </div>
  );
}
