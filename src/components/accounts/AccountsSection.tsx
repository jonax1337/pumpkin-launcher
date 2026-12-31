import { useI18n } from "@/i18n";
import { Button, Empty, Flag, Row, RowText, Skel } from "@/ui";
import { ErrorBox } from "@/components/ErrorBox";
import { openAddOffline, startMsLogin } from "@/store/accountUi";
import { useOfflineAllowed, useUsableAccount } from "@/store/offline";
import { accountName, useSettings, type ActiveAccount } from "@/store/settings";
import { AccountAvatar } from "./AccountAvatar";
import { microsoftAddKey } from "./accountModel";
import { askSignOut } from "./SignOutDialog";
import { isActiveAccount, keyOf, kindLabel, useAllAccounts } from "./useAccounts";
import "./accounts.css";

/** Abschnitt „Konten“ der Einstellungen: die Konten als Zeilen, darunter (oder im leeren Zustand) die Wege zu einem weiteren. */
export function AccountsSection() {
  const { t } = useI18n();
  const active = useUsableAccount();
  const { accounts, query } = useAllAccounts();

  if (query.isPending && !accounts.length) return <Skel className="h-16" />;
  const empty = !accounts.length && !query.error;
  const microsoft = t(microsoftAddKey(accounts));
  return (
    <>
      {accounts.map((account) => (
        <AccountRow key={keyOf(account)} account={account} isActive={isActiveAccount(active, account)} />
      ))}
      {query.error && <ErrorBox title={t("components.account.msLoadFailed")} error={query.error} onRetry={() => void query.refetch()} />}
      {empty ? (
        <Empty title={t("components.account.noneYet")} action={<AddButtons first microsoft={microsoft} />}>
          {t("accounts.noneText")}
        </Empty>
      ) : (
        <AddButtons microsoft={microsoft} />
      )}
    </>
  );
}

/** `first`: Noch gibt es kein Konto, dann ist die Anmeldung die Hauptaktion. */
function AddButtons({ first = false, microsoft }: { first?: boolean; microsoft: string }) {
  const { t } = useI18n();
  const offlineAllowed = useOfflineAllowed((s) => s.allowed);
  return (
    <div className={first ? "accounts-first" : "accounts-after"}>
      <Button look={first ? "strong" : "plain"} icon="microsoft" onClick={() => void startMsLogin()}>
        {microsoft}
      </Button>
      {offlineAllowed && <Button icon="user" onClick={openAddOffline}>{t("accounts.addName")}</Button>}
    </div>
  );
}

function AccountRow({ account, isActive }: { account: ActiveAccount; isActive: boolean }) {
  const { t } = useI18n();
  const select = useSettings((s) => s.selectAccount);
  return (
    <Row className="accounts-row">
      <AccountAvatar account={account} size={36} />
      <RowText title={accountName(account)} sub={kindLabel(account)} />
      {isActive ? (
        <Flag icon="check">{t("components.account.active")}</Flag>
      ) : (
        <Button onClick={() => select(account)}>{t("components.account.switch")}</Button>
      )}
      <Button look="bare" onClick={() => askSignOut(account)}>
        {account.kind === "microsoft" ? t("components.account.signOutPlain") : t("common.remove")}
      </Button>
    </Row>
  );
}
