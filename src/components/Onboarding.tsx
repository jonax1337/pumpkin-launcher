import { useRef, type RefObject } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Screen, TOP } from "@/app/Screen";
import { useAllAccounts } from "@/components/accounts/useAccounts";
import { InstanceName } from "@/components/play/PlayBlock";
import { Thumb } from "@/components/Thumb";
import { useStepKeys } from "@/components/useStepKeys";
import { importable, useForeignInstances } from "@/hooks/useImport";
import { useVersions } from "@/hooks/useInstances";
import { useOnline } from "@/hooks/useOnline";
import { useStarterInstance } from "@/hooks/useStarterInstance";
import { useI18n } from "@/i18n";
import { pickPackFiles } from "@/pages/newInstance/FileWay";
import { Button, ChoiceGroup, Icon, PlainButton, TextButton, type IconName } from "@/ui";
import { api } from "@/lib/api";
import { JAVA_EDITION_URL, openPage } from "@/lib/links";
import { discoverUrl, newInstanceUrl, type InstanceOrigin, type NewInstanceStart } from "@/lib/routes";
import { toastError } from "@/lib/toast";
import { FOREIGN_LAUNCHER_LABELS } from "@/lib/types";
import type { Landscape } from "@/stage/landscapes";
import type { StageSpec } from "@/stage/StageProvider";
import { openAddOffline, startMsLogin } from "@/store/accountUi";
import { useOfflineAllowed, useUsableAccount } from "@/store/offline";
import type { ActiveAccount } from "@/store/settings";
import "./onboarding.css";

/** Platz der Anfänge am rechten Rand samt Abstand davor, wie `.welcome-starts` in onboarding.css. */
const LIST_SPACE = 388 + 24;
const STEP_KEYS = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 } as const;

/** Womit es losgeht: Entweder legt es eine Instanz an und spielt sie, oder es führt dorthin, wo man eine holt. */
type Beginning = { id: string; landscape: Landscape; name: string; text: string; facts: string } & (
  | { create: (landscape: Landscape) => Promise<void> }
  | { action: string; icon: IconName; open: () => void }
);

/** Der leere Sockel über dem Namen: erst nur Stein, mit der Wahl kommen Erde und Boden dazu. */
function plinthStage(landscape: Landscape, who: RefObject<HTMLElement | null>, signingIn: boolean): StageSpec {
  const floor = (height: number) => who.current?.getBoundingClientRect().top ?? height;
  const size = (w: number, h: number) => Math.min(w * 0.56, (floor(h) - TOP) * 1.2) * (signingIn ? 1 : 0.86);
  return {
    model: landscape,
    build: signingIn ? 1 : 3,
    x: (w, h) => (signingIn ? w * 0.49 : Math.min(w * 0.49, w - LIST_SPACE - size(w, h) / 2)),
    y: (w, h) => TOP + size(w, h) * 0.45,
    size,
  };
}

/** Ohne Netz geht weder das Anmelden noch das Anlegen: ein Grund über dem Namen. */
function Trouble({ children }: { children: React.ReactNode }) {
  return <div className="status" data-tone="bad" role="alert"><Icon name="error" />{children}</div>;
}

function SignIn() {
  const { t } = useI18n();
  const online = useOnline();
  const offlineAllowed = useOfflineAllowed((s) => s.allowed);
  const who = useRef<HTMLElement>(null);
  return (
    <Screen layout="none" landscape="village" stage={plinthStage("village", who, true)}>
      <section ref={who} className="who welcome">
        {!online && <Trouble>{t("welcome.offlineSignIn")}</Trouble>}
        <InstanceName>{t("welcome.who")}</InstanceName>
        <div className="facts">{t(offlineAllowed ? "components.onboarding.msHintOfflineOk" : "welcome.needAccount")}</div>
        <div className="acts">
          <Button look="strong" icon="microsoft" onClick={() => void startMsLogin()}>{t("components.account.msLogin")}</Button>
          <Button onClick={() => openPage(JAVA_EDITION_URL)}>{t("accounts.login.buy")}</Button>
          {offlineAllowed && <Button look="bare" onClick={openAddOffline}>{t("welcome.playerName")}</Button>}
        </div>
      </section>
    </Screen>
  );
}

/** Übernahme aus anderen Launchern: nennt, was die Suche gefunden hat; ohne Fund wählt man den Ordner dort selbst. */
function useLauncherBeginning() {
  const { t } = useI18n();
  const found = useForeignInstances().data?.filter(importable) ?? [];
  const launchers = new Set(found.map((instance) => instance.launcher));
  const launcher = launchers.size === 1 ? FOREIGN_LAUNCHER_LABELS[found[0].launcher].split(" / ")[0] : null;
  return {
    name: launcher ? t("welcome.launcher.name", { launcher }) : t("welcome.launcher.anyName"),
    text: found.length ? t(found.length === 1 ? "welcome.launcher.found.one" : "welcome.launcher.found.other", { n: found.length }) : t("welcome.launcher.none"),
    facts: launcher ? t("welcome.launcher.facts", { launcher }) : t("welcome.launcher.anyFacts"),
  };
}

