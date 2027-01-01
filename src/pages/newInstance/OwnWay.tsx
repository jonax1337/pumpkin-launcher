import { useState } from "react";
import { useProjects } from "@/hooks/useContent";
import { useCreateInstance } from "@/hooks/useInstances";
import { useI18n } from "@/i18n";
import { Button, Icon, Note, SheetFoot } from "@/ui";
import { TYPE_ONE_KEYS } from "@/lib/catalog";
import { uniqueName } from "@/lib/names";
import { LOADER_LABELS } from "@/lib/types";
import { useContentQueue } from "@/store/contentQueue";
import { useContentState } from "@/store/contentState";
import { useFurnishing } from "@/store/furnishing";
import { furnish } from "./createOwn";
import { LayerRail } from "./LayerRail";
import { STEP_CONTENT } from "./OwnSteps";
import { STEPS, type Step } from "./ownPlan";
import { useOwnPlan, type OwnPlan } from "./useOwnPlan";
import type { Created, Way, WayContext } from "./way";

function Notes({ plan }: { plan: OwnPlan }) {
  const { t } = useI18n();
  const { notes, loaders, loader, starters } = plan;
  return (
    <>
      {notes.length > 0 && <Note icon="info" role="status">{notes.join(" ")}</Note>}
      {loaders.stateOf(loader) === "unreachable" && (
        <Note tone="warn" role="status" actions={<Button icon="refresh" onClick={() => loaders.retry(loader)}>{t("common.retry")}</Button>}>
          {t("components.loader.unreachable", { loader: LOADER_LABELS[loader] })}
        </Note>
      )}
      {loaders.stateOf(loader) === "ready" && loader !== "vanilla" && starters.state === "unreachable" && (
        <Note tone="warn" role="status" actions={<Button icon="refresh" onClick={starters.retry}>{t("common.retry")}</Button>}>{t("create.starter.unreachable")}</Note>
      )}
    </>
  );
}

/** So viele Mods des Startpakets sind schon geladen, null, solange der Vorgang wartet. Vorher gilt null Mods: Das Modell baut sich auf, während sich die Schichten schließen. */
function useDone(target: string): number | null {
  const furnishing = useFurnishing();
  const running = useContentState((state) => (state.target === target ? state.active : null));
  const waiting = useContentQueue((state) => state.jobs.some((job) => job.target === target));
  if (waiting) return null;
  return running === furnishing.operationId ? furnishing.done : 0;
}

/** Schritt für Schritt selbst bauen: Jede Entscheidung legt eine Schicht auf das Modell. */
export function useOwnWay(ctx: WayContext, active: boolean): Way {
  const { t } = useI18n();
  const { patch, names, target } = ctx;
  const plan = useOwnPlan(ctx, active);
  const createInstance = useCreateInstance();
  const { step, seen, version, loader, build, newestBuild, starters, landscape } = plan;
  const projects = useProjects(starters.contents.map(({ projectId }) => projectId)).data;
  const [building, setBuilding] = useState(false);
  const done = useDone(target);

  const at = STEPS.findIndex(({ id }) => id === step);
  const following = STEPS[at + 1]?.id;
  // Zum ersten Schritt führt kein „Weiter“.
  const next = following === "minecraft" ? undefined : following;
  function goTo(to: Step) {
    const index = STEPS.findIndex(({ id }) => id === to);
    patch({ step: index ? to : null, seen: String(Math.max(seen, index)) });
  }

  const count = starters.contents.length;

  async function create(name: string): Promise<Created[]> {
    const input = { name, minecraftVersion: version, loader, loaderVersion: build, memoryMb: plan.memoryMb, landscape };
    setBuilding(count > 0);
    try {
      const bare = await createInstance.mutateAsync(input).catch(() => null);
      if (!bare) return [];
      const nameOf = (projectId: string) => projects?.get(projectId)?.title ?? projectId;
      const furnished = await furnish(bare, { landscape, contents: starters.contents, nameOf, target });
      return furnished ? [furnished] : [];
    } finally {
      setBuilding(false);
    }
  }

  const values: Record<Step, string> = {
    minecraft: version,
    loader: loader === "vanilla" ? t("create.value.noLoader") : `${LOADER_LABELS[loader]} ${build ?? newestBuild}`,
    mods: loader === "vanilla" ? t("create.value.needsLoader") : t(`create.starter.${starters.chosen}`),
    landscape: t(`create.landscape.${landscape}`),
  };
  const mods = starters.contents.filter(({ kind }) => kind === "mod").length;
  const Content = STEP_CONTENT[step];
  return {
    target,
    plans: [{
      id: "own",
      // Ohne Version noch kein Vorschlag: Sonst stünde erst „Pilzinsel“ groß da und spränge dann eine Stufe kleiner.
      name: version ? uniqueName(`${t(`create.landscape.${landscape}`)} ${version}`, names) : "",
      landscape,
      facts: [
        // Unter 1080 px zeigt die Leiste der Schichten die Wahl nicht.
        loader === "vanilla" ? t("create.loader.none") : LOADER_LABELS[loader],
        ...(mods ? [t(mods === 1 ? "components.import.modsOne" : "components.import.modsOther", { n: mods })] : []),
        ...(count > mods ? [t(TYPE_ONE_KEYS.shader)] : []),
      ],
    }],
    blocked: plan.open,
    create,
    parts: building && done !== null ? { done, total: count } : null,
    rail: () => <LayerRail landscape={landscape} step={step} seen={seen} values={values} onStep={goTo} />,
    back: at > 0 ? () => goTo(STEPS[at - 1].id) : undefined,
    content: (
      <>
        <Content plan={plan} patch={patch} />
        {/* Unter dem Inhalt: Ein Hinweis, der mit der Wahl erscheint, verschiebt die angeklickte Zeile nicht. */}
        <Notes plan={plan} />
        {next && (
          <SheetFoot className="justify-end">
            <Button onClick={() => goTo(next)}>{t(`create.onward.${next}`)}<Icon name="right" size={18} /></Button>
          </SheetFoot>
        )}
      </>
    ),
  };
}
