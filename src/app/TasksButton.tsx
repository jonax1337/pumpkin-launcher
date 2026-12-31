import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { matchPath, useNavigate } from "react-router";
import { dropManualDownloads, markManualPageOpened, restoreManualDownloads, useManualDownloads, useTasksPanel, type ManualEntry } from "@/components/ManualDownloads";
import { Thumb } from "@/components/Thumb";
import { dequeueContent } from "@/hooks/contentQueue";
import { cancelContent } from "@/hooks/useContent";
import { useInstances } from "@/hooks/useInstances";
import { useNow } from "@/components/play/useNow";
import { useCancelInstall } from "@/hooks/usePlay";
import { useRunningTasks } from "@/hooks/useRunningTasks";
import { useI18n } from "@/i18n";
import { Button, Flag, Icon, IconButton, Progress, SlimButton, TextButton, Tip, toastUndo, Trunc, type IconName } from "@/ui";
import type { BlockedFile } from "@/lib/content-types";
import { openPage } from "@/lib/links";
import { formatClock } from "@/lib/format";
import { progressLabel, progressShare } from "@/lib/progress";
import { installStepLabel, type Instance, type InstallProgress } from "@/lib/types";
import type { QueuedContent } from "@/store/contentQueue";
import type { useContentState } from "@/store/contentState";
import { useGame } from "@/store/game";
import { landscapeFor } from "@/store/look";
import { askStop } from "@/store/stopAsk";
import { useTasks, type DoneTask } from "@/store/tasks";
import "./TasksButton.css";

/** Anteil 0 bis 1 als Prozent; ohne bekannten Anteil bleibt der Balken unbestimmt. */
const percent = (share: number | null) => (share === null ? undefined : Math.round(share * 100));

/** Bild der Instanz, um die es geht; kennt die Aufgabe keine, ein Symbol für ihre Art. */
function TaskIcon({ instanceId, fallback }: { instanceId?: string; fallback: IconName }) {
  const instance = useInstances().data?.find((i) => i.id === instanceId);
  if (instance) return <Thumb landscape={landscapeFor(instance)} className="ico object-contain" />;
  return <span className="ico blank"><Icon name={fallback} /></span>;
}

function TaskRow({ name, instanceId, fallback = "download", status, end, children }: {
  name: string; instanceId?: string; fallback?: IconName; status: ReactNode; end?: ReactNode; children?: ReactNode;
}) {
  return (
    <section>
      <TaskIcon instanceId={instanceId} fallback={fallback} />
      {/* Zwei Zeilen: Bei „… in Instanz installieren“ steht am Ende, was geschieht. */}
      <div className="main"><b title={name}>{name}</b>{status}</div>
      {end}
      {children && <div className="below">{children}</div>}
    </section>
  );
}

/** Kreuz am Zeilenende. Ohne Tooltip des Kits: Er stünde schon beim Fokus über der Nachbarzeile. */
function DropButton({ name, label, onClick }: { name: string; label: string; onClick: () => void }) {
  return <IconButton icon="close" label={label} aria-label={`${name}: ${label}`} title={label} tip={false} className="tasks-drop" onClick={onClick} />;
}

/** Ein laufendes Spiel: seit wann, und „Beenden“ mit derselben Rückfrage wie überall. */
function GameRow({ instance, since, onStop }: { instance: Instance; since: number; onStop: (instance: Instance) => void }) {
  const { t } = useI18n();
  const now = useNow(true);
  const quit = t("components.game.quit");
  return (
    <TaskRow
      name={instance.name}
      instanceId={instance.id}
      status={<small>{`${t("components.game.runningSince")} ${formatClock(now - since)}`}</small>}
      end={<Button aria-label={`${instance.name}: ${quit}`} onClick={() => onStop(instance)}>{quit}</Button>}
    />
  );
}

