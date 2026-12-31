import type { ReactNode } from "react";
import { InstanceName } from "@/components/play/PlayBlock";
import { useOnline } from "@/hooks/useOnline";
import { useI18n } from "@/i18n";
import { Button, Icon, PlainButton, TextButton } from "@/ui";
import type { JobState } from "./job";
import { NameField } from "./NameField";
import type { Plan } from "./way";

function Status({ job }: { job: JobState }) {
  const { t } = useI18n();
  return (
    <div className="status">
      <span role="status">{job.label}</span>
      {job.cancel && <TextButton onClick={job.cancel}>{t("common.cancel")}</TextButton>}
    </div>
  );
}

function Frame({ job, children }: { job: JobState | null; children: ReactNode }) {
  return <section className="who new-who">{job && job.label !== "" && <Status job={job} />}{children}</section>;
}

/** Name, Fakten und die beiden Knöpfe, an derselben Stelle und so groß wie später bei der fertigen Instanz. */
export function Corner({ plan, name, taken, job, disabled, onName, onNameLeft, onCreate }: {
  plan: Plan; name: string;
  /** Eine Instanz heißt schon so; erlaubt ist es trotzdem. */
  taken: boolean;
  /** Läuft das Anlegen, dann sein Stand. */
  job: JobState | null;
  disabled: boolean; onName: (name: string) => void; onNameLeft: () => void; onCreate: (play: boolean) => void;
}) {
  const { t } = useI18n();
  const online = useOnline();
  return (
    <Frame job={job}>
      <NameField value={name} suggestion={plan.name} disabled={!!job} onChange={onName} onLeave={onNameLeft} />
      <div className="facts">
        {plan.facts.map((fact) => <span key={fact}>{fact}</span>)}
        {taken && !job && <span className="new-taken-name" role="status"><Icon name="info" size={18} />{t("create.nameTaken")}</span>}
      </div>
      <div className="acts">
        {/* Derselbe Knopf vor und beim Anlegen: Er behält den Fokus und bekommt ihn von „Nur anlegen“, das dann geht. */}
        <PlainButton className="play" data-main-play="" data-look={job ? "wait" : undefined} disabled={disabled && !job} aria-disabled={!!job || undefined} onClick={() => !job && onCreate(true)}>
          <Icon name={job ? "download" : "play"} size={30} />
          <span>{t(job ? "components.newInstance.creating" : "create.andPlay")}{!job && !online && <small>{t("components.game.needsInternet")}</small>}</span>
          {job && job.percent !== null && <><span>{job.percent} %</span><i style={{ width: `${job.percent}%` }} /></>}
        </PlainButton>
        {!job && <Button disabled={disabled} onClick={() => onCreate(false)}>{t("create.only")}</Button>}
      </div>
    </Frame>
  );
}

/** Dieselbe Ecke, wenn mehrere Instanzen auf einmal übernommen werden: Sie behalten ihre Namen, und keine startet. */
export function CornerOfMany({ count, job, onCreate }: { count: number; job: JobState | null; onCreate: () => void }) {
  const { t } = useI18n();
  return (
    <Frame job={job}>
      <InstanceName>{t("create.many", { n: count })}</InstanceName>
      <div className="facts" />
      <div className="acts"><Button look="strong" disabled={!!job} onClick={onCreate}>{t(job ? "components.newInstance.creating" : "create.takeOver")}</Button></div>
    </Frame>
  );
}
