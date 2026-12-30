import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useI18n } from "@/i18n";
import { Button, Dialog, DialogActions } from "@/ui";
import { PlayerNameField } from "@/components/PlayerNameField";
import { startMsLogin, useAccountUi } from "@/store/accountUi";
import { accountName, isValidPlayerName, useSettings } from "@/store/settings";
import { invalidNameReason } from "./accountModel";
import { ThenLine } from "./ThenLine";
import { useAllAccounts } from "./useAccounts";
import "./accounts.css";

const FORM_ID = "accounts-name-form";

/** Dialog „Spielername hinzufügen“; aus „Spielen“ heraus (`then`) setzt er danach den Start fort. */
export function AddOfflineDialog() {
  const { t } = useI18n();
  const open = useAccountUi((s) => s.offline);
  const then = useAccountUi((s) => s.then);
  const addAccount = useSettings((s) => s.addAccount);
  const { accounts } = useAllAccounts();
  const [name, setName] = useState("");
  // Erst beim Absenden wird gemeckert; danach folgt der Fehler dem Getippten.
  const [checked, setChecked] = useState(false);

  const typed = name.trim();
  const taken = accounts.some((account) => account.kind === "offline" && accountName(account).toLowerCase() === typed.toLowerCase());
  const problem = !isValidPlayerName(typed) ? invalidNameReason(typed) : taken ? "taken" : null;

  function reset() {
    setName("");
    setChecked(false);
  }

  function close() {
    useAccountUi.setState({ offline: false, then: null });
    reset();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (problem) {
      setChecked(true);
      event.currentTarget.querySelector("input")?.focus();
      return;
    }
    addAccount(typed);
    // Startet danach das Spiel, zeigt der Spielen-Block den Fortschritt; eine Meldung wäre doppelt.
    if (!then) toast.success(t("accounts.name.active", { name: typed }));
    close();
    then?.run();
  }

  // Beim Spielen: statt Namen mit Microsoft anmelden; `then` bleibt stehen und startet nach der Anmeldung.
  function signInInstead() {
    useAccountUi.setState({ offline: false });
    reset();
    void startMsLogin();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && close()}
      title={then ? t("components.account.askName") : t("components.account.addPlayerName")}
      // Aus „Spielen“ heraus stehen drei Knöpfe im Fuß.
      width={then ? 640 : undefined}
      className="accounts-dialog"
      footer={
        <>
          {then && (
            <Button look="bare" icon="microsoft" className="mr-auto" onClick={signInInstead}>{t("components.account.msLogin")}</Button>
          )}
          <DialogActions form={FORM_ID} confirm={then ? t("components.account.saveAndPlay") : t("common.add")} />
        </>
      }
    >
      {then && <ThenLine label={then.label} />}
      <form id={FORM_ID} className="mb-4" onSubmit={submit}>
        <PlayerNameField value={name} onChange={setName} problem={checked ? problem : null} />
      </form>
      <p>{t("accounts.name.note")}</p>
    </Dialog>
  );
}
