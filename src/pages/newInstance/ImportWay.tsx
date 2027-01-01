import { useState } from "react";
import { toast } from "sonner";
import { loaderLine } from "@/components/common";
import { ErrorBox } from "@/components/ErrorBox";
import { NAME_MAX_LENGTH } from "@/components/instance";
import { NameDialog } from "@/components/NameDialog";
import { importable, importTarget, useForeignSelection, useImportInstances, type ForeignChoice, type ForeignSelection } from "@/hooks/useImport";
import { useI18n, type TKey } from "@/i18n";
import { Button, CheckMark, Dialog, DialogClose, Empty, Flag, IconButton, Menu, Part, Row, RowText, SheetFoot, SheetScroll } from "@/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { formatMemory, formatSize } from "@/lib/format";
import { uniqueName } from "@/lib/names";
import { FOREIGN_LAUNCHER_LABELS, FOREIGN_LAUNCHERS, type ForeignInstance, type NotAdopted } from "@/lib/types";
import { useContentState } from "@/store/contentState";
import { inQueue, useJob } from "./job";
import { SkelRows } from "./OwnSteps";
import type { Created, Way, WayContext } from "./way";

/** Warum etwas aus dem anderen Launcher nicht mitkommt, in Alltagssprache. */
const NOT_ADOPTED_KEYS: Record<NotAdopted, TKey> = {
  preLaunchCommand: "components.import.notAdopted.preLaunchCommand",
  postExitCommand: "components.import.notAdopted.postExitCommand",
  wrapperCommand: "components.import.notAdopted.wrapperCommand",
  javaPath: "components.import.notAdopted.javaPath",
  jvmArgs: "components.import.notAdopted.jvmArgs",
};

/** Mods und Welten, die der Import kopiert; was es nicht gibt, fehlt. */
function useContentsOf() {
  const { t } = useI18n();
  return ({ contents: { mods, worlds } }: ForeignInstance): string[] => [
    ...(mods ? [t(mods === 1 ? "components.import.modsOne" : "components.import.modsOther", { n: mods })] : []),
    ...(worlds ? [t(worlds === 1 ? "components.import.worldsOne" : "components.import.worldsOther", { n: worlds })] : []),
  ];
}

/** Was die neue Instanz an Einstellungen übernimmt. Das Icon fehlt hier: Eine Instanz zeigt ihre Landschaft. */
function useAdoptedSettings(f: ForeignInstance): string[] {
  const { t } = useI18n();
  const { window } = f;
  return [
    f.memoryMb != null && t("components.import.adopted.memory", { memory: formatMemory(f.memoryMb) }),
    f.jvmArgs.length > 0 && t("components.import.adopted.jvmArgs"),
    f.javaPath != null && t("components.import.adopted.javaPath"),
    window.type === "size" && t("components.import.adopted.window", { width: window.width, height: window.height }),
    window.type === "fullscreen" && t("components.import.adopted.fullscreen"),
    f.group != null && t("components.import.adopted.group", { group: f.group }),
    f.notes !== "" && t("components.import.adopted.notes"),
  ].filter((item) => item !== false);
}

function ContentsDialog({ source, name, onClose }: { source: ForeignInstance; name: string; onClose: () => void }) {
  const { t } = useI18n();
  const adopted = [...useContentsOf()(source), ...useAdoptedSettings(source)];
  const rows = (items: string[]) => items.map((item) => <Row key={item}><span className="main">{item}</span></Row>);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={name} footer={<DialogClose>{t("common.close")}</DialogClose>}>
      <div className="dense">
        {adopted.length > 0 && <><Part title={t("components.import.adoptedLabel")} />{rows(adopted)}</>}
        {source.notAdopted.length > 0 && <><Part title={t("components.import.notAdoptedLabel")} />{rows(source.notAdopted.map((reason) => t(NOT_ADOPTED_KEYS[reason])))}</>}
      </div>
    </Dialog>
  );
}

/** `taken`: Der laufende Import ist mit ihr schon fertig, während andere noch kopieren. */
function ForeignRow({ source, selection, taken, onRename, onInspect }: { source: ForeignInstance; selection: ForeignSelection; taken: boolean; onRename: () => void; onInspect: () => void }) {
  const { t } = useI18n();
  const job = useJob(importTarget(source));
  const able = importable(source);
  const name = selection.nameOf(source);
  const reason = source.imported ? t("create.import.done") : source.unsupported && `${source.unsupported}. ${t("components.import.unsupportedAlternative")}`;
  const choice = (
    <button type="button" role="checkbox" aria-checked={selection.isChosen(source)} disabled={!able} className="row choice" onClick={() => selection.toggle(source)}>
      <CheckMark />
      <RowText title={name} sub={reason || loaderLine(source)} />
      {able && (taken
        ? <Flag icon="check">{t("create.import.taken")}</Flag>
        : <span className="sub">{job ? (job.percent === null ? job.label : `${job.percent} %`) : formatSize(source.contents.sizeBytes)}</span>)}
    </button>
  );
  if (!able) return choice;
  return (
    <div className="new-with-more">
      {choice}
      <Menu
        items={[
          { id: "rename", icon: "edit", text: t("common.rename"), onSelect: onRename },
          { id: "contents", icon: "list", text: t("create.import.contents"), onSelect: onInspect },
        ]}
        trigger={<IconButton icon="more" label={t("create.moreFor", { name })} />}
      />
    </div>
  );
}

