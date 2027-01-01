import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Screen, TOP } from "@/app/Screen";
import { dialogOpen } from "@/app/dialogOpen";
import { ErrorBox } from "@/components/ErrorBox";
import { Onboarding } from "@/components/Onboarding";
import { loaderLine } from "@/components/common";
import { useCrashFix } from "@/components/crash/useCrashFix";
import { PlayBlock } from "@/components/play/PlayBlock";
import { usePlayAction, type PlayAction } from "@/components/play/usePlayAction";
import { useModUpdates } from "@/hooks/useContent";
import { prefetchContentAnalysis } from "@/hooks/useContentAnalysis";
import { prefetchPackStatus } from "@/hooks/usePackUpdate";
import { byRecent, useInstances } from "@/hooks/useInstances";
import { useDropPackToImport } from "@/hooks/usePackFiles";
import { useI18n } from "@/i18n";
import { Button, ButtonLink, TextButton } from "@/ui";
import { relativeTime, updatesLabel } from "@/lib/format";
import { instanceUrl, type InstanceOrigin } from "@/lib/routes";
import { quickPlayTarget, type Instance } from "@/lib/types";
import type { StageSpec } from "@/stage/StageProvider";
import { chooseInstance, useCurrentInstance } from "@/store/current";
import { landscapeFor } from "@/store/look";
import { UpdatesDialog } from "./detail/content/UpdatesDialog";
import { RecentList } from "./home/RecentList";

const FROM_HOME: InstanceOrigin = { from: "home" };

/** Oberkante des Namens; das Modell steht darüber und darf mit der vorderen Ecke etwas darunter reichen. */
const NAME_ZONE = 250;

/** Das Modell groß über dem Namen, etwas links der Mitte: Rechts braucht sein Schatten Platz vor der Liste. */
function homeStage(instance: Instance, action: PlayAction, fault: StageSpec["fault"], open: () => void): StageSpec {
  const size = (w: number, h: number) => Math.min(w * 0.56, (h - NAME_ZONE - TOP) * 1.2);
  return {
    model: landscapeFor(instance), x: (w) => w * 0.45, y: (w, h) => TOP + size(w, h) * 0.45, size,
    build: action.build, fault, onTap: (layer) => layer && open(),
  };
}

/** Pfeiltasten blättern durch die Instanzen, Enter öffnet; in Feldern, Menüs und Dialogen gehören die Tasten dorthin. */
function useBrowseKeys(instances: Instance[], current: Instance, open: () => void) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || dialogOpen()) return;
      const focused = document.activeElement;
      if (focused?.closest("input, textarea, [role=menu]")) return;
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) chooseInstance(instances[(instances.indexOf(current) + step + instances.length) % instances.length].id);
      else if (e.key === "Enter" && !focused?.closest("button, a")) open();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
}

/** Knopf zurück in die letzte Welt oder auf den letzten Server. Der Ordnername statt des Weltnamens: Den kennt nur die Weltenliste, und die liest jede Welt vom Datenträger. */
function ResumeButton({ instance, action }: { instance: Instance; action: PlayAction }) {
  const { t } = useI18n();
  const last = instance.lastQuickPlay;
  if (!last || action.look !== "idle") return null;
  const name = quickPlayTarget(last);
  return (
    <Button icon={last.type === "server" ? "server" : "world"} onClick={() => action.run(last)}>
      {t(last.type === "server" ? "home.resumeServer" : "home.resumeWorld", { name })}
    </Button>
  );
}

/** Fakten unter dem Namen; Updates lassen sich gleich hier erledigen. */
function Facts({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const updates = useModUpdates(instance.id, instance.mods.length > 0).data?.length ?? 0;
  const [open, setOpen] = useState(false);
  return (
    <>
      <span>{loaderLine(instance)}</span>
      <span>{instance.lastPlayedAt ? t("components.game.lastPlayed", { time: relativeTime(instance.lastPlayedAt) }) : t("home.neverPlayed")}</span>
      {updates > 0 && <TextButton onClick={() => setOpen(true)}>{updatesLabel(updates)}</TextButton>}
      <UpdatesDialog instance={instance} open={open} onOpenChange={setOpen} />
    </>
  );
}

/** Zuletzt gespielte zuerst; die Reihenfolge steht fest, solange man auf dem Start ist, damit beim Wechseln nichts unter dem Zeiger wegrückt. */
function useSteadyOrder(instances: Instance[]) {
  const [places] = useState(() => new Map([...instances].sort(byRecent).map(({ id }, place) => [id, place])));
  // Was seitdem dazukam, steht vorn.
  const placeOf = ({ id }: Instance) => places.get(id) ?? -1;
  return [...instances].sort((a, b) => placeOf(a) - placeOf(b) || byRecent(a, b));
}

/** So lange bleibt eine Instanz vorn stehen, bevor ihre Inhalte schon gelesen werden: Beim Durchblättern wäre es für jede umsonst. */
const PREFETCH_AFTER_MS = 400;

/** Wer auf dem Start steht, geht oft in genau diese Instanz. */
function usePrefetchContent(current: Instance) {
  useEffect(() => {
    const timer = setTimeout(() => {
      prefetchContentAnalysis(current);
      prefetchPackStatus(current);
    }, PREFETCH_AFTER_MS);
    return () => clearTimeout(timer);
  }, [current]);
}

function HomeContent({ instances: unordered, current }: { instances: Instance[]; current: Instance }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const instances = useSteadyOrder(unordered);
  const action = usePlayAction(current);
  const fix = useCrashFix(current);
  const open = () => void navigate(instanceUrl(current.id), { state: FROM_HOME });
  useBrowseKeys(instances, current, open);
  usePrefetchContent(current);
  return (
    <Screen layout="none" stage={homeStage(current, action, fix?.layer, open)}>
      <PlayBlock instance={current} action={action} facts={<Facts key={current.id} instance={current} />}>
        <ResumeButton instance={current} action={action} />
        <ButtonLink icon="layers" to={instanceUrl(current.id)} state={FROM_HOME}>{t("home.manage")}</ButtonLink>
      </PlayBlock>
      <RecentList instances={instances} current={current} onOpen={open} />
    </Screen>
  );
}

/** Start: ein Modell vor dir, Name und Spielen in der Ecke, die anderen einen Klick entfernt. */
export function HomePage() {
  const { t } = useI18n();
  const { data: instances, isLoading, error, refetch } = useInstances();
  const current = useCurrentInstance();
  useDropPackToImport();
  if (isLoading) return <Screen layout="none"><h1 className="sr">{t("ui.nav.home")}</h1></Screen>;
  if (error)
    return (
      <Screen layout="none">
        <h1 className="sr">{t("ui.nav.home")}</h1>
        <div className="who"><ErrorBox title={t("pages.home.loadErrorTitle")} error={error} onRetry={() => void refetch()} /></div>
      </Screen>
    );
  if (!instances || !current) return <Onboarding />;
  return <HomeContent instances={instances} current={current} />;
}
