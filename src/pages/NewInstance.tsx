import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Screen } from "@/app/Screen";
import { useInstances } from "@/hooks/useInstances";
import { usePlay } from "@/hooks/usePlay";
import { useI18n, type TKey } from "@/i18n";
import { ButtonLink, Sheet, SheetTabs, TabPanel } from "@/ui";
import { TYPE_ONE_KEYS } from "@/lib/catalog";
import { progressLabel } from "@/lib/progress";
import { instanceUrl, readNewInstanceStart, type InstanceOrigin, type NewInstanceStart } from "@/lib/routes";
import type { Instance } from "@/lib/types";
import { LANDSCAPES } from "@/stage/landscapes";
import { chooseInstance } from "@/store/current";
import { landscapeFor } from "@/store/look";
import { Corner, CornerOfMany } from "./newInstance/Corner";
import { useFileWay } from "./newInstance/FileWay";
import { giveLandscape } from "@/hooks/giveLandscape";
import { useImportWay } from "./newInstance/ImportWay";
import { useJob, type JobState } from "./newInstance/job";
import { ClosedModel, TakenModels } from "./newInstance/Models";
import { freshLandscapes } from "./newInstance/ownPlan";
import { useOwnWay } from "./newInstance/OwnWay";
import { usePackWay } from "./newInstance/PackWay";
import { useTemplateWay } from "./newInstance/TemplateWay";
import type { Created, Plan, Way, WayContext } from "./newInstance/way";
import "./newInstance/new.css";

const TABS = ["own", "pack", "file", "template", "import"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABELS: Record<Tab, TKey> = {
  own: "create.tab.own", pack: TYPE_ONE_KEYS.modpack, file: "components.newInstance.tab.file", template: "components.newInstance.tab.template", import: "components.newInstance.tab.import",
};
const START_TABS: Record<NewInstanceStart["type"], Tab> = { blank: "own", import: "import", file: "file" };

const readTab = (params: URLSearchParams): Tab => TABS.find((tab) => tab === params.get("tab")) ?? START_TABS[readNewInstanceStart(params).type];

/** Führt dahin, wo man herkam: auf den Start oder in die Bibliothek. Escape klickt diesen Knopf. */
function BackButton() {
  const { t } = useI18n();
  const fromHome = (useLocation().state as InstanceOrigin | null)?.from === "home";
  return <ButtonLink look="bare" icon="back" className="back" data-back="" to={fromHome ? "/" : "/instances"}>{t(fromHome ? "ui.nav.home" : "ui.nav.library")}</ButtonLink>;
}

/** Die Angaben der Seite in der Adresse: Wer zurückkommt, findet sie wieder. */
function useAddress() {
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  function patch(changes: Record<string, string | null>) {
    // Aus der Adresse selbst: `params` hinkt ihr nach, wenn ein Klick zuerst das Namensfeld verlässt und dann etwas wählt.
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true, state });
  }
  return { params, patch };
}

/** Der getippte Name. Er gehört zu dem, wofür er getippt wurde: Ein anderes Modpack bringt seinen eigenen mit. */
function useTypedName({ params, patch }: Pick<WayContext, "params" | "patch">, plan: Plan | undefined) {
  const [typed, setTyped] = useState({ plan: params.get("named"), name: params.get("name") ?? "" });
  const own = plan && typed.plan === plan.id ? typed.name : null;
  return {
    /** Was im Feld steht. */
    shown: own ?? plan?.name ?? "",
    /** Womit angelegt wird: Ein leeres Feld heißt „wie vorgeschlagen“. */
    chosen: own?.trim() || (plan?.name ?? ""),
    type: (name: string) => plan && setTyped({ plan: plan.id, name }),
    keep: () => own !== null && patch(own.trim() ? { named: typed.plan, name: own } : { named: null, name: null }),
  };
}