function ForeignList({ selection, taken }: { selection: ForeignSelection; taken: string[] }) {
  const { t } = useI18n();
  const [renaming, setRenaming] = useState<ForeignInstance | null>(null);
  const [inspected, setInspected] = useState<ForeignInstance | null>(null);
  const { all, selectable, chosen, nameOf } = selection;
  const launchers = FOREIGN_LAUNCHERS.filter((launcher) => all.some((source) => source.launcher === launcher));
  const allChosen = chosen.length === selectable.length;
  const chooseAll = selectable.length > 0 && (
    <Button look="bare" className="-mr-3.5" onClick={allChosen ? selection.clear : selection.chooseAll}>{t(allChosen ? "components.import.clearSelection" : "components.import.chooseAll")}</Button>
  );
  return (
    <>
      {launchers.map((launcher, i) => (
        <div key={launcher} role="group" aria-label={FOREIGN_LAUNCHER_LABELS[launcher]}>
          <Part title={FOREIGN_LAUNCHER_LABELS[launcher]} end={i === 0 && chooseAll} />
          {all.filter((source) => source.launcher === launcher).map((source) => (
            <ForeignRow key={source.path} source={source} selection={selection} taken={taken.includes(source.path)} onRename={() => setRenaming(source)} onInspect={() => setInspected(source)} />
          ))}
        </div>
      ))}
      {renaming && (
        <NameDialog
          title={t("common.rename")} label={t("components.import.nameLabel")} initial={nameOf(renaming)} maxLength={NAME_MAX_LENGTH} pending={false}
          onSubmit={(name) => {
            selection.rename(renaming, name);
            setRenaming(null);
          }}
          onClose={() => setRenaming(null)}
        />
      )}
      {inspected && <ContentsDialog source={inspected} name={nameOf(inspected)} onClose={() => setInspected(null)} />}
    </>
  );
}

/** Gibt gleichnamigen Instanzen verschiedene Namen, wie sie auch in der Bibliothek stünden. */
function withUniqueNames(choices: ForeignChoice[], taken: string[]): ForeignChoice[] {
  const used = [...taken];
  return choices.map(({ source, name }) => {
    const free = uniqueName(name, used);
    used.push(free);
    return { source, name: free };
  });
}

/** Instanzen aus anderen Launchern übernehmen, auch mehrere auf einmal. */
export function useImportWay({ names, fresh, target }: WayContext, active: boolean): Way {
  const { t } = useI18n();
  const selection = useForeignSelection(active);
  const importer = useImportInstances();
  const contentsOf = useContentsOf();
  const running = useContentState((state) => state.target);
  const { detected, all, addFolder } = selection;
  const chosen = withUniqueNames(selection.chosen, names);

  async function chooseFolder() {
    const [folder] = await api.pickPaths({ directory: true, title: t("components.import.folderTitle") });
    if (folder) await addFolder(folder);
  }
  const folderFailed = (error: unknown) => toast.error(t("components.import.folderScanFailed"), { description: errorMessage(error) });

  async function create(name: string): Promise<Created[]> {
    const choices = chosen.length === 1 ? [{ ...chosen[0], name }] : chosen;
    const label = choices.length === 1 ? name : t("create.many", { n: choices.length });
    const instances = await inQueue({ target, name: label, label: t("components.newInstance.importTask", { name: label }), work: () => importer.run(choices) });
    // Der Import liefert nur, was geklappt hat; welche Instanz woher kam, sagt ihr Name.
    return (instances ?? []).map((instance, i) => {
      const at = choices.findIndex((choice) => choice.name === instance.name);
      return { instance, landscape: fresh[(at < 0 ? i : at) % fresh.length] };
    });
  }

  function list() {
    if (detected.error) return <ErrorBox title={t("components.import.searchFailed")} error={detected.error} onRetry={() => void detected.refetch()} />;
    if (detected.isPending) return <div className="pt-6"><SkelRows n={4} /></div>;
    if (!all.length) return <Empty title={t("components.import.noneFound")}>{t("components.import.noneFoundHint")}</Empty>;
    return <ForeignList selection={selection} taken={importer.taken} />;
  }

  return {
    target: chosen.some(({ source }) => importTarget(source) === running) ? running! : target,
    plans: chosen.map(({ source, name }, i) => ({ id: importTarget(source), name, landscape: fresh[i % fresh.length], facts: contentsOf(source) })),
    create,
    content: (
      <>
        <SheetScroll>
          {list()}
          {api.capabilities.pickPaths && (
            <div className="pt-5"><Button icon="folder" iconSize={18} onClick={() => void chooseFolder().catch(folderFailed)}>{t("create.import.folder")}</Button></div>
          )}
        </SheetScroll>
        {chosen.length > 0 && <SheetFoot><p className="sub">{t("components.newInstance.importNote")} {t("create.import.commands")}</p></SheetFoot>}
      </>
    ),
  };
}
