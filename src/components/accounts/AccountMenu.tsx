import { useNavigate } from "react-router";
import { useUnreadCount } from "@/hooks/useAnnouncements";
import { useI18n } from "@/i18n";
import { Icon, Menu, type MenuEntry } from "@/ui";
import { settingsUrl } from "@/lib/routes";
import { openAddOffline, startMsLogin, useAccountUi } from "@/store/accountUi";
import { useOfflineAllowed, useUsableAccount } from "@/store/offline";
import { accountName, useSettings } from "@/store/settings";
import { AccountAvatar } from "./AccountAvatar";
import { askSignOut } from "./SignOutDialog";
import { isActiveAccount, keyOf, kindLabel, useAllAccounts } from "./useAccounts";
import "./accounts.css";

function useAccountEntries(): MenuEntry[] {
  const { t } = useI18n();
  const active = useUsableAccount();
  const offlineAllowed = useOfflineAllowed((s) => s.allowed);
  const select = useSettings((s) => s.selectAccount);
  const { accounts } = useAllAccounts();
  const unread = useUnreadCount();
  const navigate = useNavigate();

  const entries: MenuEntry[] = accounts.map((account) => ({
    id: keyOf(account),
    text: accountName(account),
    sub: kindLabel(account),
    lead: <AccountAvatar account={account} size={28} />,
    checked: isActiveAccount(active, account),
    onSelect: () => select(account),
  }));
  if (accounts.length) entries.push("-");
  entries.push({
    id: "microsoft",
    icon: "microsoft",
    text: accounts.length ? t("accounts.addMicrosoft") : t("components.account.msLogin"),
    onSelect: () => void startMsLogin(),
  });
  if (offlineAllowed) entries.push({ id: "name", icon: "user", text: t("accounts.addName"), onSelect: openAddOffline });
  if (accounts.length) entries.push({ id: "manage", icon: "settings", text: t("accounts.manage"), onSelect: () => navigate(settingsUrl("accounts")) });
  entries.push("-", {
    id: "news",
    icon: "news",
    text: (
      <>
        {t("ui.nav.announcements")}
        {unread > 0 && <span className="end">{t("accounts.unread", { count: unread })}</span>}
      </>
    ),
    onSelect: () => navigate("/announcements"),
  });
  if (active) {
    entries.push({
      id: "leave",
      icon: "logout",
      text: t(active.kind === "microsoft" ? "accounts.signOutNamed" : "accounts.removeNamed", { name: accountName(active) }),
      onSelect: () => askSignOut(active),
    });
  }
  return entries;
}

/** Konto in der Titelleiste: Gesicht und Name; das Menü wechselt, fügt hinzu, führt zur Verwaltung und zu den Neuigkeiten. */
export function AccountMenu() {
  const { t } = useI18n();
  const active = useUsableAccount();
  const open = useAccountUi((s) => s.menu);
  const items = useAccountEntries();
  const name = accountName(active);

  return (
    <Menu
      className="accounts-menu"
      open={open}
      onOpenChange={(o) => useAccountUi.setState({ menu: o })}
      items={items}
      trigger={
        <button type="button" className="tool" aria-label={name ? t("components.account.switchWith", { name }) : t("components.account.notLoggedInChoose")}>
          {active ? <AccountAvatar account={active} /> : <Icon name="user" />}
          <span className="accounts-who">{name || t("components.account.notLoggedIn")}</span>
        </button>
      }
    />
  );
}
