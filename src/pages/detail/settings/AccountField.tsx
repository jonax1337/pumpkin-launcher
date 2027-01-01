import { keyOf, useAllAccounts } from "@/components/accounts/useAccounts";
import { useI18n } from "@/i18n";
import { Select } from "@/ui";
import { useUsableAccount } from "@/store/offline";
import { accountName } from "@/store/settings";

/** Wert der Auswahl für „kein eigenes Konto“: Die Instanz startet mit dem aktiven Konto. */
const ACTIVE_ACCOUNT = "active";

/**
 * Konto, mit dem diese Instanz startet: das aktive Konto oder ein festes. Ein festes Konto, das es nicht mehr gibt,
 * zeigt wieder das aktive, denn der Start nimmt dann auch dieses.
 */
export function AccountField({ value, onChange, disabled }: {
  value: string | null; onChange: (accountKey: string | null) => void; disabled: boolean;
}) {
  const { t } = useI18n();
  const { accounts } = useAllAccounts();
  const active = accountName(useUsableAccount());
  const options = [
    { value: ACTIVE_ACCOUNT, label: active ? t("instanceSettings.account.activeNamed", { name: active }) : t("instanceSettings.account.active") },
    ...accounts.map((account) => ({
      value: keyOf(account),
      label: t(account.kind === "microsoft" ? "instanceSettings.account.always" : "instanceSettings.account.alwaysOffline", { name: accountName(account) }),
    })),
  ];
  const known = accounts.some((account) => keyOf(account) === value);
  return (
    <Select
      ariaLabel={t("settings.account.label")}
      disabled={disabled}
      value={value && known ? value : ACTIVE_ACCOUNT}
      options={options}
      onChange={(choice) => onChange(choice === ACTIVE_ACCOUNT ? null : choice)}
    />
  );
}
