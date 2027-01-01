import { useId, useState, type ReactNode } from "react";
import { Description } from "@/components/Description";
import { useI18n } from "@/i18n";
import { Flag, Icon, TextButton } from "@/ui";
import type { ContentVersion } from "@/lib/content-types";
import { relativeTime } from "@/lib/format";
import { mcSpan } from "./catalogModel";
import { versionLoaders, versionTypeName } from "./labels";
import "./catalog.css";

/** So viele Versionen stehen zuerst da, jeder Klick legt weitere dazu. */
const FIRST_ROWS = 4;
const MORE_ROWS = 20;

function useVersionInfo({ game_versions: games, ...version }: ContentVersion): string {
  const { t } = useI18n();
  const span = mcSpan(games);
  const versions = !span ? "" : span.from === span.to ? span.to : t("discover.project.range", span);
  const loaders = versionLoaders({ game_versions: games, ...version });
  return loaders ? t("discover.project.versionInfo", { versions, loaders }) : t("discover.project.versionInfoPlain", { versions });
}

function VersionRow({ version, open, installed, onToggle, action }: { version: ContentVersion; open: boolean; installed: boolean; onToggle: () => void; action?: ReactNode }) {
  const { t } = useI18n();
  const bodyId = useId();
  const info = useVersionInfo(version);
  return (
    <div className="disc-version">
      <button type="button" aria-expanded={open} aria-controls={open ? bodyId : undefined} onClick={onToggle}>
        <span className="main">
          <span className="disc-version-name">
            <b>{version.version_number}</b>
            {version.version_type !== "release" && <Flag>{versionTypeName(version)}</Flag>}
            {version.date_published && <small>{relativeTime(Date.parse(version.date_published))}</small>}
          </span>
          <small>{info}</small>
        </span>
        {installed && <Flag icon="check">{t("discover.project.installed")}</Flag>}
        <Icon name={open ? "up" : "down"} size={18} />
      </button>
      {open && (
        <div id={bodyId} className="disc-version-body">
          {version.changelog?.trim() ? <Description body={version.changelog} /> : <p className="sub">{t("discover.project.noChangelog")}</p>}
          {action}
        </div>
      )}
    </div>
  );
}

/**
 * Versionen eines Projekts, neueste zuerst; aufgeklappt mit Änderungen und `action` (z. B. „Diese anlegen“).
 * `isInstalled` kennzeichnet die, die schon in der Instanz ist.
 */
export function VersionTable({ versions, action, isInstalled }: {
  versions: ContentVersion[]; action?: (version: ContentVersion) => ReactNode; isInstalled?: (version: ContentVersion) => boolean;
}) {
  const { t } = useI18n();
  const [limit, setLimit] = useState(FIRST_ROWS);
  const [open, setOpen] = useState<string | null>(versions[0]?.id ?? null);
  const rest = versions.length - limit;
  return (
    <>
      {versions.slice(0, limit).map((version) => (
        <VersionRow
          key={version.id} version={version} open={version.id === open} installed={!!isInstalled?.(version)}
          onToggle={() => setOpen(version.id === open ? null : version.id)} action={action?.(version)}
        />
      ))}
      {rest > 0 && <TextButton className="disc-more" onClick={() => setLimit(limit + MORE_ROWS)}>{t("discover.project.moreVersions", { n: Math.min(rest, MORE_ROWS) })}</TextButton>}
    </>
  );
}