function InstallRow({ progress: { instanceId, step, done, total } }: { progress: InstallProgress }) {
  const { t } = useI18n();
  const instance = useInstances().data?.find((i) => i.id === instanceId);
  const cancel = useCancelInstall();
  const name = instance?.name ?? t("common.instance");
  const label = installStepLabel(step, instance?.loader ?? "vanilla");
  return (
    <TaskRow name={name} instanceId={instanceId} status={<small>{label}</small>} end={<DropButton name={name} label={t("common.cancel")} onClick={() => cancel.mutate(instanceId)} />}>
      <Progress value={percent(total > 0 ? done / total : null)} label={`${name}: ${label}`} />
    </TaskRow>
  );
}

function ContentRow({ content }: { content: ReturnType<typeof useContentState.getState> }) {
  const { t } = useI18n();
  const name = content.label ?? t("ui.tasks.loadingContents");
  const step = content.cancelling ? t("components.job.cancelling") : progressLabel(content.progress);
  return (
    <TaskRow
      name={name}
      instanceId={content.instanceIds[0]}
      status={<small>{step}</small>}
      end={content.cancellable && <DropButton name={name} label={t("common.cancel")} onClick={cancelContent} />}
    >
      <Progress value={percent(progressShare(content.progress))} label={`${name}: ${step}`} />
    </TaskRow>
  );
}

/** `next`: Der Vorgang kommt nach dem laufenden dran. */
function QueuedRow({ job: { id, label, instanceIds }, next }: { job: QueuedContent; next: boolean }) {
  const { t } = useI18n();
  return (
    <TaskRow
      name={label}
      instanceId={instanceIds?.[0]}
      status={<small>{t(next ? "tasks.next" : "tasks.waiting")}</small>}
      end={<DropButton name={label} label={t("common.remove")} onClick={() => dequeueContent(id)} />}
    />
  );
}

/** Eine Datei, die von Hand geladen wird: Seite öffnen, warten, eingebaut oder gescheitert mit Grund. */
function ManualFile({ entry, file: { fileId, fileName, url } }: { entry: ManualEntry; file: BlockedFile }) {
  const { t } = useI18n();
  const failure = entry.failed.get(fileId);
  const open = () => {
    markManualPageOpened(entry.key, fileId);
    openPage(url);
  };
  const named = (action: string) => `${fileName}: ${action}`;
  let state = (
    <Tip label={t("components.manual.hint")} describe>
      <TextButton aria-label={named(t("tasks.manual.openPage"))} onClick={open}>{t("tasks.manual.openPage")}</TextButton>
    </Tip>
  );
  if (entry.done.has(fileId)) state = <Flag icon="check">{t("tasks.manual.here")}</Flag>;
  else if (failure !== undefined) {
    state = <TextButton aria-label={named(t("common.retry"))} onClick={() => entry.retry(fileId)}>{t("common.retry")}</TextButton>;
  } else if (entry.opened.has(fileId)) {
    state = (
      <SlimButton iconEnd="link" title={t("tasks.manual.reopen")} aria-label={named(`${t("tasks.manual.waiting")}, ${t("tasks.manual.reopen")}`)} onClick={open}>
        {t("tasks.manual.waiting")}
      </SlimButton>
    );
  }
  return (
    <li>
      <Trunc text={fileName} />
      <span className="tasks-file-state">{state}</span>
      {failure !== undefined && <p><Flag tone="bad" icon="error">{failure}</Flag></p>}
    </li>
  );
}

function ManualRow({ entry }: { entry: ManualEntry }) {
  const { t } = useI18n();
  const { key, target: { instanceId, instanceName, items } } = entry;
  const drop = () => {
    dropManualDownloads(key);
    toastUndo(t("tasks.manual.dropped", { name: instanceName }), () => restoreManualDownloads(key));
  };
  return (
    <TaskRow
      name={instanceName}
      instanceId={instanceId}
      status={<small>{t(items.length === 1 ? "tasks.manual.step.one" : "tasks.manual.step.other", { count: items.length })}</small>}
      end={<DropButton name={instanceName} label={t("common.cancel")} onClick={drop} />}
    >
      <ul>{items.map((file) => <ManualFile key={file.fileId} entry={entry} file={file} />)}</ul>
    </TaskRow>
  );
}

