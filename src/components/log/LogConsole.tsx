import { useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router";
import { create } from "zustand";
import { TOP } from "@/app/Screen";
import { CrashFindings } from "@/components/crash/CrashFindings";
import { useCrashFix } from "@/components/crash/useCrashFix";
import { ErrorBox } from "@/components/ErrorBox";
import { askShareLog } from "@/components/support";
import { useLogDigest } from "@/hooks/useLogDigest";
import { useCopyDebugInfo } from "@/hooks/useSupport";
import { useI18n } from "@/i18n";
import { Button, Empty, Icon, IconButton, Menu, PickButton, Segments, SheetFoot, SheetHead, SheetScroll, Skel, TextField, toastUndo, type MenuEntry } from "@/ui";
import { api } from "@/lib/api";
import { copyWithToast } from "@/lib/clipboard";
import { revealLocalPath } from "@/lib/links";
import { instanceParams } from "@/lib/routes";
import { toastError } from "@/lib/toast";
import type { Instance } from "@/lib/types";
import { freeWidth, InstanceStage, stageFloor } from "@/pages/detail/InstanceStage";
import type { Layer } from "@/stage/landscapes";
import { useGame, type LogLine } from "@/store/game";
import { buildEntries, findEntry, searchPattern, type LogEntry, type LogLevel } from "./logModel";
import { hitIndex, LogView } from "./LogView";
import { useSessionChoices, useSessionLines, type SessionChoice } from "./sessions";
import "./log.css";

type LevelFilter = "all" | Exclude<LogLevel, "info">;

const STATE_LABELS = { running: "log.running", crashed: "log.crashed", whole: "log.wholeFile" } as const;

/** „Leeren“ blendet nur aus: je Sitzung die letzte ausgeblendete Zeile. Außerhalb, damit ein Reiterwechsel nichts zurückholt. */
const useCleared = create<Record<string, number>>(() => ({}));

/** Die Zeilen der Sitzung ohne die geleerten, und wie man sie leert und zurückholt. */
function useClearable(key: string, lines: LogLine[]) {
  const upTo = useCleared((s) => s[key]);
  const visible = useMemo(() => (upTo === undefined ? lines : lines.filter((line) => line.id > upTo)), [lines, upTo]);
  const hideUpTo = (id: number | undefined) => useCleared.setState({ [key]: id });
  return { visible, clear: () => hideUpTo(lines.at(-1)?.id), restore: () => hideUpTo(undefined) };
}

/**
 * Reiter „Protokoll“: die Ausgabe der laufenden oder einer gesicherten Sitzung mit Suche, Stufen und Mitlaufen. Nach einem
 * Absturz stehen darüber die Befunde, und das Modell zeigt die betroffene Schicht.
 */
export function LogConsole({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const { choices, sessions } = useSessionChoices(instance);
  const chosen = choices.find((choice) => choice.id === params.get("session")) ?? choices[0];
  const key = `${instance.id}:${chosen?.id ?? "buffer"}`;
  const { lines, pending, error, refetch } = useSessionLines(instance.id, chosen?.id ?? null);
  const { visible, clear, restore } = useClearable(key, lines);
  const entries = useMemo(() => buildEntries(visible), [visible]);
  const allEntries = useMemo(() => (visible === lines ? entries : buildEntries(lines)), [lines, visible, entries]);
  const digest = useLogDigest(chosen?.id == null ? lines : undefined);
  const fix = useCrashFix(instance);
  const [level, setLevel] = useState<LevelFilter>("all");
  const [query, setQuery] = useState("");
  const [hit, setHit] = useState(0);
  const [jump, setJump] = useState(0);
  const [hits, setHits] = useState(0);
  const [found, setFound] = useState<{ id: number } | null>(null);
  const highlight = useMemo(() => searchPattern(query), [query]);
  const shown = useMemo(() => (level === "all" ? entries : entries.filter((entry) => entry.level === level)), [entries, level]);

  /** Befunde und Modell gehören zum letzten Spiel, nicht zu einer älteren Sitzung. */
  const latest = !chosen || chosen === choices[0] || chosen.state === "whole";

  const search = (next: string) => {
    setQuery(next);
    setHit(0);
    setJump((n) => n + 1);
  };
  const step = (by: number) => {
    setHit((n) => hitIndex(n + by, hits));
    setJump((n) => n + 1);
  };
  const choose = (choice: SessionChoice) => {
    setFound(null);
    setParams({ ...instanceParams("console"), ...(choice !== choices[0] && choice.id !== null && { session: choice.id }) }, { replace: true, state });
  };
  const spotOf = (excerpts: string[]) => {
    const entry = findEntry(allEntries, excerpts);
    return entry && (() => {
      setLevel("all");
      setQuery("");
      restore();
      setFound({ id: entry.id });
    });
  };

  const toolbar = (
    <SheetHead>
      <FindField query={query} onQuery={search} hit={hitIndex(hit, hits)} hits={hits} onStep={step} />
      <LevelSwitch value={level} onChange={setLevel} entries={entries} />
    </SheetHead>
  );

  return (
    <>
      {latest && <CrashFindings instance={instance} spotOf={spotOf} />}
      {latest && fix && <CrashStage instance={instance} layer={fix.layer} />}
      {chosen ? (
        <>
          {toolbar}
          <LogView
            key={key}
            label={t("log.sessionAria", { name: chosen.name })}
            entries={shown}
            highlight={highlight}
            hit={hit}
            jump={jump}
            onHits={setHits}
            found={found}
            empty={
              error ? <ErrorBox title={t("log.loadError")} error={error} onRetry={() => void refetch()} />
              : pending ? <LoadingLines />
              : <Empty title={t(level === "warn" ? "log.noWarnings" : level === "error" ? "log.noErrors" : visible === lines ? "log.noLines" : "log.cleared")} />
            }
          />
          <LogFoot
            instance={instance}
            choices={choices}
            chosen={chosen}
            onChoose={choose}
            lines={visible}
            hidden={visible.length < lines.length}
            onClear={() => {
              clear();
              toastUndo(t("log.clearedToast"), restore);
            }}
            onRestore={restore}
          />
        </>
      ) : (
        <>
          {/* Schon beim Laden, wenn gleich eine Sitzung kommt: Sonst rutschen die Zeilen unter der Leiste weg. */}
          {sessions.isPending && !!instance.lastPlayedAt && toolbar}
          <SheetScroll>
            {sessions.error ? <ErrorBox title={t("log.loadError")} error={sessions.error} onRetry={() => void sessions.refetch()} />
              : sessions.isPending ? <LoadingLines />
              : <NoLog instance={instance} />}
          </SheetScroll>
        </>
      )}
      <span className="sr" role="status">{digest}</span>
    </>
  );
}

/** Das Modell steht wie im Aufbau offen, die betroffene Schicht herausgezogen. */
function CrashStage({ instance, layer }: { instance: Instance; layer: Layer | null }) {
  /** Höhe, die unter Zurück und über Name und Spielen bleibt. */
  const high = (h: number) => stageFloor(h) - TOP - 60;
  return (
    <InstanceStage
      instance={instance}
      open={1}
      active={layer}
      fault={layer}
      y={(_w, h) => TOP + 36 + high(h) / 2}
      size={(w, h) => Math.min((freeWidth(w) - 80) / 0.76, high(h) / 1.2)}
    />
  );
}

const LoadingLines = () => <div className="grid gap-2 py-3">{["w-4/5", "w-3/5", "w-11/12", "w-1/2"].map((width) => <Skel key={width} className={`h-4 ${width}`} />)}</div>;

function FindField({ query, onQuery, hit, hits, onStep }: { query: string; onQuery: (query: string) => void; hit: number; hits: number; onStep: (by: number) => void }) {
  const { t } = useI18n();
  const label = t("components.log.searchPlaceholder");
  return (
    <TextField
      icon="search"
      type="search"
      className="log-find"
      aria-label={label}
      placeholder={label}
      value={query}
      onChange={(e) => onQuery(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") onStep(e.shiftKey ? -1 : 1);
        if (e.key !== "Escape") return;
        // Wie im `SearchField`: leer gibt das Feld die Taste an die Seite weiter.
        if (!query) return e.currentTarget.blur();
        e.preventDefault();
        e.stopPropagation();
        onQuery("");
      }}
      end={query && (
        <>
          <output role="status">{hits ? t("log.find.count", { n: hit + 1, total: hits }) : t("log.find.none")}</output>
          <IconButton icon="up" iconSize={18} label={t("log.find.prev")} disabled={hits < 2} onClick={() => onStep(-1)} />
          <IconButton icon="down" iconSize={18} label={t("log.find.next")} disabled={hits < 2} onClick={() => onStep(1)} />
        </>
      )}
    />
  );
}

function LevelSwitch({ value, onChange, entries }: { value: LevelFilter; onChange: (value: LevelFilter) => void; entries: LogEntry[] }) {
  const { t } = useI18n();
  const item = (level: "warn" | "error", name: string) => {
    const count = entries.filter((entry) => entry.level === level).length;
    return {
      value: level,
      ariaLabel: `${name} (${count})`,
      label: <span className="log-level" title={name}><Icon name={level} size={16} /><span className="word">{name}</span><span>{count}</span></span>,
    };
  };
  return (
    <Segments
      label={t("log.level")}
      value={value}
      onChange={onChange}
      items={[{ value: "all", label: t("log.all") }, item("warn", t("components.log.filterWarn")), item("error", t("log.errors"))]}
    />
  );
}

type LogFootProps = {
  instance: Instance;
  choices: SessionChoice[];
  chosen: SessionChoice;
  onChoose: (choice: SessionChoice) => void;
  /** Die nicht geleerten Zeilen. */
  lines: LogLine[];
  hidden: boolean;
  onClear: () => void;
  onRestore: () => void;
};

/** Sitzung wählen, kopieren, teilen und Seltenes im Menü. */
function LogFoot({ instance, choices, chosen, onChoose, lines, hidden, onClear, onRestore }: LogFootProps) {
  const { t } = useI18n();
  const crash = useGame((s) => s.crashes[instance.id]);
  const debugInfo = useCopyDebugInfo(instance.id);
  // Hochgeladen wird die Datei des letzten Starts: eine ältere Sitzung lässt sich nicht teilen.
  const shareable = chosen === choices[0] || chosen.state === "whole";

  const sessionItems: MenuEntry[] = choices.map((choice) => ({
    id: choice.id ?? "buffer",
    text: choice.name,
    sub: choice.state && t(STATE_LABELS[choice.state]),
    checked: choice === chosen,
    onSelect: () => onChoose(choice),
  }));
  const showLogFile = () =>
    api.instanceDir(instance.id).then((game) => revealLocalPath(crash?.logFile ?? [game, "logs", "latest.log"].join(game.includes("\\") ? "\\" : "/")), toastError);
  const moreItems: MenuEntry[] = [
    { id: "clear", text: t("components.log.clear"), icon: "trash", disabled: !lines.length, onSelect: onClear },
    ...(hidden ? [{ id: "restore", text: t("log.showCleared"), icon: "list" as const, onSelect: onRestore }] : []),
    "-",
    ...(api.capabilities.revealPath ? [{ id: "file", text: t("log.showFile"), icon: "folder" as const, onSelect: () => void showLogFile() }] : []),
    { id: "system", text: t("log.systemInfo"), icon: "info", onSelect: () => debugInfo.mutate() },
  ];

  return (
    <SheetFoot className="log-foot">
      <Menu align="start" items={sessionItems} trigger={<PickButton label={t("settings.log.session")} value={chosen.name} />} />
      <Button className="log-copy" icon="copy" disabled={!lines.length} onClick={() => copyWithToast(lines.map((l) => l.line).join("\n"), t("components.log.copySuccess"))}>
        {t("common.copy")}
      </Button>
      <Button icon="share" disabled={!shareable} title={shareable ? undefined : t("log.shareOlder")} onClick={() => askShareLog(instance.id, crash)}>
        {t("log.share.action")}
      </Button>
      <Menu items={moreItems} trigger={<IconButton icon="more" look="plain" label={t("log.more")} />} />
    </SheetFoot>
  );
}

function NoLog({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const crash = useGame((s) => s.crashes[instance.id]);
  const debugInfo = useCopyDebugInfo(instance.id);
  const played = instance.lastPlayedAt != null;
  return (
    <Empty
      title={t("log.emptyTitle")}
      action={
        <div className="flex flex-wrap gap-2">
          {played && <Button icon="share" onClick={() => askShareLog(instance.id, crash)}>{t("log.shareLast")}</Button>}
          <Button look="bare" icon="info" disabled={debugInfo.isPending} onClick={() => debugInfo.mutate()}>{t("log.systemInfo")}</Button>
        </div>
      }
    >
      {t(played ? "log.emptyPlayed" : "log.emptyBody")}
    </Empty>
  );
}
