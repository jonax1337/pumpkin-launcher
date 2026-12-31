import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { t } from "@/i18n";
import { defaultMemory } from "@/hooks/useMemory";
import { api } from "@/lib/api";
import type { LogKind } from "@/lib/types";
import { useSettings } from "@/store/settings";

/** Hochladen zu mclo.gs; den Link zeigt der Dialog, Fehler meldet der zentrale Mutations-Toast. */
export function useShareLog() {
  return useMutation({
    mutationFn: ({ instanceId, kind }: { instanceId: string; kind: LogKind }) => api.shareLog(instanceId, kind),
  });
}

/**
 * Debug-Info in die Zwischenablage, mit der Mod-Liste von `instanceId`. Scheitern kann praktisch nur das Kopieren.
 * `onCopied`: Wer den Erfolg selbst zeigt, bekommt statt des Toasts diesen Aufruf.
 */
export function useCopyDebugInfo(instanceId: string | null = null, onCopied?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    meta: { ownErrorToast: true },
    mutationFn: async () => {
      const javaPath = useSettings.getState().javaPath || null;
      return navigator.clipboard.writeText(await api.debugInfo({ defaultMemoryMb: await defaultMemory(qc), javaPath, instanceId }));
    },
    onSuccess: () => (onCopied ? onCopied() : void toast.success(t("hooks.support.debugCopied"), { description: t("hooks.support.debugHint") })),
    onError: () => toast.error(t("components.common.copyFailed")),
  });
}
