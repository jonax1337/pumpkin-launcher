import { useState } from "react";
import { usePlayAction } from "@/components/play/usePlayAction";
import { useServers, useWorldQuickPlay, useWorlds } from "@/hooks/useWorlds";
import { useI18n } from "@/i18n";
import { Empty, Note, SearchField, SheetHead, SheetScroll } from "@/ui";
import { lightOfDayTime } from "@/lib/time";
import type { Instance, QuickPlay } from "@/lib/types";
import type { StageLight } from "@/stage/lights";
import { InstanceStage } from "./InstanceStage";
import { ServerSection } from "./worlds/ServerSection";
import { WorldSection } from "./worlds/WorldSection";
import { LOCK_NOTES, rememberTarget, useLock, useStartTarget } from "./worlds/worldState";
import "./worlds/worlds.css";

/** Ab so vielen Welten und Servern zusammen gibt es eine Suche. */
const SEARCH_FROM = 10;

/** Welten und Server einer Instanz. Die Welt unter Zeiger oder Fokus beleuchtet das Modell mit ihrer Tageszeit. */
export function WorldsTab({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const worlds = useWorlds(instance.id);
  const servers = useServers(instance.id);
  const startsIntoWorlds = useWorldQuickPlay(instance);
  const action = usePlayAction(instance);
  const lock = useLock(instance.id);
  const startTarget = useStartTarget(instance.id);
  const [pointed, setPointed] = useState<StageLight | null>(null);
  const [query, setQuery] = useState("");

  const startedWorld = startTarget?.type === "world" ? worlds.data?.find((world) => world.id === startTarget.id) : undefined;
  const playBlocked = lock !== null || action.disabled;
  const play = (target: QuickPlay) => {
    rememberTarget(instance.id, target);
    action.run(target);
  };

  const searchable = (worlds.data?.length ?? 0) + (servers.data?.length ?? 0) > SEARCH_FROM;
  const needle = searchable ? query.trim().toLowerCase() : "";
  const hits = (...texts: string[]) => texts.some((text) => text.toLowerCase().includes(needle));
  const shownWorlds = (worlds.data ?? []).filter((world) => hits(world.name, world.id));
  const shownServers = (servers.data ?? []).map((server, index) => ({ server, index })).filter(({ server }) => hits(server.name, server.address));
  const nothing = needle !== "" && shownWorlds.length === 0 && shownServers.length === 0;

  return (
    <>
      <InstanceStage instance={instance} light={pointed ?? lightOfDayTime(startedWorld?.dayTime ?? null) ?? undefined} />
      {lock ? (
        <Note icon="lock" role="status">{t(LOCK_NOTES[lock])}</Note>
      ) : (
        startsIntoWorlds === false && !!worlds.data?.length && <Note>{t("worlds.needsNewerGame")}</Note>
      )}
      {searchable && (
        <SheetHead>
          <SearchField label={t("worlds.search")} value={query} onChange={setQuery} />
        </SheetHead>
      )}
      <SheetScroll className="worlds-places">
        {nothing && <Empty title={t("worlds.noHitTitle")}>{t("worlds.noHitText", { query: query.trim() })}</Empty>}
        {(needle === "" || shownWorlds.length > 0) && (
          <WorldSection
            instance={instance}
            query={worlds}
            shown={shownWorlds}
            locked={lock !== null}
            runningId={action.phase === "running" ? (startedWorld?.id ?? null) : null}
            onPlay={startsIntoWorlds === false ? null : play}
            playBlocked={playBlocked}
            onShine={setPointed}
          />
        )}
        {(needle === "" || shownServers.length > 0) && (
          <ServerSection instance={instance} query={servers} shown={shownServers} locked={lock !== null} onPlay={play} playBlocked={playBlocked} />
        )}
      </SheetScroll>
    </>
  );
}
