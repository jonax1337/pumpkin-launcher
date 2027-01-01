import { useMutation, useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { accountKeys } from "@/hooks/queryKeys";
import { t, useI18n } from "@/i18n";
import { ConfirmDialog, toastUndo } from "@/ui";
import { api } from "@/lib/api";
import { useSettings, type ActiveAccount } from "@/store/settings";

type MicrosoftAccount = Extract<ActiveAccount, { kind: "microsoft" }>;

/** Offene Rückfrage „abmelden?“ (SignOutDialog, mit den Konto-Dialogen einmal im Layout). */
const useSignOutAsk = create<{ account: MicrosoftAccount | null }>(() => ({ account: null }));

const closeAsk = () => useSignOutAsk.setState({ account: null });

/** Spielername entfernen: lässt sich zurücknehmen, samt Platz in der Liste und, wenn er aktiv war, als aktives Konto. */
function removePlayerName(name: string) {
  const { offlineAccounts, active, removeAccount } = useSettings.getState();
  const at = offlineAccounts.indexOf(name);
  const wasActive = active?.kind === "offline" && active.name === name;
  removeAccount(name);
  toastUndo(t("accounts.removed", { name }), () =>
    useSettings.setState((now) => {
      const others = now.offlineAccounts.filter((other) => other !== name);
      return { offlineAccounts: [...others.slice(0, at), name, ...others.slice(at)], active: wasActive ? active : now.active };
    }),
  );
}

/** „Abmelden“ fragt nach, denn zurück geht es nur über Microsoft; ein Spielername verschwindet sofort und mit „Rückgängig“. */
export function askSignOut(account: ActiveAccount) {
  if (account.kind === "offline") return removePlayerName(account.name);
  useSignOutAsk.setState({ account });
}

export function SignOutDialog() {
  const { t } = useI18n();
  const account = useSignOutAsk((s) => s.account);
  const forgetMicrosoft = useSettings((s) => s.forgetMicrosoft);
  const qc = useQueryClient();
  const signOut = useMutation({
    mutationFn: (id: string) => api.msAccountRemove(id),
    onSuccess: (_, id) => {
      forgetMicrosoft(id);
      return qc.invalidateQueries({ queryKey: accountKeys.microsoft });
    },
    // Auch nach einem Fehler zu: den meldet der zentrale Toast.
    onSettled: closeAsk,
  });
  return (
    <ConfirmDialog
      open={!!account}
      onOpenChange={(open) => !open && closeAsk()}
      title={t("accounts.signOut.title", { name: account?.username ?? "" })}
      text={t("accounts.signOut.text")}
      cancelLabel={t("accounts.signOut.stay")}
      confirmLabel={t("components.account.signOutPlain")}
      pending={signOut.isPending}
      onConfirm={() => account && signOut.mutate(account.id)}
    />
  );
}
