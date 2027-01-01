import { AccountsSection } from "@/components/accounts/AccountsSection";
import { useI18n } from "@/i18n";
import { Button, Empty, Part } from "@/ui";
import type { SettingsSection } from "@/lib/routes";
import { AboutFoot } from "./AboutRows";
import { SECTIONS } from "./areas";
import { SETTINGS, SettingRows } from "./entries";
import { matchesQuery } from "./settingsModel";
import { StorageArea } from "./StorageArea";

const inSection = (section: SettingsSection) => SETTINGS.filter((entry) => entry.section === section);

/** Der Inhalt eines Bereichs; `onShow` meldet die Instanz, deren Modell im Speicher gezeigt werden soll. */
export function SectionContent({ section, onShow }: { section: SettingsSection; onShow: (instanceId: string) => void }) {
  const { t } = useI18n();
  const rows = <SettingRows entries={inSection(section)} />;
  switch (section) {
    case "accounts":
      return <AccountsSection />;
    case "game":
      return (
        <>
          <p className="sub settings-lead">{t("settings.game.lead")}</p>
          {rows}
        </>
      );
    case "storage":
      return (
        <>
          <StorageArea onShow={onShow} />
          {rows}
        </>
      );
    case "about":
      return (
        <>
          {rows}
          <AboutFoot />
        </>
      );
    case "backups":
    case "look":
      return rows;
  }
}

/** Treffer der Suche aus allen Bereichen, nach Bereich geordnet. */
export function SearchResults({ query, onClear }: { query: string; onClear: () => void }) {
  const { t } = useI18n();
  const groups = SECTIONS.map(({ id, label }) => ({
    id,
    name: t(label),
    found: inSection(id).filter((entry) => matchesQuery([t(entry.label), entry.group && t(entry.group), t(label), t(entry.words)].join(" "), query)),
  })).filter(({ found }) => found.length);
  if (!groups.length) {
    return (
      <Empty title={t("settings.noMatch.title")} action={<Button onClick={onClear}>{t("settings.noMatch.clear")}</Button>}>
        {t("settings.noMatch.text", { query })}
      </Empty>
    );
  }
  return groups.map(({ id, name, found }) => (
    <section key={id}>
      <Part title={name} />
      {found.map(({ label, Row }) => <Row key={label} label={t(label)} />)}
    </section>
  ));
}