/** Abgeschlossen oder gescheitert; „Öffnen“ führt zu dem, woran gearbeitet wurde. */
function HistoryRow({ task: { id, label, sub, state, to, retry, status } }: { task: DoneTask }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const instanceId = to && matchPath("/instances/:id", to.split("?")[0])?.params.id;
  const open = to && (
    <Button
      aria-label={`${label}: ${t("common.open")}`}
      onClick={() => {
        useTasksPanel.setState({ open: false });
        navigate(to);
      }}
    >
      {t("common.open")}
    </Button>
  );
  if (state === "fail") {
    return (
      <TaskRow
        name={label}
        instanceId={instanceId}
        fallback="error"
        status={<Flag tone="bad" icon="error">{status ?? t("tasks.failed")}</Flag>}
        end={<DropButton name={label} label={t("common.remove")} onClick={() => useTasks.getState().remove(id)} />}
      >
        <p>{sub}</p>
        {(retry || open) && (
          <div className="flex gap-2">
            {retry && <Button onClick={() => useTasks.getState().retry(id)}>{t("common.retry")}</Button>}
            {open}
          </div>
        )}
      </TaskRow>
    );
  }
  return (
    <TaskRow
      name={label}
      instanceId={instanceId}
      fallback="check"
      status={(
        <span className="tasks-result">
          <Flag icon="check">{t("common.done")}</Flag>
          {/* Das Ziel nur, wenn der Name es nicht schon nennt. */}
          {!label.includes(sub) && <span className="sub ell" title={sub}>{sub}</span>}
        </span>
      )}
      end={open}
    />
  );
}

/** Die laufenden Spiele: Aus dem Menü lässt sich jedes beenden, auch wenn mehrere laufen. */
function useRunningGames() {
  const started = useGame((s) => s.started);
  const instances = useInstances().data ?? [];
  return instances.flatMap((instance) => (started[instance.id] ? [{ instance, since: started[instance.id] }] : []));
}

/**
 * Alles, was das Fenster zeigt, in seiner Reihenfolge: die Spiele, was läuft, was den Nutzer braucht, der Rest.
 * `busy` ist die Zahl am Knopf: offene Aufgaben. Ein laufendes Spiel ist keine, es arbeitet nichts auf ein Ende hin.
 */
function useTaskList() {
  const games = useRunningGames();
  const { installs, content, queued } = useRunningTasks();
  const entries = useManualDownloads((s) => s.entries);
  const history = useTasks((s) => s.history);
  const running = Object.values(installs ?? {});
  const manual = entries.filter((e) => !e.dropped);
  const jobs = queued ?? [];
  const busy = running.length + (content ? 1 : 0) + manual.length + jobs.length;
  return {
    games,
    running,
    content,
    manual,
    jobs,
    failed: history.filter((task) => task.state === "fail"),
    done: history.filter((task) => task.state === "done"),
    busy,
    total: games.length + busy + history.length,
  };
}

/** Entfernt eine Aktion ihre Zeile samt fokussiertem Knopf, bleibt der Fokus im Fenster. */
function useKeepFocus() {
  const panel = useRef<HTMLDivElement>(null);
  const shown = useRef(false);
  useLayoutEffect(() => {
    if (shown.current && document.activeElement === document.body) panel.current?.focus({ preventScroll: true });
    shown.current = true;
  });
  return panel;
}