function useBeginnings(latestRelease: string | undefined, starter: ReturnType<typeof useStarterInstance>): Beginning[] {
  const { t } = useI18n();
  const navigate = useNavigate();
  const launcher = useLauncherBeginning();
  // „Zurück“ (und Escape) auf „Neue Instanz“ führt wieder zur Frage.
  const bringOver = (start: NewInstanceStart) => void navigate(newInstanceUrl(start), { state: { from: "home" } satisfies InstanceOrigin });
  // Der erste Klick öffnet schon den Dialog; ohne Auswahl bleibt man bei der Frage.
  async function takeFile() {
    if (!api.capabilities.pickPaths) return bringOver({ type: "file", path: "" });
    const [path] = await pickPackFiles();
    if (path) bringOver({ type: "file", path });
  }
  return [
    { id: "faster", landscape: "village", name: t("components.onboarding.start.faster.title"), text: t("welcome.faster.text"), facts: t("welcome.faster.facts"), create: starter.faster },
    { id: "vanilla", landscape: "snow", name: t("welcome.vanilla.title"), text: t("welcome.vanilla.text"), facts: latestRelease ? `Minecraft ${latestRelease}` : "Minecraft", create: starter.vanilla },
    {
      id: "modpack", landscape: "jungle", name: t("welcome.modpack.title"), text: t("welcome.modpack.text"), facts: t("welcome.modpack.facts"),
      action: t("components.onboarding.start.modpack.cta"), icon: "discover", open: () => void navigate(discoverUrl({ tab: "modpack" })),
    },
    {
      id: "file", landscape: "factory", name: t("welcome.file.title"), text: t("welcome.file.text"), facts: t("welcome.file.facts"),
      action: t("welcome.file.action"), icon: "file", open: () => void takeFile().catch(toastError),
    },
    { id: "launcher", landscape: "islands", ...launcher, action: t("welcome.launcher.action"), icon: "import", open: () => bringOver({ type: "import" }) },
  ];
}

/** Zuletzt gewählter Anfang: Wer aus „Neue Instanz“ oder „Entdecken“ zurückkommt, findet ihn wieder. */
let lastChoice = "";

function Beginnings({ account }: { account: ActiveAccount }) {
  const { t } = useI18n();
  const online = useOnline();
  const versions = useVersions();
  const starter = useStarterInstance();
  const latestRelease = versions.data?.find((version) => version.type === "release")?.id;
  const beginnings = useBeginnings(latestRelease, starter);
  const [params, setParams] = useSearchParams();
  const chosen = beginnings.find((beginning) => beginning.id === (params.get("start") ?? lastChoice)) ?? beginnings[0];
  const choose = (id: string) => {
    lastChoice = id;
    setParams({ start: id }, { replace: true });
  };
  const who = useRef<HTMLElement>(null);

  useStepKeys(STEP_KEYS, (by) => {
    if (starter.busy) return false;
    const next = beginnings[(beginnings.indexOf(chosen) + by + beginnings.length) % beginnings.length];
    choose(next.id);
    document.getElementById(`start-${next.id}`)?.focus();
    return true;
  });

  return (
    <Screen layout="none" landscape={chosen.landscape} stage={plinthStage(chosen.landscape, who, false)}>
      <section ref={who} className="who welcome">
        {"create" in chosen && !online && <Trouble>{t("welcome.offlineCreate")}</Trouble>}
        {"create" in chosen && online && versions.isError && (
          <Trouble>{t("welcome.versionsError")} <TextButton onClick={() => void versions.refetch()}>{t("common.retry")}</TextButton></Trouble>
        )}
        <InstanceName>{t("welcome.pickStart")}</InstanceName>
        <div className="facts">
          <span>{chosen.facts}</span>
          {account.kind === "offline" && <TextButton onClick={openAddOffline}>{t("welcome.otherName")}</TextButton>}
        </div>
        <div className="acts">
          {"create" in chosen ? (
            <PlainButton className="play" data-main-play="" data-look={starter.busy ? "wait" : undefined} disabled={starter.busy || !starter.ready || !online} onClick={() => void chosen.create(chosen.landscape)}>
              <Icon name="play" size={30} />
              <span>{t(starter.busy ? "components.newInstance.creating" : "components.onboarding.ctaCreatePlay")}</span>
            </PlainButton>
          ) : (
            <Button look="strong" icon={chosen.icon} disabled={starter.busy} onClick={chosen.open}>{chosen.action}</Button>
          )}
        </div>
      </section>
      <ChoiceGroup label={t("welcome.pickStart")} className="welcome-starts">
        {beginnings.map((beginning) => (
          <button
            key={beginning.id} id={`start-${beginning.id}`} type="button" role="radio" aria-checked={beginning === chosen}
            tabIndex={beginning === chosen ? 0 : -1} disabled={starter.busy} onClick={() => choose(beginning.id)}
          >
            <Thumb landscape={beginning.landscape} className="welcome-thumb" />
            <span className="min-w-0"><b>{beginning.name}</b><small>{beginning.text}</small></span>
            {beginning === chosen && <Icon name="check" />}
          </button>
        ))}
      </ChoiceGroup>
    </Screen>
  );
}

/** Erster Start ohne Instanz: erst wer spielt, dann womit es losgeht; jede Antwort legt dem Sockel eine Schicht dazu. */
export function Onboarding() {
  const account = useUsableAccount();
  // Fragt mit den Konten auch ab, ob Spielernamen erlaubt sind; sonst tut das nur das Kontomenü.
  useAllAccounts();
  return account ? <Beginnings account={account} /> : <SignIn />;
}
