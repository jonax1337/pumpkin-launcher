import { useState } from "react";
import { useI18n } from "@/i18n";
import { Button, Icon, Note, SlimButton, TextButton } from "@/ui";
import type { CrashDiagnosis } from "@/lib/crash-types";
import { openLocalPath } from "@/lib/links";
import type { Instance } from "@/lib/types";
import { CrashHandles } from "./CrashHandles";
import { exitCodeMeaning } from "./exit";
import { DIAGNOSIS_TEXTS, textParams } from "./texts";
import { useCrashSummary } from "./useCrashSummary";
import "./crash.css";

/** So viele Zeilen aus dem Bericht stehen unter der Ursache. */
const QUOTE_LINES = 3;

/**
 * Über dem Protokoll nach einem Absturz: Ursache mit Auszug aus dem Bericht, Handgriffe und weitere Befunde.
 * `spotOf` liefert, wenn ein Auszug im Protokoll steht, den Sprung dorthin.
 */
export function CrashFindings({ instance, spotOf }: { instance: Instance; spotOf: (excerpts: string[]) => (() => void) | undefined }) {
  const { t } = useI18n();
  const summary = useCrashSummary(instance);
  const [open, setOpen] = useState(false);
  if (!summary) return null;
  const { crash, main, rest, start } = summary;

  const spotButton = (excerpts: string[]) => {
    const jump = spotOf(excerpts);
    return jump && <Button aria-label={t("crashAssistant.spotAria")} onClick={jump}>{t("crashAssistant.spot")}</Button>;
  };
  const finding = (diagnosis: CrashDiagnosis) => (
    <div key={diagnosis.id} className="row">
      <div className="main">
        <b>{t(DIAGNOSIS_TEXTS[diagnosis.id].title)}</b>
        <small>{t(DIAGNOSIS_TEXTS[diagnosis.id].body, textParams(diagnosis))}</small>
        <CrashHandles instance={instance} diagnosis={diagnosis} className="crash-handles" />
      </div>
      {spotButton(diagnosis.evidence)}
    </div>
  );

  return (
    <section className="crash-findings" aria-label={t("crashAssistant.heading")}>
      <Note tone={summary.tone} role="alert" actions={main && spotButton(main.evidence)}>
        {summary.severity && <span className="sr">{summary.severity}: </span>}
        <b>{summary.title}.</b> {summary.body}
      </Note>
      {!!main?.evidence.length && (
        <div className="crash-quote">
          {main.evidence.slice(0, QUOTE_LINES).map((line, i) => <p key={i}>{line}</p>)}
        </div>
      )}
      {main && <CrashHandles instance={instance} diagnosis={main} without={start} className="crash-handles crash-main-handles" />}
      <div className="crash-foot">
        {rest.length > 0 && (
          <TextButton className="crash-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
            {t(rest.length === 1 ? "crashAssistant.more.one" : "crashAssistant.more.other", { n: rest.length })}
            <Icon name={open ? "up" : "down"} size={18} />
          </TextButton>
        )}
        <span className="crash-exit">
          {crash.crashReport && <SlimButton onClick={() => openLocalPath(crash.crashReport!)}>{t("components.game.openCrashReport")}</SlimButton>}
          {crash.code != null && <span className="sub" title={exitCodeMeaning(crash.code) || undefined}>{t("crashAssistant.exitCode", { code: crash.code })}</span>}
        </span>
      </div>
      {open && <div className="crash-rest">{rest.map(finding)}</div>}
    </section>
  );
}
