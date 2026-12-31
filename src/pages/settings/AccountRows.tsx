import { useNavigate } from "react-router";
import { useI18n } from "@/i18n";
import { Button, Option } from "@/ui";
import { settingsUrl } from "@/lib/routes";
import { openAddOffline, startMsLogin } from "@/store/accountUi";
import { useOfflineAllowed, useUsableAccount } from "@/store/offline";
import { accountName } from "@/store/settings";
import type { RowProps } from "./GameRows";

/* Zeilen für die Suche: Der Bereich „Konten“ selbst zeigt die Konten als Liste (AccountsSection). */

export function MsLoginRow({ label }: RowProps) {
  const { t } = useI18n();
  return (
    <Option label={label}>
      <Button icon="microsoft" onClick={() => void startMsLogin()}>{t("palette.verb.signIn")}</Button>
    </Option>
  );
}

export function OfflineNameRow({ label }: RowProps) {
  const { t } = useI18n();
  const allowed = useOfflineAllowed((s) => s.allowed);
  return (
    <Option label={label} hint={!allowed && t("settings.accounts.offlineLocked")}>
      <Button disabled={!allowed} onClick={openAddOffline}>{t("common.add")}</Button>
    </Option>
  );
}

/** Führt zu den Konten: Dort wird gewechselt, abgemeldet und entfernt, die Suche bietet nicht nur das Entfernen an. */
export function ActiveAccountRow({ label }: RowProps) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const active = useUsableAccount();
  return (
    <Option label={label} hint={active ? accountName(active) : t("components.account.notLoggedIn")}>
      <Button onClick={() => navigate(settingsUrl("accounts", "settings.accounts.active"))}>{t("common.open")}</Button>
    </Option>
  );
}

export function SkinRow({ label }: RowProps) {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <Option label={label}>
      <Button onClick={() => navigate("/skins")}>{t("common.open")}</Button>
    </Option>
  );
}