function TaskPanel({ list, onStop, onGone }: {
  list: ReturnType<typeof useTaskList>; onStop: (instance: Instance) => void; onGone: (e: Event) => void;
}) {
  const { t } = useI18n();
  const panel = useKeepFocus();
  // Was im offenen Fenster steht, gilt als gesehen, auch ein Fehler, der erst jetzt dazukommt.
  const unseen = list.failed.some((task) => !task.seen);
  useEffect(() => {
    if (unseen) useTasks.getState().markSeen();
  }, [unseen]);
  return (
    <Popover.Content
      ref={panel}
      className="menu tasks-panel"
      aria-label={t("ui.tasks.title")}
      align="start"
      sideOffset={6}
      collisionPadding={8}
      // Der Fokus geht auf das Fenster, nicht auf den ersten Knopf: Es öffnet auch von selbst, und ein Enter bräche dann ab.
      onOpenAutoFocus={(e) => {
        e.preventDefault();
        panel.current?.focus({ preventScroll: true });
      }}
      onCloseAutoFocus={onGone}
    >
      {list.games.map((game) => <GameRow key={game.instance.id} {...game} onStop={onStop} />)}
      {list.running.map((progress) => <InstallRow key={progress.instanceId} progress={progress} />)}
      {list.content && <ContentRow content={list.content} />}
      {list.manual.map((entry) => <ManualRow key={entry.key} entry={entry} />)}
      {list.failed.map((task) => <HistoryRow key={task.id} task={task} />)}
      {list.jobs.map((job, index) => <QueuedRow key={job.id} job={job} next={index === 0} />)}
      {list.done.map((task) => <HistoryRow key={task.id} task={task} />)}
      {list.done.length > 0 && (
        <footer><TextButton onClick={() => useTasks.getState().clearDone()}>{t("ui.tasks.clearDone")}</TextButton></footer>
      )}
    </Popover.Content>
  );
}

/** Aufgaben in der Titelleiste: nur da, wenn es welche oder laufende Spiele gibt, mit der Zahl der offenen Aufgaben. Öffnet das Fenster darunter. */
export function TasksButton() {
  const { t } = useI18n();
  const list = useTaskList();
  const open = useTasksPanel((s) => s.open);
  const trigger = useRef<HTMLButtonElement>(null);
  const stopping = useRef<Instance | null>(null);
  const empty = list.total === 0;

  // Ein Neuversuch meldet sich erst einen Moment, nachdem seine Fehlerzeile weg ist: deshalb eine Runde warten.
  // Schließen muss sein, sonst spränge das Fenster bei der nächsten Aufgabe von selbst wieder auf.
  useEffect(() => {
    if (!empty) return;
    const timer = setTimeout(() => useTasksPanel.setState({ open: false }), 0);
    return () => clearTimeout(timer);
  }, [empty]);

  if (empty && !open) return null;

  const title = t("ui.tasks.title");
  const running = t(list.busy === 1 ? "ui.tasks.ariaRunning.one" : "ui.tasks.ariaRunning.other", { count: list.busy });
  const failed = list.failed.filter((task) => !task.seen).length;
  const playing = list.games.length;
  const name = [
    list.busy ? running : title,
    playing ? t(playing === 1 ? "tasks.gamesAria.one" : "tasks.gamesAria.other", { count: playing }) : "",
    failed ? t("tasks.failedAria", { count: failed }) : "",
  ].filter(Boolean).join(", ");
  // Das Fenster liegt über Dialogen: Es schließt zuerst, dann kommt die Rückfrage.
  const stop = (instance: Instance) => {
    stopping.current = instance;
    useTasksPanel.setState({ open: false });
  };
  // Mit der letzten Aufgabe verschwindet auch der Knopf; der Fokus geht dann auf die Seite statt auf body.
  const returnFocus = (e: Event) => {
    const game = stopping.current;
    stopping.current = null;
    if (trigger.current && !game) return;
    e.preventDefault();
    (trigger.current ?? document.querySelector<HTMLElement>("main"))?.focus({ preventScroll: true });
    // Erst jetzt fragen: So merkt sich der Dialog den Knopf, zu dem der Fokus zurück soll.
    if (game) askStop(game);
  };
  return (
    <Popover.Root open={open} onOpenChange={(next) => useTasksPanel.setState({ open: next })}>
      <Tip label={title}>
        <Popover.Trigger asChild>
          <button ref={trigger} type="button" className="tool" aria-label={name}>
            <Icon name="tasks" />
            {list.busy > 0 && <em>{list.busy}</em>}
            {failed > 0 && <i className="tasks-alert"><Icon name="error" size={14} /></i>}
          </button>
        </Popover.Trigger>
      </Tip>
      <Popover.Portal>
        <TaskPanel list={list} onStop={stop} onGone={returnFocus} />
      </Popover.Portal>
    </Popover.Root>
  );
}
