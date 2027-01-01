import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { sheetWidth } from "@/app/Screen";
import { SHORTCUT } from "@/app/shortcuts";
import { useCrashFix } from "@/components/crash/useCrashFix";
import { useInstanceMenu } from "@/components/instance";
import { useCancelInstall } from "@/hooks/usePlay";
import { useI18n } from "@/i18n";
import { Icon, IconButton, Menu, TextButton } from "@/ui";
import { formatClock, shortPaths } from "@/lib/format";
import { instanceUrl, type InstanceOrigin } from "@/lib/routes";
import { installStepLabel, type InstallStep, type Instance } from "@/lib/types";
import { useGame } from "@/store/game";
import { useTasks } from "@/store/tasks";
import { useInstanceJobState, type InstanceJob } from "./instanceJob";
import type { PlayAction } from "./usePlayAction";
import { useNow } from "./useNow";

/** Größte Stufe, in der ein Name neben dem Bogen Platz hat: eine Zeile groß, sonst zwei Zeilen mittel, sonst klein. */
const NAME_STEPS = [{ step: 0, lines: 1 }, { step: 1, lines: 2 }, { step: 2, lines: 2 }];
/** In niedrigen Fenstern nimmt jede Zeile dem Modell Höhe: Dann lieber kleiner und einzeilig. */
const LOW_NAME_STEPS = [{ step: 0, lines: 1 }, { step: 1, lines: 1 }, { step: 2, lines: 1 }, ...NAME_STEPS.slice(1)];
const LOW_WINDOW = 700;
/** Rand links und Abstand zum Bogen, wie `.who` in app/shell.css. */
const NAME_MARGINS = 48 + 28;
/** Breiter ist `.who` nirgends. */
const NAME_MAX_WIDTH = 900;

/** Bemisst Schrift und Zeilen am Platz neben dem Bogen, auch auf dem Start: So steht der Name beim Wechsel in die Instanz gleich da. */
function fitName(el: HTMLElement) {
  el.style.maxWidth = `${Math.min(NAME_MAX_WIDTH, window.innerWidth - sheetWidth(window.innerWidth) - NAME_MARGINS)}px`;
  // Beim Messen bricht kein Wort: Ein zu langes Wort soll kleiner werden, nicht geteilt.
  el.style.overflowWrap = "normal";
  for (const { step, lines } of window.innerHeight < LOW_WINDOW ? LOW_NAME_STEPS : NAME_STEPS) {
    el.dataset.fit = String(step);
    const height = el.scrollHeight / parseFloat(getComputedStyle(el).lineHeight);
    if (Math.round(height) <= lines && el.scrollWidth <= el.clientWidth) break;
  }
  el.style.overflowWrap = "";
}

export function InstanceName({ children }: { children: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const fit = () => ref.current && fitName(ref.current);
    fit();
    window.addEventListener("resize", fit);
    // Vor der eigenen Schrift gemessen, wäre die Stufe falsch.
    document.fonts.addEventListener("loadingdone", fit);
    return () => {
      window.removeEventListener("resize", fit);
      document.fonts.removeEventListener("loadingdone", fit);
    };
  }, [children]);
  return <h1 ref={ref} className="name" title={children}>{children}</h1>;
}

/** Laufzeit im Spielen-Knopf; eigene Komponente, damit nur sie jede Sekunde neu zeichnet. */
function RunningSince({ since }: { since: number }) {
  const { t } = useI18n();
  const now = useNow(true);
  return <small>{t("components.game.runningSince")} {formatClock(now - since)}</small>;
}

/** Ab so vielen Zeichen passt die Beschriftung in kleinen Fenstern nur in kleinerer Schrift neben „Weitere Aktionen“. */
const LONG_LABEL = 12;

