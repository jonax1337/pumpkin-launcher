import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useNavigate } from "react-router";
import { Screen, TOP } from "@/app/Screen";
import { ErrorBox } from "@/components/ErrorBox";
import { Thumb } from "@/components/Thumb";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import { useBackgroundUpdates } from "@/hooks/useContent";
import { byRecent, groupsOf, useInstances } from "@/hooks/useInstances";
import { useDropPackToImport } from "@/hooks/usePackFiles";
import { usePersistedState } from "@/hooks/usePersistedState";
import { currentLanguage, useI18n } from "@/i18n";
import { Button, ContextMenu, Empty, Icon, Skel, type MenuEntry } from "@/ui";
import { newInstanceUrl } from "@/lib/routes";
import type { Instance } from "@/lib/types";
import { landscapeFor, useLookStore } from "@/store/look";
import { DeleteDialog } from "./instances/DeleteDialog";
import { EmptyLibrary } from "./instances/EmptyLibrary";
import { GroupNameDialog } from "./instances/GroupNameDialog";
import { GroupSection } from "./instances/GroupSection";
import { InstanceEntry, ListHeads } from "./instances/InstanceEntry";
import { useLibrarySelection } from "./instances/librarySelection";
import { resetFilters, useLibraryFilters } from "./instances/libraryStore";
import { LibraryToolbar } from "./instances/LibraryToolbar";
import {
  groupSpan, hasFilters, matchesFilters, orderedGroups, sectionsOf, shelfSize, versionsOf, type LibraryFilters, type Section, type Sort,
} from "./instances/libraryModel";
import { SelectionBar } from "./instances/SelectionBar";
import { useDragToGroup, type DropTarget } from "./instances/useDragToGroup";
import { useGroupActions } from "./instances/useGroupActions";
import { useKeepPlace } from "./instances/useKeepPlace";
import { useLibraryKeys } from "./instances/useLibraryKeys";
import { useLibrarySort } from "./instances/useLibrarySort";
import "./instances/library.css";

const SORTS: Record<Sort, (a: Instance, b: Instance) => number> = {
  recent: byRecent,
  name: (a, b) => a.name.localeCompare(b.name, currentLanguage(), { numeric: true }),
  created: (a, b) => b.createdAt - a.createdAt,
  playtime: (a, b) => b.playtimeSecs - a.playtimeSecs,
};

/** Ab so vielen Instanzen beginnt die Bibliothek als Liste, solange niemand selbst gewählt hat. */
const LIST_FROM = 13;
const VIEWS = ["auto", "models", "list"] as const;
const VIEW_STORAGE_KEY = "vx-libview";

/** Wo man im Regal war, für die Rückkehr aus einer Instanz. */
let shelfScroll = 0;

const subscribeToResize = (onChange: () => void) => {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
};
const useWindowSize = () => [
  useSyncExternalStore(subscribeToResize, () => window.innerWidth),
  useSyncExternalStore(subscribeToResize, () => window.innerHeight),
];

/** Was die Suche und die Filter übrig lassen, wenn es nichts ist. */
function NoResults({ filters }: { filters: LibraryFilters }) {
  const { t } = useI18n();
  const query = filters.query.trim();
  const filtered = filters.loader !== "all" || filters.version !== "all";
  const text = !query ? t("library.noneMatchFilters") : t(filtered ? "library.noneMatchQueryAndFilters" : "library.noneMatchQuery", { query });
  return (
    <Empty className="lib-empty" title={t("library.nothingFound")} action={<Button onClick={resetFilters}>{t("library.reset")}</Button>}>
      {text}
    </Empty>
  );
}

/** Der Name, um den es gerade geht: eine neue Gruppe für `ids` oder ein neuer Name für `rename`. */
type Naming = { ids: string[] } | { rename: string } | null;

