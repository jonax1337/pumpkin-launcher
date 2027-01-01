import { useQueries } from "@tanstack/react-query";
import { useExportBackups, useWorldBackups, worldsQuery } from "@/hooks/useWorlds";
import { currentLanguage, useI18n } from "@/i18n";
import { Button, Flag } from "@/ui";
import type { Instance } from "@/lib/types";

/** So viele Namen nennt die Rückfrage, danach „und n weitere“. */
const NAMED = 3;

/**
 * Die Weltsicherungen gehören zur Instanz und gehen mit ihr verloren; gibt es welche, sagt der Text es und bietet an,
 * sie vorher in einen Ordner zu kopieren.
 */
function BackupsNotice({ instanceId }: { instanceId: string }) {
  const { t } = useI18n();
  const count = useWorldBackups(instanceId, null).data?.length ?? 0;
  const exportBackups = useExportBackups(instanceId);
  if (!count) return null;
  return (
    <div className="mt-3 flex flex-col items-start gap-3">
      <Flag tone="warn" icon="warn">{t(count === 1 ? "components.instance.backupsNotice.one" : "components.instance.backupsNotice.other", { count })}</Flag>
      <Button icon="backup" disabled={exportBackups.isPending} onClick={() => exportBackups.mutate()}>{t("components.instance.exportBackups")}</Button>
    </div>
  );
}

/** Text der Rückfrage beim Löschen einer oder mehrerer Instanzen: welche und was mit ihnen verschwindet. */
export function DeleteInstanceText({ instances }: { instances: Instance[] }) {
  const { t } = useI18n();
  // Solange gelesen wird, hält der allgemeine Satz unsichtbar den Platz: Kein Satz wechselt vor den Augen. Scheitert das
  // Lesen, bleibt er stehen, denn er ist auch dann wahr. Beide Sätze sind gleich gebaut, es verschiebt sich nichts.
  const queries = useQueries({ queries: instances.map((instance) => worldsQuery(instance.id)) });
  const worlds = queries.every((query) => query.isSuccess) ? queries.reduce((sum, query) => sum + (query.data?.length ?? 0), 0) : 0;
  const reading = queries.some((query) => query.isPending);
  const rest = instances.length - NAMED;
  const names = new Intl.ListFormat(currentLanguage()).format([
    ...instances.slice(0, NAMED).map((instance) => instance.name),
    ...(rest > 0 ? [t("library.moreCount", { n: rest })] : []),
  ]);
  return (
    <>
      {instances.length > 1 && <p className="mb-2">{names}.</p>}
      <p className={reading ? "invisible" : undefined}>{worlds ? t(worlds === 1 ? "library.delete.worlds.one" : "library.delete.worlds.other", { n: worlds }) : t("library.delete.contents")}</p>
      {instances.length > 1 ? <p>{t("library.delete.backupsToo")}</p> : <BackupsNotice instanceId={instances[0].id} />}
    </>
  );
}
