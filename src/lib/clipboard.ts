import { toast } from "sonner";
import { t } from "@/i18n/core";

/** Text in die Zwischenablage; `onCopied` meldet den Erfolg, ein Scheitern kommt als Toast. */
export function copyText(text: string, onCopied: () => void) {
  void navigator.clipboard.writeText(text).then(onCopied, () => toast.error(t("components.common.copyFailed")));
}

/** Text in die Zwischenablage; ein Toast meldet Erfolg (`done`) oder, dass das Kopieren scheiterte. */
export const copyWithToast = (text: string, done: string) => copyText(text, () => toast.success(done));
