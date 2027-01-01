import { useProjects } from "@/hooks/useContent";
import type { useMigrationCheck } from "@/hooks/useMigration";
import { useI18n } from "@/i18n";
import { Flag, Icon, Part, Row, RowText, Skel } from "@/ui";
import { projectOf } from "@/lib/mods";
import type { Instance, MigrationCheck, Mod, ModChange, ModLoader } from "@/lib/types";

/** So viele ausgeschaltete Inhalte stehen als Zeilen; bei mehr als einem darüber zählt die letzte Zeile den Rest. */
const MAX_OFF_ROWS = 6;
/** So viele Namen stehen in einer Aufzählung, der Rest wird gezählt. */
const MAX_NAMES = 10;

/** Was ein Wechsel mit den Inhalten macht; `replaced` ist die Überschrift für die, die eine andere Datei bekommen. */
export function Consequences({ check, instance, loader, replaced }: {
  check: ReturnType<typeof useMigrationCheck>; instance: Instance; loader: ModLoader; replaced: string;
}) {
  const { t } = useI18n();
  if (check.error) return <p className="layer-line" role="alert"><Flag tone="bad" icon="error">{t("detail.migrate.checkError")}: {check.error.message}</Flag></p>;
  if (!check.data)
    return (
      <div aria-busy="true">
        <p className="sub layer-line">{t("detail.migrate.checking")}</p>
        <Skel className="h-24" />
      </div>
    );
  return <Changes check={check.data} instance={instance} loader={loader} replaced={replaced} />;
}

function Changes({ check, instance, loader, replaced }: { check: MigrationCheck; instance: Instance; loader: ModLoader; replaced: string }) {
  const { t } = useI18n();
  const of = (outcome: ModChange["outcome"]) => check.changes.filter((change) => change.outcome === outcome);
  const off = of("disable");
  const kept = instance.mods.filter((mod) => !check.changes.some((change) => change.modId === mod.id));
  return (
    <>
      {/* Sperrt das Zurückgehen schon den Wechsel, steht der Grund bereits darüber. */}
      {check.downgrade && check.blocked !== "downgradeWithWorlds" && <p className="layer-line"><Flag tone="warn" icon="warn">{t("detail.migrate.downgrade")}</Flag></p>}
      {check.worlds > 0 && !check.blocked && <p className="sub layer-line">{t("detail.migrate.backupNote", { n: check.worlds })}</p>}
      <SwitchedOff changes={off} mods={instance.mods} why={loader === "vanilla" ? t("instanceSettings.change.needsLoader") : t("instanceSettings.change.noVersion")} />
      <Names title={replaced} names={of("update").map((change) => change.name)} />
      <Names title={t("instanceSettings.change.added")} names={of("add").map((change) => change.name)} />
      <Names title={t("instanceSettings.change.kept")} names={kept.map((mod) => mod.name)} />
    </>
  );
}

function SwitchedOff({ changes, mods, why }: { changes: ModChange[]; mods: Mod[]; why: string }) {
  const { t } = useI18n();
  const shown = changes.slice(0, changes.length > MAX_OFF_ROWS ? MAX_OFF_ROWS - 1 : MAX_OFF_ROWS);
  const projectFor = (change: ModChange) => {
    const mod = mods.find((m) => m.id === change.modId);
    return mod ? projectOf(mod) : null;
  };
  const projects = useProjects(shown.map(projectFor).filter((id) => id !== null)).data;
  if (!changes.length) return null;
  return (
    <>
      <Part title={t("instanceSettings.change.off")} count={changes.length} />
      {shown.map((change) => {
        const icon = projects?.get(projectFor(change) ?? "")?.icon_url;
        return (
          <Row key={change.modId}>
            {icon ? <img className="ico" src={icon} alt="" referrerPolicy="no-referrer" /> : <span className="ico blank"><Icon name="puzzle" /></span>}
            <RowText title={change.name} />
            <span className="sub">{why}</span>
          </Row>
        );
      })}
      {changes.length > shown.length && <p className="sub layer-line">{t("instanceSettings.change.more", { n: changes.length - shown.length })}</p>}
    </>
  );
}

function Names({ title, names }: { title: string; names: string[] }) {
  const { t } = useI18n();
  if (!names.length) return null;
  const listed = names.slice(0, MAX_NAMES).join(", ");
  return (
    <>
      <Part title={title} count={names.length} />
      <p className="layer-names">{names.length > MAX_NAMES ? t("instanceSettings.change.andMore", { names: listed, n: names.length - MAX_NAMES }) : listed}</p>
    </>
  );
}