/** Wohin es nach dem Anlegen geht: in die neue Instanz, bei mehreren in die Bibliothek. Wer die Seite verlassen hat, bekommt nur eine Meldung. */
function useArrival() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const play = usePlay();
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  return (created: Created[], start: boolean) => {
    const [{ instance, incomplete }] = created;
    const several = created.length > 1;
    const url = several ? "/instances" : instanceUrl(instance.id);
    const message = several ? t("create.takenMany", { n: created.length }) : t("components.instance.createdQuoted", { name: instance.name });
    if (!here.current) return void toast.success(message, { action: { label: t("common.open"), onClick: () => navigate(url) } });
    // Ersetzt die Seite: Zurück soll nicht wieder zum ausgefüllten Formular führen.
    void navigate(url, { replace: true });
    if (several) return void toast.success(message);
    chooseInstance(instance.id);
    if (start && !incomplete) void play(instance);
  };
}

/** Stand des Anlegens: aus dem laufenden Vorgang, bei mehreren Downloads aus deren Zahl. */
function jobOf(job: JobState | null, parts: Way["parts"]): JobState {
  if (parts) return { label: progressLabel({ operationId: "", phase: "download", ...parts }), percent: Math.round((parts.done / parts.total) * 100) };
  return job ?? { label: "", percent: null };
}

const NO_INSTANCES: Instance[] = [];

/** Was beim Klick auf „Anlegen“ galt. Es bleibt stehen, bis es fertig ist, auch wenn die neue Instanz schon in der Bibliothek auftaucht. */
interface Making {
  plans: Plan[];
  library: Instance[];
}

/** Neue Instanz: links wächst das Modell mit jeder Entscheidung, der Bogen rechts stellt die nächste. */
export function NewInstancePage() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const instances = useInstances().data ?? NO_INSTANCES;
  const [making, setMaking] = useState<Making | null>(null);
  const [target] = useState(() => `create:${crypto.randomUUID()}`);
  const { params, patch } = useAddress();
  const arrive = useArrival();

  const library = making?.library ?? instances;
  const context: WayContext = {
    target, params, patch,
    names: library.map(({ name }) => name),
    fresh: freshLandscapes(LANDSCAPES, library.map(landscapeFor)),
  };
  const tab = readTab(params);
  const file = useFileWay(context, !!making);
  const ways: Record<Tab, Way> = {
    own: useOwnWay(context, tab === "own"),
    pack: usePackWay(context, tab === "pack"),
    file,
    template: useTemplateWay(context),
    import: useImportWay(context, tab === "import"),
  };
  const way = ways[tab];
  const plans = making?.plans ?? way.plans;
  const plan = plans.at(0);
  const several = plans.length > 1;
  const name = useTypedName(context, plan);
  const running = useJob(way.target);
  const job = making && jobOf(running, way.parts);

  async function create(start: boolean) {
    if (making || way.blocked) return;
    setMaking({ plans, library });
    try {
      const created = await way.create(name.chosen);
      const furnished = await Promise.all(created.map(async (one) => ({ ...one, instance: await giveLandscape(qc, one.instance, one.landscape) })));
      if (furnished.length) arrive(furnished, start);
    } finally {
      setMaking(null);
    }
  }

  return (
    <Screen layout="sheet" landscape={plan?.landscape ?? context.fresh[0]}>
      <BackButton />
      {!several && <h1 className="sr">{t("components.newInstance.title")}</h1>}
      {way.rail?.(!!making)}
      {!way.rail && !several && <ClosedModel landscape={plan?.landscape ?? context.fresh[0]} empty={!plan} held={file.held} percent={job?.percent ?? null} />}
      {several && <TakenModels plans={plans} />}
      {several && <CornerOfMany count={plans.length} job={job} onCreate={() => void create(false)} />}
      {plan && !several && (
        <Corner plan={plan} name={name.shown} job={job} disabled={!!way.blocked} onName={name.type} onNameLeft={name.keep} onCreate={(start) => void create(start)} />
      )}
      <Sheet inert={!!making}>
        <SheetTabs id="new" label={t("components.newInstance.tabsLabel")} value={tab} onChange={(next) => patch({ tab: next, start: null })} items={TABS.map((value) => ({ value, label: t(TAB_LABELS[value]) }))} />
        <TabPanel id="new" value={tab} className="new-panel">{way.content}</TabPanel>
      </Sheet>
    </Screen>
  );
}
