import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { dialogOpen } from "@/app/dialogOpen";
import { Screen } from "@/app/Screen";
import { useInstances } from "@/hooks/useInstances";
import { usePlay } from "@/hooks/usePlay";
import { t, useI18n, type TKey } from "@/i18n";
import { ButtonLink, Sheet, SheetTabs, TabPanel } from "@/ui";
import { TYPE_ONE_KEYS } from "@/lib/catalog";
import { instanceUrl, readNewInstanceStart, type InstanceOrigin, type NewInstanceStart } from "@/lib/routes";
import type { Instance } from "@/lib/types";
import { LANDSCAPES } from "@/stage/landscapes";
import { chooseInstance } from "@/store/current";
import { landscapeFor } from "@/store/look";
import { Corner, CornerOfMany } from "./newInstance/Corner";
import { changeDraft, clearDraft, withDraft } from "./newInstance/draft";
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

/** Die Angaben der Seite in der Adresse und im Entwurf: Wer zurückkommt, findet sie wieder. */
function useAddress() {
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  // Aus der Adresse selbst: `params` hinkt ihr nach, wenn ein Klick zuerst das Namensfeld verlässt und dann etwas wählt.
  const patch = (changes: Record<string, string | null>) =>
    setParams(changeDraft(new URLSearchParams(window.location.search), changes), { replace: true, state });
  return { params: withDraft(params), patch };
}

/** Escape geht erst einen Schritt im Weg zurück und verlässt die Seite erst vom ersten aus. */
function useStepBack(back: (() => void) | undefined) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!back || e.key !== "Escape" || e.defaultPrevented || dialogOpen() || document.activeElement?.closest("input, textarea, [role=menu], [role=listbox]")) return;
      e.preventDefault();
      back();
    }
    // In der Erfassungsphase: vor den Kürzeln der Hülle, die sonst die Seite verließen.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });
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
    type: (name: string) => {
      if (!plan) return;
      setTyped({ plan: plan.id, name });
      // Schon beim Tippen: Ein Tastenkürzel verlässt die Seite, ohne dass das Feld den Fokus abgibt.
      changeDraft(new URLSearchParams(window.location.search), { named: plan.id, name });
    },
    keep: () => {
      if (own === null) return;
      if (own.trim()) return patch({ named: typed.plan, name: own });
      // Nur Leerzeichen sind kein Name: Das Feld zeigt wieder den Vorschlag.
      setTyped({ plan: null, name: "" });
      patch({ named: null, name: null });
    },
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
    if (!here.current) {
      // Wer sie aus der Bibliothek schon geöffnet hat, sieht es an ihr.
      if (window.location.pathname !== url) toast.success(message, { action: { label: t("common.open"), onClick: () => navigate(url) } });
      return;
    }
    // Ersetzt die Seite: Zurück soll nicht wieder zum ausgefüllten Formular führen.
    void navigate(url, { replace: true });
    if (several) return void toast.success(message);
    chooseInstance(instance.id);
    if (start && !incomplete) void play(instance);
  };
}

/** Stand des Anlegens: aus dem laufenden Vorgang, bei mehreren Downloads aus deren Zahl. */
function jobOf(job: JobState | null, parts: Way["parts"]): JobState {
  // `job` bringt „Abbrechen“ mit.
  if (parts) {
    const label = job?.cancelling ? job.label : t("components.job.furnishing", { done: Math.min(parts.done + 1, parts.total), total: parts.total });
    return { ...job, label, percent: Math.round((parts.done / parts.total) * 100) };
  }
  return job ?? { label: "", percent: null };
}

/** So weit steht das Modell beim Anlegen. In Schritten ohne Zahl bleibt es stehen, statt sich zwischendurch ganz aufzubauen. */
function useBuilt(making: Making | null, percent: number | null): number | null {
  const [last, setLast] = useState(0);
  const built = making && !making.start ? (percent ?? last) : 0;
  if (built !== last) setLast(built);
  return making && built;
}

const NO_INSTANCES: Instance[] = [];

/** Was beim Klick auf „Anlegen“ galt. Es bleibt stehen, bis es fertig ist, auch wenn die neue Instanz schon in der Bibliothek auftaucht. */
interface Making {
  plans: Plan[];
  library: Instance[];
  /** Danach wird gespielt: Das Modell wächst dann erst mit der Installation, sonst baute es sich zweimal auf. */
  start: boolean;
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
  const built = useBuilt(making, job?.percent ?? null);
  useStepBack(making ? undefined : way.back);

  async function create(start: boolean) {
    if (making || way.blocked) return;
    setMaking({ plans, library, start });
    try {
      const created = await way.create(name.chosen);
      const furnished = await Promise.all(created.map(async (one) => ({ ...one, instance: await giveLandscape(qc, one.instance, one.landscape) })));
      if (!furnished.length) return;
      clearDraft();
      arrive(furnished, start);
    } finally {
      setMaking(null);
    }
  }

  return (
    <Screen layout="sheet" landscape={plan?.landscape ?? context.fresh[0]}>
      <BackButton />
      {!several && <h1 className="sr">{t("components.newInstance.title")}</h1>}
      {/* Beim Anlegen schließen sich die Schichten, und das Modell baut sich mit dem Fortschritt auf, auf jedem Weg gleich. */}
      {!making && way.rail?.()}
      {(making || !way.rail) && !several && <ClosedModel landscape={plan?.landscape ?? context.fresh[0]} empty={!plan} held={file.held} percent={built} />}
      {several && (
        <div className="new-many">
          <TakenModels plans={plans} />
          <CornerOfMany count={plans.length} job={job} onCreate={() => void create(false)} />
        </div>
      )}
      {plan && !several && (
        <Corner
          plan={plan} name={name.shown} taken={context.names.some((other) => other.trim().toLowerCase() === name.chosen.toLowerCase())}
          job={job} disabled={!!way.blocked} onName={name.type} onNameLeft={name.keep} onCreate={(start) => void create(start)}
        />
      )}
      <Sheet inert={!!making}>
        <SheetTabs id="new" label={t("components.newInstance.tabsLabel")} value={tab} onChange={(next) => patch({ tab: next, start: null })} items={TABS.map((value) => ({ value, label: t(TAB_LABELS[value]) }))} />
        <TabPanel id="new" value={tab} className="new-panel">{way.content}</TabPanel>
      </Sheet>
    </Screen>
  );
}
