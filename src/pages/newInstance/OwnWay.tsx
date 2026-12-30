import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useProjects } from "@/hooks/useContent";
import { useCreateInstance } from "@/hooks/useInstances";
import { useI18n } from "@/i18n";
import { Button, Icon, Note, SheetFoot } from "@/ui";
import { uniqueName } from "@/lib/names";
import { LOADER_LABELS } from "@/lib/types";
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

/** Schritt für Schritt selbst bauen: Jede Entscheidung legt eine Schicht auf das Modell. */
export function useOwnWay(ctx: WayContext, active: boolean): Way {
  const { t } = useI18n();
  const qc = useQueryClient();
  const { patch, names, target } = ctx;
  const plan = useOwnPlan(ctx, active);
  const createInstance = useCreateInstance();
  const { step, seen, version, loader, build, newestBuild, starters, landscape } = plan;
  const projects = useProjects(starters.contents.map(({ projectId }) => projectId)).data;
  /** So viele Mods des Startpakets sind schon geladen. */
  const [done, setDone] = useState<number | null>(null);

  const following = STEPS[STEPS.findIndex(({ id }) => id === step) + 1]?.id;
  // Zum ersten Schritt führt kein „Weiter“.
  const next = following === "minecraft" ? undefined : following;
  function goTo(to: Step) {
    const index = STEPS.findIndex(({ id }) => id === to);
    patch({ step: index ? to : null, seen: String(Math.max(seen, index)) });
  }

  async function create(name: string): Promise<Created[]> {
    const input = { name, minecraftVersion: version, loader, loaderVersion: build, memoryMb: plan.memoryMb };
    const bare = await createInstance.mutateAsync(input).catch(() => null);
    if (!bare) return [];
    const nameOf = (projectId: string) => projects?.get(projectId)?.title ?? projectId;
    const created = await furnish(qc, bare, { landscape, contents: starters.contents, nameOf, target, onProgress: setDone });
    setDone(null);
    return [created];
  }

  const values: Record<Step, string> = {
    minecraft: version,
    loader: loader === "vanilla" ? t("create.value.noLoader") : `${LOADER_LABELS[loader]} ${build ?? newestBuild}`,
    mods: loader === "vanilla" ? t("create.value.needsLoader") : t(`create.starter.${starters.chosen}`),
    landscape: t(`create.landscape.${landscape}`),
  };
  const count = starters.contents.length;
  const Content = STEP_CONTENT[step];
  return {
    target,
    plans: [{
      id: "own",
      name: uniqueName(`${t(`create.landscape.${landscape}`)} ${version}`.trim(), names),
      landscape,
      facts: count ? [t(count === 1 ? "components.template.entryCount.one" : "components.template.entryCount.other", { n: count })] : [],
    }],
    blocked: plan.open,
    create,
    parts: done === null ? null : { done, total: count },
    rail: (disabled) => <LayerRail landscape={landscape} step={step} seen={seen} values={values} disabled={disabled} onStep={goTo} />,
    content: (
      <>
        <Notes plan={plan} />
        <Content plan={plan} patch={patch} />
        {next && (
          <SheetFoot className="justify-end">
            <Button onClick={() => goTo(next)}>{t(`create.onward.${next}`)}<Icon name="right" size={18} /></Button>
          </SheetFoot>
        )}
      </>
    ),
  };
}
