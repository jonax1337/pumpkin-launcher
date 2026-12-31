import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LandscapePicker } from "@/components/LandscapePicker";
import { ErrorBox } from "@/components/ErrorBox";
import { useMemory } from "@/hooks/useMemory";
import { useProjects } from "@/hooks/useContent";
import { currentLanguage, useI18n } from "@/i18n";
import { Button, ChoiceGroup, ChoiceRow, Empty, Flag, Option, Part, Row, RowText, SearchField, Select, SheetHead, SheetScroll, Skel, Switch } from "@/ui";
import { TYPE_ONE_KEYS } from "@/lib/catalog";
import { formatMemory, MB_PER_GB } from "@/lib/format";
import { LOADER_LABELS, type ModLoader, type VersionEntry } from "@/lib/types";
import { ContentIcon } from "./ContentIcon";
import { STARTERS, type Step } from "./ownPlan";
import { updateName } from "./updateNames";
import { LOADER_CHOICES, type OwnPlan } from "./useOwnPlan";
import type { StarterContent } from "./useStarters";
import type { WayContext } from "./way";

type StepProps = { plan: OwnPlan; patch: WayContext["patch"] };

export function SkelRows({ n }: { n: number }) {
  return Array.from({ length: n }, (_, i) => <Row key={i}><Skel className="h-5 w-2/5" /></Row>);
}

// ---------- Minecraft ----------

const MEMORY_STEPS_GB = [2, 4, 6, 8, 12, 16];
/** Steht im Auswahlfeld für „keine eigene Wahl“. */
const DEFAULT_MEMORY = "default";

function MemoryOption({ plan, patch }: StepProps) {
  const { t } = useI18n();
  const { value, max, isAuto } = useMemory();
  const steps = MEMORY_STEPS_GB.map((gb) => gb * MB_PER_GB).filter((mb) => mb <= max && mb !== value);
  const standard = t(isAuto ? "create.memory.recommended" : "create.memory.fromSettings", { ram: formatMemory(value) });
  return (
    <Option label={t("ui.memory.label")}>
      <Select
        ariaLabel={t("ui.memory.label")}
        value={plan.memoryMb ? String(plan.memoryMb) : DEFAULT_MEMORY}
        options={[{ value: DEFAULT_MEMORY, label: standard }, ...steps.map((mb) => ({ value: String(mb), label: formatMemory(mb) }))]}
        onChange={(mb) => patch({ memory: mb === DEFAULT_MEMORY ? null : mb })}
      />
    </Option>
  );
}

const monthOf = (releaseTime: string) => new Intl.DateTimeFormat(currentLanguage(), { month: "long", year: "numeric" }).format(new Date(releaseTime));

/** Wie eine Version heißt: ein Release nach seinem Update, alles andere nach seiner Art. */
function useVersionName() {
  const { t } = useI18n();
  return ({ id, type }: VersionEntry) => {
    if (type === "release") return updateName(id);
    if (type === "snapshot") return t("components.version.prerelease");
    return t(type === "old_beta" ? "components.version.type.beta" : "components.version.type.alpha");
  };
}

function VersionList({ plan, patch, query }: StepProps & { query: string }) {
  const { t } = useI18n();
  const nameOf = useVersionName();
  const group = useRef<HTMLDivElement>(null);
  const { versions, releases, version, previews } = plan;
  const loaded = !!versions.data;
  const showChosen = (block: ScrollLogicalPosition) => group.current?.querySelector('[aria-checked="true"]')?.scrollIntoView({ block });
  // Die gewählte Version steht beim Öffnen im Blick, auch wenn sie weit unten in der Liste liegt.
  useLayoutEffect(() => void showChosen("center"), [loaded]);
  // Ein Hinweis zur Wahl nimmt der Liste unten Platz weg: Die angeklickte Zeile bleibt sichtbar.
  useLayoutEffect(() => void showChosen("nearest"), [plan.notes.length]);

  if (versions.error && !versions.data) return <ErrorBox title={t("components.version.loadFailed")} error={versions.error} onRetry={() => void versions.refetch()} />;
  if (!versions.data) return <SkelRows n={10} />;

  const words = query.trim().toLowerCase();
  const list = (previews ? versions.data : releases).filter((v) => `${v.id} ${nameOf(v)}`.toLowerCase().includes(words));
  if (!list.length)
    return (
      <Empty title={t("components.version.none")} action={!previews && <Button onClick={() => patch({ previews: "1" })}>{t("create.version.withPreviews")}</Button>}>
        {t("create.version.noMatch", { query: query.trim() })}
      </Empty>
    );
  const chosenShown = list.some(({ id }) => id === version);
  return (
    <div ref={group}>
      <ChoiceGroup label={t("components.newInstance.mcVersion")}>
        {list.map((v, i) => (
          <ChoiceRow key={v.id} checked={v.id === version} stop={v.id === version || (!chosenShown && i === 0)} onClick={() => patch({ version: v.id, build: null })}>
            <div className="main new-version"><b>{v.id}</b><span>{nameOf(v)}</span></div>
            {v === releases[0] && <Flag>{t("create.version.newest")}</Flag>}
            <span className="sub new-date">{monthOf(v.releaseTime)}</span>
          </ChoiceRow>
        ))}
      </ChoiceGroup>
    </div>
  );
}

function MinecraftStep({ plan, patch }: StepProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  return (
    <>
      <SheetHead>
        <SearchField value={query} onChange={setQuery} label={t("create.version.search")} />
        <label className="new-aside">
          {t("create.version.previews")}
          <Switch checked={plan.previews} onChange={(on) => patch({ previews: on ? "1" : null })} label={t("components.version.showPrereleases")} />
        </label>
      </SheetHead>
      <SheetScroll dense><VersionList plan={plan} patch={patch} query={query} /></SheetScroll>
      <div className="new-memory"><MemoryOption plan={plan} patch={patch} /></div>
    </>
  );
}

