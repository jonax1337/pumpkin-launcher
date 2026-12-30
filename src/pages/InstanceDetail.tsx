import { useEffect, type ReactNode } from "react";
import { useLocation, useParams, useSearchParams } from "react-router";
import { Screen } from "@/app/Screen";
import { playtimeLine } from "@/components/common";
import { ErrorBox } from "@/components/ErrorBox";
import { LogConsole } from "@/components/log/LogConsole";
import { PlayBlock } from "@/components/play/PlayBlock";
import { usePlayAction } from "@/components/play/usePlayAction";
import { dismissCrashNotice } from "@/hooks/useGameEvents";
import { useInstance } from "@/hooks/useInstances";
import { useI18n } from "@/i18n";
import { ButtonLink, Sheet, SheetTabs, TabPanel } from "@/ui";
import { INSTANCE_TABS, instanceParams, readInstanceTab, type InstanceOrigin, type InstanceTab } from "@/lib/routes";
import type { Instance } from "@/lib/types";
import { chooseInstance } from "@/store/current";
import { ContentTab } from "./detail/ContentTab";
import { InstanceStage } from "./detail/InstanceStage";
import { ScreenshotsTab } from "./detail/ScreenshotsTab";
import { SettingsTab } from "./detail/SettingsTab";
import { WorldsTab } from "./detail/WorldsTab";

/** Führt dahin, wo man herkam: auf den Start oder in die Bibliothek. Escape klickt diesen Knopf. */
function BackButton() {
  const { t } = useI18n();
  const origin = useLocation().state as InstanceOrigin | null;
  const fromHome = origin?.from === "home";
  return <ButtonLink look="bare" icon="back" className="back" data-back="" to={fromHome ? "/" : "/instances"}>{t(fromHome ? "ui.nav.home" : "ui.nav.library")}</ButtonLink>;
}

const TAB_CONTENT: Record<InstanceTab, (props: { instance: Instance }) => ReactNode> = {
  content: ContentTab, worlds: WorldsTab, screenshots: ScreenshotsTab, console: LogConsole, settings: SettingsTab,
};

function Loaded({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const tab = readInstanceTab(params);
  const setTab = (next: InstanceTab) => setParams(instanceParams(next), { replace: true, state });
  // Nach dem Start interessiert, was das Spiel meldet.
  const action = usePlayAction(instance, () => setTab("console"));
  const Content = TAB_CONTENT[tab];
  return (
    <Screen layout="sheet">
      <InstanceStage instance={instance} />
      <BackButton />
      <PlayBlock instance={instance} action={action} opened facts={<span>{playtimeLine(instance) || t("home.neverPlayed")}</span>} />
      <Sheet>
        <SheetTabs id="instance" label={t("home.instanceAreas")} value={tab} onChange={setTab} items={INSTANCE_TABS.map((value) => ({ value, label: t(`home.tab.${value}`) }))} />
        <TabPanel id="instance" value={tab}><Content instance={instance} /></TabPanel>
      </Sheet>
    </Screen>
  );
}

function InstanceDetail({ id }: { id: string }) {
  const { t } = useI18n();
  const { data: instance, error, refetch } = useInstance(id);
  useEffect(() => {
    chooseInstance(id);
    dismissCrashNotice(id);
  }, [id]);
  if (instance) return <Loaded instance={instance} />;
  return (
    <Screen layout="sheet">
      <BackButton />
      {error && <div className="who"><ErrorBox title={t("pages.detail.loadErrorTitle")} error={error} onRetry={() => void refetch()} /></div>}
      <Sheet>{null}</Sheet>
    </Screen>
  );
}

/** Instanz: links das Modell mit Name und Spielen, rechts der Bogen mit den fünf Reitern. */
export function InstanceDetailPage() {
  const { id = "" } = useParams();
  // Eine andere Instanz wird neu aufgebaut, nicht umgeschrieben.
  return <InstanceDetail key={id} id={id} />;
}
