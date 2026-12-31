import { useId, useState } from "react";
import { PrivacyNotice } from "@/components/PrivacyNotice";
import { showShortcuts } from "@/components/ShortcutsDialog";
import { useI18n } from "@/i18n";
import { Button, Dialog, DialogClose, Option, TextButton } from "@/ui";
import { openPage, REPO_URL } from "@/lib/links";
import type { RowProps } from "./GameRows";

export function ShortcutsRow({ label }: RowProps) {
  const { t } = useI18n();
  // „Ansehen“ steht hier zweimal: Die Beschreibung sagt, was gemeint ist.
  const titleId = useId();
  return (
    <Option label={<span id={titleId}>{label}</span>}>
      <Button aria-describedby={titleId} onClick={showShortcuts}>{t("settings.view")}</Button>
    </Option>
  );
}

export function PrivacyRow({ label }: RowProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const titleId = useId();
  return (
    <Option label={<span id={titleId}>{label}</span>} hint={t("settings.about.privacyHint")}>
      <Button aria-describedby={titleId} onClick={() => setOpen(true)}>{t("settings.view")}</Button>
      {open && (
        <Dialog open width={640} onOpenChange={setOpen} title={label} footer={<DialogClose>{t("common.close")}</DialogClose>}>
          <PrivacyNotice />
        </Dialog>
      )}
    </Option>
  );
}

/** Quellcode, Lizenz, Fehler und Fragen, darunter der Hinweis zu Mojang. */
export function AboutFoot() {
  const { t } = useI18n();
  const links = [
    { label: t("settings.about.source"), url: REPO_URL },
    { label: t("settings.about.license"), url: `${REPO_URL}/blob/main/LICENSE` },
    { label: t("components.support.reportBug"), url: `${REPO_URL}/issues/new/choose` },
    { label: t("components.support.questionsLabel"), url: `${REPO_URL}/discussions` },
  ];
  return (
    <>
      <p className="settings-links">
        {links.map(({ label, url }) => (
          <TextButton key={url} onClick={() => openPage(url)}>{label}</TextButton>
        ))}
      </p>
      <p className="sub settings-disclaimer">{t("settings.about.notMojang")}</p>
    </>
  );
}