// ---------- Loader ----------

/** Steht im Auswahlfeld für „immer die neueste“. */
const NEWEST_BUILD = "newest";

function LoaderBuildOption({ plan, patch }: StepProps) {
  const { t } = useI18n();
  const { builds, build, newestBuild } = plan;
  const label = ({ version, stable }: OwnPlan["builds"][number]) => version + (stable ? "" : t("components.version.prereleaseSuffix"));
  return (
    <Option label={t("components.newInstance.loaderVersion")}>
      {builds.length ? (
        <Select
          ariaLabel={t("components.newInstance.loaderVersion")}
          value={build ?? NEWEST_BUILD}
          options={[
            { value: NEWEST_BUILD, label: t("create.loader.newestBuild", { version: newestBuild }) },
            ...builds.filter(({ version }) => version !== newestBuild).map((b) => ({ value: b.version, label: label(b) })),
          ]}
          onChange={(next) => patch({ build: next === NEWEST_BUILD ? null : next })}
        />
      ) : <Skel className="h-10 w-40" />}
    </Option>
  );
}

function LoaderStep({ plan, patch }: StepProps) {
  const { t } = useI18n();
  const { loader: chosen, loaders, version } = plan;
  function row(loader: ModLoader) {
    const missing = loaders.stateOf(loader) === "missing";
    return (
      <ChoiceRow key={loader} checked={loader === chosen} disabled={missing} onClick={() => patch({ loader, build: null })}>
        <RowText
          title={loader === "vanilla" ? t("create.loader.none") : LOADER_LABELS[loader]}
          sub={missing ? (loaders.reasonFor(loader) ?? t("create.loader.missing", { version })) : t(`create.loader.${loader}`)}
        />
        {loader === "fabric" && !missing && <Flag>{t("create.recommended")}</Flag>}
      </ChoiceRow>
    );
  }
  return (
    <SheetScroll className="new-near">
      <ChoiceGroup label={t("components.common.loader")}>{LOADER_CHOICES.map(row)}</ChoiceGroup>
      {chosen !== "vanilla" && loaders.stateOf(chosen) !== "unreachable" && <LoaderBuildOption plan={plan} patch={patch} />}
    </SheetScroll>
  );
}

// ---------- Mods ----------

/** Was im gewählten Startpaket steckt, in der Reihenfolge des Pakets. */
function StarterContents({ contents }: { contents: StarterContent[] }) {
  const { t } = useI18n();
  const projects = useProjects(contents.map(({ projectId }) => projectId)).data;
  return (
    <>
      <Part title={t("create.starter.contents")} count={contents.length} />
      <div className="dense new-pair">
        {contents.map(({ projectId, kind }) => {
          const project = projects?.get(projectId);
          return (
            <Row key={projectId}>
              <ContentIcon url={project?.icon_url} />
              {project ? <RowText title={project.title} /> : <Skel className="h-4 w-24" />}
              {kind === "shader" && <span className="sub">{t(TYPE_ONE_KEYS.shader)}</span>}
            </Row>
          );
        })}
      </div>
    </>
  );
}

function ModsStep({ plan, patch }: StepProps) {
  const { t } = useI18n();
  const { loader, starters, target } = plan;
  if (loader === "vanilla")
    return (
      <SheetScroll>
        <Empty title={t("create.plain.title")} action={<Button onClick={() => patch({ loader: null, build: null })}>{t("create.plain.takeFabric")}</Button>}>{t("create.plain.text")}</Empty>
      </SheetScroll>
    );
  return (
    <SheetScroll className="new-near">
      <ChoiceGroup label={t("create.starter.label")}>
        {STARTERS.map(({ id }) => {
          const missing = starters.state === "ready" && !starters.fits(id);
          return (
            <ChoiceRow key={id} checked={id === starters.chosen} disabled={missing || (starters.state === "unreachable" && id !== "none")} onClick={() => patch({ mods: id })}>
              <RowText title={t(`create.starter.${id}`)} sub={missing ? t("create.starter.missing", { target }) : t(`create.starter.${id}.text`)} />
              {id === "speed" && !missing && <Flag>{t("create.recommended")}</Flag>}
            </ChoiceRow>
          );
        })}
      </ChoiceGroup>
      {starters.state === "loading" && starters.chosen !== "none" && <SkelRows n={3} />}
      {starters.contents.length > 0 && <StarterContents contents={starters.contents} />}
    </SheetScroll>
  );
}

// ---------- Landschaft ----------

function LandscapeStep({ plan, patch }: StepProps) {
  const { t } = useI18n();
  const list = useRef<HTMLDivElement>(null);
  // Die vorgeschlagene Landschaft steht in kleinen Fenstern sonst unter dem Rand.
  useEffect(() => {
    list.current?.querySelector("[aria-checked=true]")?.scrollIntoView({ block: "nearest" });
  }, []);
  return <SheetScroll ref={list} className="new-near"><LandscapePicker value={plan.landscape} onChange={(landscape) => patch({ landscape })} label={t("create.step.landscape")} /></SheetScroll>;
}

/** Bogen einer Entscheidung. */
export const STEP_CONTENT: Record<Step, (props: StepProps) => React.ReactNode> = {
  minecraft: MinecraftStep, loader: LoaderStep, mods: ModsStep, landscape: LandscapeStep,
};
