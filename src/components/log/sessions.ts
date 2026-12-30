import { useMemo } from "react";
import { isGameLive, usePhase } from "@/components/play/phase";
import { useLogSession, useLogSessions } from "@/hooks/useLogSessions";
import { currentLanguage } from "@/i18n";
import { dayLabel, dayStart } from "@/lib/format";
import type { Instance } from "@/lib/types";
import { DAY, MINUTE } from "@/lib/time";
import { MAX_LOG_LINES, toneOf, useGame, type LogLine } from "@/store/game";

/** Eine Sitzung zur Wahl. `id` `null`: der Puffer des laufenden oder letzten Spiels. */
export type SessionChoice = {
  id: string | null;
  name: string;
  /** `whole`: die gesicherte Datei zu einem Puffer, der vorne schon abgeschnitten ist. */
  state: "running" | "crashed" | "whole" | null;
};

/** „Heute, 16:48“, „Gestern, 19:12“, „27. Dezember, 14:20“. */
function sessionName(startedAt: number) {
  const day = dayStart(startedAt);
  const date = Math.round((dayStart(Date.now()) - day) / DAY) <= 1
    ? dayLabel(day)
    : new Date(startedAt).toLocaleDateString(currentLanguage(), { day: "numeric", month: "long", ...(new Date(startedAt).getFullYear() !== new Date().getFullYear() && { year: "numeric" }) });
  return `${date}, ${new Date(startedAt).toLocaleTimeString(currentLanguage(), { hour: "2-digit", minute: "2-digit" })}`;
}

/** Die Sitzungen der Instanz, neueste zuerst: der Puffer und die vom Backend gesicherten Protokolle. */
export function useSessionChoices(instance: Instance) {
  const phase = usePhase(instance.id);
  const buffered = useGame((s) => s.logs[instance.id]?.length ?? 0);
  const startedAt = useGame((s) => s.started[instance.id]);
  const crashed = useGame((s) => !!s.crashes[instance.id]);
  const sessions = useLogSessions(instance.id);
  const running = isGameLive(phase);
  const choices: SessionChoice[] = (sessions.data ?? []).map((session) => ({ id: session.id, name: sessionName(session.startedAt), state: null }));
  if (running || buffered) {
    // Nach dem Spielende liegt derselbe Start auch als Datei vor; sie zählt nur, wenn sie mehr weiß als der Puffer.
    const twin = running ? -1 : (sessions.data ?? []).findIndex((session) => Math.abs(session.startedAt - (instance.lastPlayedAt ?? 0)) < MINUTE);
    if (twin >= 0) {
      if (buffered >= MAX_LOG_LINES) choices[twin].state = "whole";
      else choices.splice(twin, 1);
    }
    const start = startedAt ?? instance.lastPlayedAt ?? Date.now();
    choices.unshift({ id: null, name: sessionName(start), state: running ? "running" : crashed ? "crashed" : null });
  }
  return { choices, sessions };
}

/** Die Datei kennt keinen Strom, den Schweregrad zeigt die Zeile selbst. */
const linesOfText = (text: string): LogLine[] =>
  text.split(/\r?\n/).filter(Boolean).map((line, id) => ({ id, stream: "stdout", line, tone: toneOf({ stream: "stdout", line }) }));

const NO_LINES: LogLine[] = [];

/** Zeilen der gewählten Sitzung. `pending` und `error` gibt es nur bei gesicherten. */
export function useSessionLines(instanceId: string, sessionId: string | null) {
  const buffer = useGame((s) => s.logs[instanceId]);
  const saved = useLogSession(instanceId, sessionId);
  const savedLines = useMemo(() => (saved.data == null ? NO_LINES : linesOfText(saved.data)), [saved.data]);
  return {
    lines: sessionId == null ? (buffer ?? NO_LINES) : savedLines,
    pending: sessionId != null && saved.isPending,
    error: sessionId == null ? null : saved.error,
    refetch: saved.refetch,
  };
}
