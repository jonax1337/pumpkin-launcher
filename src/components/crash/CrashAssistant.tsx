import { useLocation, useSearchParams } from "react-router";
import { useI18n } from "@/i18n";
import { Button, Note } from "@/ui";
import { instanceParams } from "@/lib/routes";
import type { Instance } from "@/lib/types";
import { CrashHandles } from "./CrashHandles";
import { useCrashSummary } from "./useCrashSummary";
import "./crash.css";

/** Oben im Aufbau, solange die Instanz abgestürzt ist: Ursache, Handgriffe und der Weg zum Protokoll. */
export function CrashAssistant({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const { state } = useLocation();
  const [, setParams] = useSearchParams();
  const summary = useCrashSummary(instance);
  if (!summary) return null;
  const toLog = () => setParams(instanceParams("console"), { replace: true, state });
  return (
    <Note
      tone={summary.tone}
      role="alert"
      className="crash-note"
      actions={
        <>
          <Button onClick={toLog}>{t("crashAssistant.report")}</Button>
          {summary.main && <CrashHandles instance={instance} diagnosis={summary.main} without={summary.start} className="crash-handles" />}
        </>
      }
    >
      {summary.severity && <span className="sr">{summary.severity}: </span>}
      <b>{summary.title}.</b> {summary.body}
    </Note>
  );
}