function Library({ instances }: { instances: Instance[] }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const filters = useLibraryFilters();
  const [sort, setSort] = useLibrarySort();
  const [view, setView] = usePersistedState(VIEW_STORAGE_KEY, VIEWS);
  const list = view === "list" || (view === "auto" && instances.length >= LIST_FROM);
  const { groupOrder, collapsed, setCollapsed } = useLookStore();
  const [width, height] = useWindowSize();
  const [naming, setNaming] = useState<Naming>(null);
  const [removing, setRemoving] = useState<Instance[] | null>(null);

  const groups = orderedGroups(groupsOf(instances), groupOrder);
  const everything = sectionsOf(instances, groups);
  // Ein einziger Abschnitt ohne Gruppe braucht keinen Kopf und lässt sich dann auch nicht zuklappen.
  const grouped = everything.length > 1 || everything[0][0] !== null;
  const isClosed = (group: string | null) => grouped && collapsed.includes(group ?? "");
  const shown = instances.filter((instance) => matchesFilters(instance, filters)).sort(SORTS[sort]);
  const sections = sectionsOf(shown, groups);
  const visibleIds = sections.filter(([group]) => !isClosed(group)).flatMap(([, members]) => members.map((instance) => instance.id));
  const { columns, picture } = shelfSize(everything.map(([, members]) => members.length), width, height, TOP);

  const selection = useLibrarySelection(visibleIds);
  const pickedInstances = instances.filter((instance) => selection.picked.includes(instance.id));
  const actions = useGroupActions(instances, groups);
  const askDelete = (ids: string[]) => setRemoving(instances.filter((instance) => ids.includes(instance.id)));
  const { drag, onPointerDown } = useDragToGroup(
    (id) => (selection.isChosen(id) ? [id, ...selection.picked.filter((other) => other !== id)] : [id]),
    (ids: string[], target: DropTarget) => (target === "new" ? setNaming({ ids }) : actions.move(ids, target.group)),
  );
  useLibraryKeys(selection, visibleIds, askDelete, !!drag);
  useKeepPlace();

  // Mit der Auswahlleiste verschwindet der Knopf, der den Fokus hatte: Er geht an „Auswählen“ zurück.
  const wasChoosing = useRef(false);
  useEffect(() => {
    if (wasChoosing.current && !selection.choosing && document.activeElement === document.body) document.querySelector<HTMLElement>(".lib-select")?.focus();
    wasChoosing.current = selection.choosing;
  }, [selection.choosing]);

  useEffect(() => {
    if (!drag) return;
    document.body.dataset.libDragging = "";
    return () => void delete document.body.dataset.libDragging;
  }, [!!drag]);

  // Updates sparsam im Hintergrund, zuletzt gespielte zuerst.
  useBackgroundUpdates(instances.filter((i) => i.mods.length > 0).sort(byRecent).map((i) => i.id));

  // Ergebnis von Suche, Filter, Sortierung und die Auswahl ansagen (nur Screenreader, beim Tippen nach kurzer Pause).
  const total = instances.length;
  const [said, say] = useAnnouncement(
    `${filters.query.trim().toLowerCase()}|${filters.loader}|${filters.version}|${sort}`,
    t(total === 1 ? "pages.instances.resultCount.one" : "pages.instances.resultCount.other", { shown: shown.length, total }),
  );
  const count = selection.picked.length;
  const [lastCount, setLastCount] = useState(0);
  if (count !== lastCount) {
    setLastCount(count);
    say(count ? t("detail.content.selectedCount", { n: count }) : t("detail.content.selectionCleared"));
  }

  const groupMenu = (group: string): MenuEntry[] => {
    const at = groups.indexOf(group);
    // Verschieben nur ungefiltert: Sonst wäre unklar, an wem vorbei eine Gruppe wandert.
    const movable = !hasFilters(filters);
    const members = instances.filter((instance) => instance.group === group).map((instance) => instance.id);
    return [
      { id: "rename", text: t("common.rename"), icon: "edit", onSelect: () => setNaming({ rename: group }) },
      ...(movable && at > 0 ? [{ id: "earlier", text: t("library.moveEarlier"), icon: "up" as const, onSelect: () => actions.shift(group, -1) }] : []),
      ...(movable && at < groups.length - 1 ? [{ id: "later", text: t("library.moveLater"), icon: "down" as const, onSelect: () => actions.shift(group, 1) }] : []),
      "-",
      {
        id: "select", text: t("library.selectGroup"), icon: "check",
        onSelect: () => {
          setCollapsed(group, false);
          selection.choose(members);
        },
      },
      { id: "dissolve", text: t("library.dissolveGroup"), icon: "close", onSelect: () => actions.dissolve(group) },
    ];
  };

  // Rechtsklick auf freie Fläche des Regals.
  const shelfMenu: MenuEntry[] = [
    { id: "new-instance", text: t("components.newInstance.title"), icon: "plus", onSelect: () => void navigate(newInstanceUrl()) },
    { id: "reset", text: t("pages.instances.resetSearch"), icon: "close", disabled: !hasFilters(filters), onSelect: resetFilters },
    "-",
    { id: "pick", text: t("pages.instances.pick"), icon: "check", disabled: !visibleIds.length || selection.choosing, onSelect: selection.start },
    { id: "select-all", text: t("pages.instances.selectAll"), icon: "models", disabled: !visibleIds.length || count === visibleIds.length, onSelect: () => selection.choose(visibleIds) },
  ];

  const section = ([group, members]: Section) => {
    const closed = isClosed(group);
    const own = drag?.ids.length === 1 && instances.find((i) => i.id === drag.ids[0])?.group === group;
    return (
      <GroupSection
        key={group ?? ""} name={group} heading={grouped} count={members.length} closed={closed} list={list}
        onFold={() => setCollapsed(group ?? "", !closed)} menu={group === null ? [] : groupMenu(group)}
        span={list ? 1 : groupSpan(members.length, columns)}
        target={!own && !!drag?.target && drag.target !== "new" && drag.target.group === group}
      >
        {members.map((instance) => (
          <InstanceEntry key={instance.id} instance={instance} list={list} selection={selection} showCreated={sort === "created"} lifted={!!drag?.ids.includes(instance.id)} />
        ))}
      </GroupSection>
    );
  };

  const dragged = drag && instances.find((instance) => instance.id === drag.ids[0]);

  return (
    <div className="lib" data-choosing={selection.choosing || undefined}>
      <h1 className="sr">{t("ui.nav.library")}</h1>
      <div className="sr" role="status" aria-live="polite" aria-atomic="true">{said}</div>
      {selection.choosing ? (
        <SelectionBar
          picked={pickedInstances} total={visibleIds.length} groups={groups}
          onChooseAll={() => selection.choose(visibleIds)} onMove={actions.move} onNewGroup={(ids) => setNaming({ ids })}
          onDelete={() => askDelete(selection.picked)} onDone={selection.end}
        />
      ) : (
        <LibraryToolbar
          filters={filters} versions={versionsOf(instances)} sort={sort} onSort={setSort} resettable={shown.length > 0}
          view={list ? "list" : "models"} onChoose={selection.start}
          onView={(next) => {
            setView(next);
            shelfScroll = 0;
          }}
        />
      )}
      <ContextMenu items={shelfMenu}>
        <div
          className="lib-shelf" onPointerDown={onPointerDown} onScroll={(e) => (shelfScroll = e.currentTarget.scrollTop)}
          ref={(shelf) => void (shelf && (shelf.scrollTop = shelfScroll))}
        >
          <div className={list ? "lib-sorted" : "lib-table"} style={{ "--cols": columns, "--pic": `${picture}px` } as CSSProperties}>
            {list && shown.length > 0 && <ListHeads showCreated={sort === "created"} />}
            {shown.length ? sections.map(section) : <NoResults filters={filters} />}
          </div>
        </div>
      </ContextMenu>
      {drag && dragged && (
        <>
          <div className="lib-ghost" data-over-new={drag.target === "new" || undefined} style={{ translate: `${drag.x}px ${drag.y}px` }}>
            <Thumb landscape={landscapeFor(dragged)} />
            <b>{drag.ids.length === 1 ? dragged.name : t("library.instances", { n: drag.ids.length })}</b>
          </div>
          <div className="lib-newgroup" data-drop-new="" data-target={drag.target === "new" || undefined}>
            <Icon name="plus" />
            {t("components.instance.newGroupTitle")}
          </div>
        </>
      )}
      {naming && (
        <GroupNameDialog
          title={t("ids" in naming ? "components.instance.newGroupTitle" : "library.renameGroup")}
          confirm={t("ids" in naming ? "library.create" : "common.rename")}
          initial={"ids" in naming ? "" : naming.rename}
          taken={groups}
          onSubmit={(name) => ("ids" in naming ? actions.move(naming.ids, name) : actions.rename(naming.rename, name))}
          onClose={() => setNaming(null)}
        />
      )}
      {removing && <DeleteDialog targets={removing} onClose={() => setRemoving(null)} onDeleted={selection.end} />}
    </div>
  );
}