/** Der Spielen-Block, das eine laute Element der Oberfläche. Strg+Enter klickt ihn. Gesperrt bleibt er fokussierbar: Wer mit der Tastatur startet, verliert seine Stelle nicht. */
function PlayButton({ instance, action }: { instance: Instance; action: PlayAction }) {
  const since = useGame((s) => s.started[instance.id]);
  return (
    <button type="button" className="play" data-look={action.look} data-phase={action.phase} data-blocked={action.blocked || undefined} data-long={action.label.length > LONG_LABEL || undefined} data-main-play="" aria-disabled={action.disabled || undefined} aria-label={action.ariaLabel} aria-keyshortcuts={SHORTCUT.play} onClick={() => !action.disabled && action.run()}>
      <Icon name={action.icon} size={30} />
      <span>
        {action.label}
        {action.phase === "running" && since ? <RunningSince since={since} /> : action.detail && <small>{action.detail}</small>}
      </span>
      {action.percent !== null && <i style={{ width: `${action.percent}%` }} />}
    </button>
  );
}

/** Der laufende Installationsschritt. Eigene Komponente: Mit der Installation endet auch ihr „Wird abgebrochen“. */
function InstallStatus({ instance, step }: { instance: Instance; step: InstallStep }) {
  const { t } = useI18n();
  const cancel = useCancelInstall();
  const cancelling = cancel.isPending || cancel.isSuccess;
  return (
    <div className="status">
      <span role="status">{cancelling ? t("components.job.cancelling") : installStepLabel(step, instance.loader)}</span>
      {!cancelling && <TextButton onClick={() => cancel.mutate(instance.id)}>{t("common.cancel")}</TextButton>}
    </div>
  );
}

/** Ein anderer Vorgang an der Instanz. Vorgelesen wird nur sein Name, die Zahlen laufen zu schnell. */
function JobStatus({ job }: { job: InstanceJob }) {
  const { t } = useI18n();
  return (
    <div className="status" title={job.label}>
      <span role="status" className="sr">{job.label}</span>
      <span aria-hidden="true">{job.step}</span>
      {job.cancel && <TextButton onClick={job.cancel}>{t("common.cancel")}</TextButton>}
    </div>
  );
}

/** Zeile über dem Namen: was gerade an der Instanz geschieht, ein gescheiterter Versuch oder, wo er nicht schon im Bogen steht, der Absturz. */
function StatusLine({ instance, action, showCrash }: { instance: Instance; action: PlayAction; showCrash: boolean }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const progress = useGame((s) => s.installs[instance.id]);
  const job = useInstanceJobState(instance.id);
  const fix = useCrashFix(instance);
  const failed = useTasks((s) => s.history.find((task) => task.failedRun === instance.id));
  const retry = useTasks((s) => s.retry);
  if (action.phase === "preparing" && progress) return <InstallStatus instance={instance} step={progress.step} />;
  if (job) return <JobStatus job={job} />;
  if (failed && action.look === "idle")
    return (
      <div className="status" data-tone="bad" role="status">
        <Icon name="error" /><span>{failed.status}</span>
        <TextButton onClick={() => retry(failed.id)}>{t("common.retry")}</TextButton>
        <p title={failed.sub}>{shortPaths(failed.sub)}</p>
      </div>
    );
  if (action.phase !== "crashed" || !fix || !showCrash) return null;
  return (
    <div className="status" data-tone="bad" role="status">
      <Icon name="error" />{fix.title}
      <TextButton onClick={() => navigate(instanceUrl(instance.id), { state: { from: "home" } satisfies InstanceOrigin })}>{t("home.showCause")}</TextButton>
    </div>
  );
}

/** „Weitere Aktionen“ einer Instanz. */
function InstanceMoreButton({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const items = useInstanceMenu(instance, { besideButtons: true });
  return <Menu align="start" items={items} trigger={<IconButton icon="more" look="plain" label={t("components.instance.moreActions")} />} />;
}

/** Name, Fakten und Spielen: auf dem Start und in der Instanz an genau derselben Stelle. `children` sind weitere Knöpfe neben Spielen. */
export function PlayBlock({ instance, action, facts, opened = false, children }: { instance: Instance; action: PlayAction; facts: ReactNode; opened?: boolean; children?: ReactNode }) {
  return (
    <section className="who">
      <StatusLine instance={instance} action={action} showCrash={!opened} />
      <InstanceName>{instance.name}</InstanceName>
      <div className="facts">{facts}</div>
      <div className="acts">
        <PlayButton instance={instance} action={action} />
        <InstanceMoreButton instance={instance} />
        {children}
      </div>
    </section>
  );
}
