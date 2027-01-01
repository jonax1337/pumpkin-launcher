import type { ReactNode } from "react";
import { useI18n } from "@/i18n";
import { Button } from "@/ui";

/** Vom Katalog ließ sich etwas nicht laden: die Liste oder ein Projekt. `children` sind weitere Wege neben dem neuen Versuch. */
export function LoadError({ title, error, onRetry, children }: { title: string; error: Error; onRetry: () => void; children?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="empty" role="alert">
      <h2>{title}</h2>
      <p>{t("discover.empty.sourceDownText")}</p>
      <p className="sub mt-2">{error.message}</p>
      <div className="empty-choices">
        <Button look="strong" onClick={onRetry}>{t("common.retry")}</Button>
        {children}
      </div>
    </div>
  );
}