/** Platzhalter, bis die Instanzen gelesen sind. */
function LoadingLibrary() {
  const { t } = useI18n();
  return (
    <div className="lib" aria-busy aria-label={t("components.common.loadingAria")}>
      <h1 className="sr">{t("ui.nav.library")}</h1>
      <div className="lib-bench"><Skel className="h-10 w-60" /></div>
      <div className="lib-shelf">
        <div className="flex flex-col gap-3">
          {Array.from({ length: 6 }, (_, i) => <Skel key={i} className="h-13" />)}
        </div>
      </div>
    </div>
  );
}

/** Bibliothek: alle Modelle auf dem Tisch, nach Gruppen. */
export function InstancesPage() {
  const { t } = useI18n();
  const { data: instances, error, refetch } = useInstances();
  // Eine aufs Fenster gezogene .mrpack führt zum Import.
  useDropPackToImport();
  if (instances && !instances.length) return <EmptyLibrary />;
  return (
    <Screen layout="none">
      {instances ? (
        <Library instances={instances} />
      ) : error ? (
        <div className="lib">
          <h1 className="sr">{t("ui.nav.library")}</h1>
          <ErrorBox className="px-12" title={t("pages.instances.loadErrorTitle")} error={error} onRetry={() => void refetch()} />
        </div>
      ) : (
        <LoadingLibrary />
      )}
    </Screen>
  );
}
