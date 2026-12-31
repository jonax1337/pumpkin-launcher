import { Link } from "react-router";
import { useInstanceMenu } from "@/components/instance";
import { InstanceState } from "@/components/play/InstanceState";
import { usePlayAction } from "@/components/play/usePlayAction";
import { Thumb } from "@/components/Thumb";
import { useBackgroundUpdates } from "@/hooks/useContent";
import { useI18n } from "@/i18n";
import { ContextMenu, Icon, IconButton, Trunc } from "@/ui";
import { newInstanceUrl, type InstanceOrigin } from "@/lib/routes";
import type { Instance } from "@/lib/types";
import { chooseInstance } from "@/store/current";
import { landscapeFor } from "@/store/look";
import "./home.css";

/** So viele Instanzen stehen auf dem Start; alle zeigt die Bibliothek. */
const MAX_RECENT = 6;

function RecentItem({ instance, current, onOpen }: { instance: Instance; current: boolean; onOpen: () => void }) {
  const { t } = useI18n();
  const action = usePlayAction(instance);
  const menu = useInstanceMenu(instance);
  return (
    <ContextMenu items={menu}>
      <div className="mini" data-instance={instance.id}>
        <button type="button" aria-current={current || undefined} onClick={() => (current ? onOpen() : chooseInstance(instance.id))}>
          <Thumb landscape={landscapeFor(instance)} />
          <span><Trunc as="b" text={instance.name} side="top" /><InstanceState instance={instance} /></span>
        </button>
        {!current && action.look === "idle" && (
          <IconButton
            className="go" icon="play" iconSize={22} label={t("home.playNamed", { name: instance.name })} tip={false} disabled={action.disabled}
            onClick={() => {
              chooseInstance(instance.id);
              action.run();
            }}
          />
        )}
      </div>
    </ContextMenu>
  );
}

/** Die zuletzt gespielten Instanzen, die große darunter markiert, und der Weg zu einer neuen. Eine einzige braucht keine Auswahl. */
export function RecentList({ instances, current, onOpen }: { instances: Instance[]; current: Instance; onOpen: () => void }) {
  const { t } = useI18n();
  const first = instances.length > 1 ? instances.slice(0, MAX_RECENT) : [];
  // Mit den Pfeiltasten kommt man über die Liste hinaus: Dann steht die gewählte auf dem letzten Platz.
  const shown = first.length === 0 || first.includes(current) ? first : [...first.slice(0, -1), current];
  useBackgroundUpdates(shown.filter((instance) => instance.mods.length > 0).map((instance) => instance.id));
  return (
    <aside className="recent" aria-label={t("home.others")}>
      {shown.map((instance) => <RecentItem key={instance.id} instance={instance} current={instance === current} onOpen={onOpen} />)}
      <div className="mini"><Link to={newInstanceUrl()} state={{ from: "home" } satisfies InstanceOrigin}><i><Icon name="plus" size={24} /></i><span><b>{t("components.newInstance.title")}</b></span></Link></div>
    </aside>
  );
}
