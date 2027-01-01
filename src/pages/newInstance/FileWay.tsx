import { useState } from "react";
import { useFileDrop } from "@/hooks/useFileDrop";
import { t, useI18n } from "@/i18n";
import { Button, Empty, Flag, Note, Part, Row, SheetScroll } from "@/ui";
import { api } from "@/lib/api";
import { TYPE_ONE_KEYS } from "@/lib/catalog";
import { fileName } from "@/lib/format";
import { hash } from "@/lib/hash";
import { CURSEFORGE_PACK_EXT, isMrpack, MRPACK_EXT } from "@/lib/mods";
import { uniqueName } from "@/lib/names";
import { toastError } from "@/lib/toast";
import { runJob } from "./job";
import { landscapeAmong } from "./ownPlan";
import type { Created, Way, WayContext } from "./way";

const isPack = (path: string) => isMrpack(path) || CURSEFORGE_PACK_EXT.test(path);
const packName = (path: string) => fileName(path).replace(MRPACK_EXT, "").replace(CURSEFORGE_PACK_EXT, "");

/** `.mrpack` liest das Backend als Modrinth-Pack, eine `.zip` als CurseForge-Pack (mit `manifest.json`). */
const importPack = (path: string, name: string, operationId: string) =>
  isMrpack(path) ? api.modrinthImportPack(path, name, operationId) : api.curseforgeImportPack(path, name, operationId);

const FILE_KINDS = [{ type: ".mrpack", from: "create.file.mrpack" }, { type: ".zip", from: "create.file.zip" }] as const;

/** Der Dialog für eine Modpack-Datei; auch der erste Start öffnet ihn. */
export const pickPackFiles = () => api.pickPaths({ filters: [{ name: t(TYPE_ONE_KEYS.modpack), extensions: ["mrpack", "zip"] }] });

/** Eine Modpack-Datei von der Platte: ausgewählt oder irgendwo auf das Fenster gezogen, gleich welcher Reiter offen ist. */
export function useFileWay({ params, patch, names, fresh, target }: WayContext, busy: boolean): Way & { held: boolean } {
  const { t } = useI18n();
  /** Name der Datei, die kein Modpack war. */
  const [wrong, setWrong] = useState("");
  const path = params.get("path") ?? "";
  const landscape = landscapeAmong(fresh, hash(path));

  function take(paths: string[]) {
    if (!paths.length) return;
    const pack = paths.find(isPack);
    setWrong(pack ? "" : fileName(paths[0]));
    patch(pack ? { tab: "file", path: pack } : { tab: "file" });
  }
  const held = useFileDrop(!busy, take);
  const choose = () => pickPackFiles().then(take).catch(toastError);

  async function create(name: string): Promise<Created[]> {
    const instance = await runJob({
      target,
      name,
      label: t("components.newInstance.importTask", { name }),
      doneLabel: t("hooks.import.instanceTaskDone", { name }),
      cancellable: true,
      run: (operationId) => importPack(path, name, operationId),
    });
    return instance ? [{ instance, landscape }] : [];
  }

  function content() {
    if (!api.capabilities.pickPaths) return <SheetScroll><Empty title={t("components.newInstance.appOnlyTitle")}>{t("components.newInstance.appOnlyText")}</Empty></SheetScroll>;
    const mistake = wrong && <p role="alert"><Flag tone="bad" icon="error">{t("create.file.wrong", { name: wrong })}</Flag></p>;
    if (path)
      return (
        <>
          <Note icon="file" actions={<Button onClick={() => void choose()}>{t("create.file.other")}</Button>}><b className="ell block" title={path}>{fileName(path)}</b></Note>
          <SheetScroll className="new-file">{mistake}<p>{t("components.newInstance.fileContentsNote")} {t("components.newInstance.gameOnFirstStart")}</p></SheetScroll>
        </>
      );
    return (
      <SheetScroll>
        <div className="new-put">
          <h2>{t("create.file.drop")}</h2>
          <Button look="strong" icon="folder" iconSize={18} onClick={() => void choose()}>{t("components.newInstance.chooseFile")}</Button>
          {mistake}
        </div>
        <Part title={t("create.file.kinds")} />
        {FILE_KINDS.map(({ type, from }) => <Row key={type}><b className="new-type">{type}</b><span className="main">{t(from)}</span></Row>)}
      </SheetScroll>
    );
  }

  return {
    held, target, create,
    plans: path ? [{ id: path, name: uniqueName(packName(path), names), landscape, facts: [] }] : [],
    content: content(),
  };
}
