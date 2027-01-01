import { toast } from "sonner";
import { t } from "@/i18n";
import { fileName } from "@/lib/format";

/** Meldet eine abgelehnte Datei; `allowed` sagt, was stattdessen passt. */
export const rejectedFileToast = (path: string, allowed: string) =>
  void toast.error(t("detail.drop.rejectedFile", { file: fileName(path), allowed }));
