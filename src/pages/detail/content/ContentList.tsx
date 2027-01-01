import { useDeferredValue, useMemo, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import { useInstanceJobState } from "@/components/play/instanceJob";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import { usePersistedState } from "@/hooks/usePersistedState";
import { useRovingItems } from "@/hooks/useRovingItems";
import { useStableFn } from "@/hooks/useStableFn";
import { useI18n } from "@/i18n";
import { Button, ButtonLink, Empty, IconButton, Menu, Part, SearchField, SheetHead, SheetScroll, SlimButton } from "@/ui";
import { KIND_LABEL_KEYS } from "@/lib/catalog";
import { CONTENT_SORTS, type ContentSort } from "@/lib/contentSort";
import { discoverUrl } from "@/lib/routes";
import type { ModKind } from "@/lib/types";
import type { Layer } from "@/stage/landscapes";
import { AddLoaderDialog } from "../layers/LoaderLayer";
import { ContentRow } from "./ContentRow";
import { focusAfterRemoving, focusSoon } from "./focus";
import { ProfilePick } from "./ProfilePick";
import { UpdatesDialog } from "./UpdatesDialog";
import { useContentRows } from "./useContentRows";
import { useContentSelection } from "./useContentSelection";
import type { ContentModel } from "./useInstanceContent";

const ALL_KINDS: ModKind[] = ["mod", "resourcepack", "shader"];
/** Ab so vielen Inhalten stehen die Zeilen enger. */
const DENSE_FROM = 41;

type Selection = ReturnType<typeof useContentSelection>;

type ContentListProps = {
  model: ContentModel;
  modsOnly: boolean;
  /** Fehlt, wo es keinen Dateidialog gibt. */
  pickFiles: (() => void) | undefined;
  /** Die Schicht der Zeile unter Zeiger oder Fokus, `null` ohne. */
  onPoint: (block: Layer | null) => void;
};

/** Die Inhalte einer Instanz, alle oder (`modsOnly`) nur die Mods. */
export function ContentList({ model, modsOnly, pickFiles, onPoint }: ContentListProps) {
  const { t } = useI18n();
  const { instance } = model;
  const [search, setSearch] = useState("");
  const [sort, setSort] = usePersistedState<ContentSort>("instance.contentSort", CONTENT_SORTS);
  const kinds = modsOnly ? (["mod"] as ModKind[]) : ALL_KINDS;
  const inLayer = instance.mods.filter((m) => kinds.includes(m.kind));

  // Tippen soll nicht jede Zeile bei jedem Zeichen neu bauen: der Filter folgt, sobald Zeit ist.
  const query = useDeferredValue(search.trim());
  const needle = query.toLowerCase();
  // Pakete und Shader stehen erst da, wenn die Auswahl des Spiels gelesen ist: sonst kippten ihre Schalter und die Reihenfolge.
  const { pending } = model.packs;
  const rows = useContentRows(model, sort, needle).filter(({ mod }) => kinds.includes(mod.kind) && !(pending && mod.kind !== "mod"));
  const [said, say] = useAnnouncement(
    needle, t(inLayer.length === 1 ? "detail.content.visibleCount.one" : "detail.content.visibleCount.other", { visible: rows.length, total: inLayer.length }),
  );
  const selection = useContentSelection(new Set(inLayer.map((m) => m.id)), say);
  const roving = useRovingItems<HTMLDivElement>({ item: ".content-row", primary: "[role=checkbox]" });
  const onPick = useStableFn(selection.toggle);

  function onKeyDown(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === "Escape" && selection.pickedLive.length) selection.clear();
    else if (e.key === "a" && (e.ctrlKey || e.metaKey)) selection.setMany(rows.map(({ mod }) => mod.id), true);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  if (!inLayer.length) return <SheetScroll><EmptyList model={model} modsOnly={modsOnly} pickFiles={pickFiles} /></SheetScroll>;

  const tools = (
    <>
      {pickFiles && <SlimButton disabled={model.jobRunning} onClick={pickFiles}>{t("build.addFile")}</SlimButton>}
      <Menu
        items={CONTENT_SORTS.map((id) => ({ id, text: t(`build.sort.${id}`), checked: id === sort, onSelect: () => setSort(id) }))}
        trigger={<SlimButton iconEnd="down" aria-label={t("build.sortLabel", { sort: t(`build.sort.${sort}`) })}>{t(`build.sort.${sort}`)}</SlimButton>}
      />
    </>
  );
  const sections = kinds.map((kind) => ({ kind, entries: rows.filter(({ mod }) => mod.kind === kind) })).filter(({ entries }) => entries.length);

  return (
    <div className="contents" onKeyDown={onKeyDown}>
      <div className="sr" role="status" aria-live="polite" aria-atomic="true">{said}</div>
      {selection.pickedLive.length > 0
        ? <PickedHead model={model} selection={selection} selectAll={rows.length > selection.pickedLive.length ? () => selection.setMany(rows.map(({ mod }) => mod.id), true) : undefined} />
        : <ListHead model={model} search={search} onSearch={setSearch} />}
      <SheetScroll dense={instance.mods.length >= DENSE_FROM}>
        {!sections.length && !pending && (
          <Empty
            title={t("build.empty.noMatchTitle")}
            action={<ButtonLink icon="search" to={discoverUrl({ tab: "mod", instance: instance.id, query })}>{t("build.empty.searchDiscover")}</ButtonLink>}
          >
            {t("build.empty.noMatch", { query })}
          </Empty>
        )}
        <div {...roving} className="content-parts">
          {sections.map(({ kind, entries }, i) => (
            <section key={kind} aria-label={t(KIND_LABEL_KEYS[kind])}>
              <Part title={t(KIND_LABEL_KEYS[kind])} count={entries.length} end={i === 0 && tools} />
              {entries.map((entry) => (
                <ContentRow
                  key={entry.mod.id} model={model} entry={entry} picked={selection.picked.has(entry.mod.id)} onPick={onPick} showSize={sort === "size"} onPoint={onPoint}
                />
              ))}
            </section>
          ))}
        </div>
      </SheetScroll>
    </div>
  );
}

function ListHead({ model, search, onSearch }: { model: ContentModel; search: string; onSearch: (text: string) => void }) {
  const { t } = useI18n();
  const { instance, updateFor } = model;
  const [updating, setUpdating] = useState(false);
  const n = updateFor.size;
  return (
    <SheetHead>
      <SearchField value={search} onChange={onSearch} label={t("build.searchLabel")} placeholder={t("build.search")} />
      {instance.mods.some((m) => m.kind === "mod") && <ProfilePick instance={instance} locked={model.locked} />}
      {n > 0 && (
        <Button icon="update" disabled={model.locked || model.jobRunning} aria-label={t(n === 1 ? "build.updateAllLabel.one" : "build.updateAllLabel.other", { n })} onClick={() => setUpdating(true)}>
          <span>{n}<span className="word"> {t("build.updateAll")}</span></span>
        </Button>
      )}
      <ButtonLink look="strong" icon="plus" to={discoverUrl({ tab: instance.loader === "vanilla" ? "resourcepack" : "mod", instance: instance.id })}>{t("common.add")}</ButtonLink>
      <UpdatesDialog instance={instance} open={updating} onOpenChange={setUpdating} />
    </SheetHead>
  );
}

/** Kopf, solange etwas ausgewählt ist. */
function PickedHead({ model, selection, selectAll }: { model: ContentModel; selection: Selection; selectAll: (() => void) | undefined }) {
  const { t } = useI18n();
  const { pickedLive, clear } = selection;
  const [updating, setUpdating] = useState(false);
  const mods = useMemo(() => model.instance.mods.filter((m) => pickedLive.includes(m.id)), [model.instance.mods, pickedLive]);
  const updatable = pickedLive.filter((id) => model.updateFor.has(id));
  const switchable = mods.filter(model.canSwitch);
  const done = (act: () => void) => () => {
    act();
    clear();
    // Der Kopf wechselt zurück zur Suche; der Fokus soll nicht auf die Seite fallen.
    focusSoon(() => document.querySelector<HTMLElement>(".sheet .head input[type=search]"));
  };
  // Nicht ins Suchfeld: Dort gälte Strg+Z dem Text, nicht dem Entfernen.
  const removePicked = () => {
    model.remove(pickedLive);
    focusAfterRemoving(pickedLive);
    clear();
  };
  return (
    <SheetHead>
      <div className="content-picked">
        <b>{pickedLive.length} {t("build.selected")}</b>
        {selectAll && <SlimButton className="word" aria-label={t("detail.content.selectAll")} onClick={selectAll}>{t("build.layer.all")}</SlimButton>}
      </div>
      <Button disabled={!switchable.length} onClick={done(() => void model.setOn(switchable, true))}>{t("detail.content.switchOn")}</Button>
      <Button disabled={!switchable.length} onClick={done(() => void model.setOn(switchable, false))}>{t("detail.content.switchOff")}</Button>
      {/* Wird es eng, stehen diese beiden nur als Symbol da (content.css), damit die Anzahl ihr Wort behält. */}
      {updatable.length > 0 && (
        <Button
          className="content-act" icon="update" aria-label={t("detail.content.updateAction")} title={t("detail.content.updateAction")} disabled={model.locked || model.jobRunning}
          onClick={updatable.length > 1 ? () => setUpdating(true) : done(() => model.runUpdates(updatable))}
        >
          <span>{t("detail.content.updateAction")}</span>
        </Button>
      )}
      <Button className="content-act" bad icon="trash" aria-label={t("common.remove")} title={t("common.remove")} disabled={model.locked} onClick={removePicked}>
        <span>{t("common.remove")}</span>
      </Button>
      <IconButton icon="close" label={t("detail.content.clearSelection")} onClick={done(() => undefined)} />
      <UpdatesDialog instance={model.instance} ids={updatable} open={updating} onOpenChange={setUpdating} />
    </SheetHead>
  );
}

function EmptyList({ model: { instance, locked, jobRunning }, modsOnly, pickFiles }: { model: ContentModel; modsOnly: boolean; pickFiles: (() => void) | undefined }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [addingLoader, setAddingLoader] = useState(false);
  const furnishing = useInstanceJobState(instance.id)?.furnished != null;
  if (furnishing) return <Empty title={t("build.empty.furnishingTitle")}>{t("build.empty.furnishingText")}</Empty>;
  const ownFile = pickFiles && <Button className="ml-2" disabled={jobRunning} onClick={pickFiles}>{t("build.addFile")}</Button>;
  if (instance.loader === "vanilla")
    return (
      <>
        <Empty title={t("build.empty.vanillaTitle")} action={<><Button look="strong" icon="plus" disabled={locked} onClick={() => setAddingLoader(true)}>{t("build.empty.addLoader")}</Button>{ownFile}</>}>
          {t("build.empty.vanillaText")}
        </Empty>
        {addingLoader && <AddLoaderDialog instance={instance} onClose={() => setAddingLoader(false)} />}
      </>
    );
  const add = () => void navigate(discoverUrl({ tab: "mod", instance: instance.id }));
  // Leere Schicht „Mods“, während es Pakete oder Shader gibt.
  const others = modsOnly && instance.mods.length > 0;
  return (
    <Empty
      title={t(others ? "build.empty.modsTitle" : "build.empty.title")}
      action={<><Button look="strong" icon="plus" onClick={add}>{t(others ? "build.empty.addMods" : "build.empty.add")}</Button>{ownFile}</>}
    >
      {t(others ? "build.empty.modsText" : "build.empty.text")}
    </Empty>
  );
}
