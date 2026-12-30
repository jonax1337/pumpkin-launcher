import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { sheetWidth } from "@/app/Screen";
import { SHORTCUT } from "@/app/shortcuts";
import { useCrashFix } from "@/components/crash/useCrashFix";
import { useInstanceMenu } from "@/components/instance";
import { useCancelInstall } from "@/hooks/usePlay";
import { useI18n } from "@/i18n";
import { Icon, IconButton, Menu, TextButton } from "@/ui";
import { formatClock } from "@/lib/format";
import { instanceUrl, type InstanceOrigin } from "@/lib/routes";
import { installStepLabel, type Instance } from "@/lib/types";
import { useGame } from "@/store/game";
import type { PlayAction } from "./usePlayAction";
import { useNow } from "./useNow";

/** Größte Stufe, in der ein Name neben dem Bogen Platz hat: eine Zeile groß, sonst zwei Zeilen mittel, sonst klein. */
const NAME_STEPS = [{ step: 0, lines: 1 }, { step: 1, lines: 2 }, { step: 2, lines: 2 }];
/** Rand links und Abstand zum Bogen, wie `.who` in app/shell.css. */
const NAME_MARGINS = 48 + 28;

/** Bemisst die Schrift am Platz neben dem Bogen, auch auf dem Start: So steht der Name beim Wechsel in die Instanz gleich da. */
function fitName(el: HTMLElement) {
  el.style.width = `${window.innerWidth - sheetWidth(window.innerWidth) - NAME_MARGINS}px`;
  // Beim Messen bricht kein Wort: Ein zu langes Wort soll kleiner werden, nicht geteilt.
  el.style.overflowWrap = "normal";
  for (const { step, lines } of NAME_STEPS) {
    el.dataset.fit = String(step);
    const height = el.scrollHeight / parseFloat(getComputedStyle(el).lineHeight);
    if (Math.round(height) <= lines && el.scrollWidth <= el.clientWidth) break;
  }
  el.style.width = "";
  el.style.overflowWrap = "";
}

export function InstanceName({ children }: { children: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const fit = () => ref.current && fitName(ref.current);
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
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

/** Der Spielen-Block, das eine laute Element der Oberfläche. Strg+Enter klickt ihn. */
function PlayButton({ instance, action }: { instance: Instance; action: PlayAction }) {
  const since = useGame((s) => s.started[instance.id]);
  return (
    <button type="button" className="play" data-look={action.look} data-long={action.label.length > LONG_LABEL || action.percent !== null || undefined} data-main-play="" disabled={action.disabled} aria-label={action.ariaLabel} aria-keyshortcuts={SHORTCUT.play} onClick={() => action.run()}>
      <Icon name={action.icon} size={30} />
      <span>
        {action.label}
        {action.phase === "running" && since ? <RunningSince since={since} /> : action.detail && <small>{action.detail}</small>}
      </span>
      {action.percent !== null && <><em>{action.percent} %</em><i style={{ width: `${action.percent}%` }} /></>}
    </button>
  );
}

/** Zeile über dem Namen: der laufende Installationsschritt oder, wo er nicht schon im Bogen steht, der Absturz. */
function StatusLine({ instance, action, showCrash }: { instance: Instance; action: PlayAction; showCrash: boolean }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const progress = useGame((s) => s.installs[instance.id]);
  const cancel = useCancelInstall();
  const fix = useCrashFix(instance);
  if (action.phase === "preparing" && progress)
    return (
      <div className="status">
        <span role="status">{installStepLabel(progress.step, instance.loader)}</span>
        <TextButton disabled={cancel.isPending} onClick={() => cancel.mutate(instance.id)}>{t("common.cancel")}</TextButton>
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

/** „Weitere Aktionen“ einer Instanz. `opened`: Man ist schon in ihr. */
function InstanceMoreButton({ instance, opened = false }: { instance: Instance; opened?: boolean }) {
  const { t } = useI18n();
  const items = useInstanceMenu(instance, { showOpen: !opened });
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
        {children}
        <InstanceMoreButton instance={instance} opened={opened} />
      </div>
    </section>
  );
}
